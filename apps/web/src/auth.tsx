import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from './api';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  publicCode: string;
  role: string;
  supplierId: string | null;
  supplierName: string | null;
  tenant: {
    id: string;
    slug: string;
    name: string;
    brandName: string;
    tagline: string;
    primaryColor: string;
    accentColor: string;
    isPlatform: boolean;
  };
};

type AuthCtx = {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string, tenantSlug?: string) => Promise<void>;
  register: (payload: { name: string; email: string; password: string; tenantSlug?: string }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = (u: SessionUser | null) => {
    const root = document.documentElement;
    const legacy = new Set(['#E96C26', '#F6A532', '#C4491D', '#e96c26', '#f6a532', '#c4491d']);
    const primary = u?.tenant.primaryColor;
    root.style.setProperty('--orange', !primary || legacy.has(primary) ? '#FF8A3D' : primary);
  };

  const refresh = async () => {
    if (!getToken()) {
      setUser(null);
      applyTheme(null);
      return;
    }
    const me = await api<SessionUser>('/auth/me');
    setUser(me);
    applyTheme(me);
    if (me.role === 'PARTICIPANT') {
      api('/me/visit', { method: 'POST' }).catch(() => undefined);
    }
  };

  useEffect(() => {
    refresh()
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      loading,
      refresh,
      logout: () => {
        setToken(null);
        setUser(null);
        applyTheme(null);
      },
      login: async (email, password, tenantSlug) => {
        const res = await api<{ token: string; user: SessionUser }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, tenantSlug }),
        });
        setToken(res.token);
        setUser(res.user);
        applyTheme(res.user);
      },
      register: async (payload) => {
        const res = await api<{ token: string; user: SessionUser }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setToken(res.token);
        setUser(res.user);
        applyTheme(res.user);
      },
    }),
    [user, loading],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('Auth yok');
  return ctx;
}
