import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, dt, STATUS, tl } from './api';
import { useAuth, type SessionUser } from './auth';
import { Icon, Moji, SparkleField, xpTrack, type IconName } from './icons';
import { applyTheme, readTheme, toggleTheme, type Theme } from './theme';

const ART: Record<string, string> = {
  headphones: 'linear-gradient(160deg,#f3dfc0,#d4a15a)',
  phone: 'linear-gradient(160deg,#ead7c4,#c4895a)',
  vacuum: 'linear-gradient(160deg,#e4d3b8,#b08958)',
  car: 'linear-gradient(160deg,#e8dcc8,#c4a46a)',
  coffee: 'linear-gradient(160deg,#f0d2b0,#c9844a)',
  tv: 'linear-gradient(160deg,#e6d8c4,#b8956a)',
  keyboard: 'linear-gradient(160deg,#f0ddb4,#d4a24a)',
  laptop: 'linear-gradient(160deg,#e4d8c6,#b79268)',
  watch: 'linear-gradient(160deg,#edd4c4,#c4846a)',
  bike: 'linear-gradient(160deg,#e4d8b0,#b8a056)',
  tablet: 'linear-gradient(160deg,#e8dccb,#c2a078)',
  speaker: 'linear-gradient(160deg,#f2e0b8,#d4ae58)',
  ticket: 'linear-gradient(160deg,#f3e2bc,#d7b15c)',
};

const NAV_ICON: Record<string, IconName> = {
  '/': 'house',
  '/draws': 'compass',
  '/tickets': 'ticket',
  '/wallet': 'wallet',
  '/plans': 'ticket',
  '/circles': 'gem',
  '/circles/:id': 'gem',
  '/profile': 'user-round',
  '/admin/circles': 'gem',
  '/admin': 'crown',
  '/admin/draws': 'ticket',
  '/admin/submissions': 'gift',
  '/admin/deliveries': 'trophy',
  '/admin/tenants': 'sparkles',
  '/admin/settings': 'zap',
  '/trust': 'badge-check',
  '/admin/logs': 'medal',
  '/tenant': 'crown',
  '/tenant/draws': 'ticket',
  '/tenant/circles': 'gem',
  '/tenant/people': 'user-round',
  '/tenant/settings': 'sparkles',
  '/finance': 'coins',
  '/finance/payments': 'gift',
  '/finance/ledger': 'wallet',
  '/supplier': 'award',
  '/supplier/products': 'gift',
  '/investor': 'gem',
  '/audit': 'badge-check',
};

function Logo({ name }: { name: string }) {
  const [a, b] = name.split(' ');
  return (
    <div className="brand">
      <span className="brand-mark"><Moji name="star" size={26} /></span>
      <span>
        {a} <em>{b || ''}</em>
      </span>
    </div>
  );
}

function Pill({ status }: { status: string }) {
  return <span className={`pill ${status}`}>{STATUS[status] || status}</span>;
}

type Pulse = {
  winnersToday: number;
  winnersTotal: number;
  activeDraws: number;
  latest: { name: string; winnerPublic: string | null } | null;
};

function hopeLine(pulse: Pulse | null, brand = 'Şansa Bak') {
  if (!pulse) return 'Şansın bugün de açık.';
  if (pulse.winnersToday > 0) return `Bugün ${brand}'ta ${pulse.winnersToday} kişi çekiliş kazandı.`;
  if (pulse.latest?.winnerPublic) return `${pulse.latest.winnerPublic}, ${pulse.latest.name} çekilişini kazandı. Sıradaki sen olabilirsin.`;
  if (pulse.winnersTotal > 0) return `${brand}'ta ${pulse.winnersTotal} kişi ödülüne kavuştu. Sıradaki sen olabilirsin.`;
  if (pulse.activeDraws > 0) return `Şu an ${pulse.activeDraws} çekiliş açık. Sıradaki kazanan sen olabilirsin.`;
  return 'Şansın bugün de açık. Sıradaki kazanan sen olabilirsin.';
}

function usePulse(slug = 'sansabak') {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  useEffect(() => {
    const query = slug && slug !== 'sansabak' ? `?slug=${encodeURIComponent(slug)}` : '';
    api<Pulse>(`/public/pulse${query}`)
      .then(setPulse)
      .catch(() => setPulse({ winnersToday: 0, winnersTotal: 0, activeDraws: 0, latest: null }));
  }, [slug]);
  return pulse;
}

function PageLoader({ label = 'Şansın hazırlanıyor…', compact }: { label?: string; compact?: boolean }) {
  return (
    <div className={`page-loader ${compact ? 'compact' : ''}`} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

function CardSkeletons({ count = 6 }: { count?: number }) {
  return (
    <div className="cards" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div key={i} className="skel skel-card" />)}
    </div>
  );
}

function MetricSkeletons({ count = 4 }: { count?: number }) {
  return (
    <div className="metrics" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div key={i} className="skel skel-metric" />)}
    </div>
  );
}

function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="panel" aria-label="Yükleniyor">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skel skel-row" />)}
    </div>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  useEffect(() => { applyTheme(theme); }, [theme]);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      className="btn small theme-toggle"
      type="button"
      aria-label={next === 'light' ? 'Açık temaya geç' : 'Koyu temaya geç'}
      onClick={() => setTheme(toggleTheme())}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      {theme === 'dark' ? 'Açık' : 'Koyu'}
    </button>
  );
}

function useToast() {
  const [msg, setMsg] = useState('');
  const toast = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(''), 2800);
  };
  return { msg, toast };
}

function homeFor(role: string) {
  if (role === 'PARTICIPANT') return '/';
  if (role === 'PLATFORM_ADMIN') return '/admin';
  if (role === 'TENANT_ADMIN') return '/tenant';
  if (role === 'FINANCE' || role === 'FINANCE_APPROVER') return '/finance';
  if (role === 'SUPPLIER') return '/supplier';
  if (role === 'INVESTOR') return '/investor';
  if (role === 'AUDITOR') return '/audit';
  return '/';
}

function navFor(user: SessionUser) {
  if (user.role === 'PARTICIPANT') {
    return [
      ['/', 'Keşfet'],
      ['/draws', 'Çekilişler'],
      ['/circles', 'Altın günü'],
      ['/plans', 'Abonelik'],
      ['/tickets', 'Biletler'],
      ['/wallet', 'Cüzdan'],
      ['/profile', 'Profil'],
    ];
  }
  if (user.role === 'PLATFORM_ADMIN') {
    return [
      ['/admin', 'Özet'],
      ['/admin/draws', 'Çekilişler'],
      ['/admin/circles', 'Altın günü'],
      ['/admin/submissions', 'Teklifler'],
      ['/admin/deliveries', 'Teslimat'],
      ['/admin/tenants', 'Kiracılar'],
      ['/admin/settings', 'Kurallar'],
      ['/trust', 'Şeffaflık'],
      ['/admin/logs', 'Kayıtlar'],
    ];
  }
  if (user.role === 'TENANT_ADMIN') {
    return [
      ['/tenant', 'Kiracı özeti'],
      ['/tenant/draws', 'Çekilişlerim'],
      ['/tenant/circles', 'Altın günü'],
      ['/tenant/people', 'Katılımcılar'],
      ['/tenant/settings', 'Marka'],
      ['/admin/logs', 'Kayıtlar'],
    ];
  }
  if (user.role === 'FINANCE' || user.role === 'FINANCE_APPROVER') {
    return [
      ['/finance', 'Finans'],
      ['/finance/payments', user.role === 'FINANCE' ? 'Hazırlık' : 'İkinci onay'],
      ['/finance/ledger', 'Defter'],
      ['/admin/logs', 'Kayıtlar'],
    ];
  }
  if (user.role === 'SUPPLIER') {
    return [
      ['/supplier', 'İş merkezi'],
      ['/supplier/products', 'Teklifler'],
    ];
  }
  if (user.role === 'INVESTOR') {
    return [
      ['/investor', 'Yatırımcı'],
      ['/finance', 'Finans'],
      ['/trust', 'Şeffaflık'],
      ['/admin/logs', 'Kayıtlar'],
    ];
  }
  return [
    ['/audit', 'Denetim'],
    ['/trust', 'Şeffaflık'],
    ['/finance', 'Finans'],
    ['/finance/ledger', 'Defter'],
    ['/admin/logs', 'Kayıtlar'],
  ];
}

function Guard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="auth-loading"><PageLoader label="Hesabın açılıyor…" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Shell({ children, wallet }: { children: ReactNode; wallet?: { balance: number; creditCount: number; bonus?: number } | null }) {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [progress, setProgress] = useState<any>(null);
  const [heldWallet, setHeldWallet] = useState<any>(null);
  useEffect(() => {
    if (user?.role === 'PARTICIPANT') api('/me/progress').then(setProgress).catch(() => undefined);
  }, [user?.role]);
  useEffect(() => {
    if (wallet) setHeldWallet(wallet);
  }, [wallet]);
  useEffect(() => {
    if (user?.role !== 'PARTICIPANT' || wallet) return;
    api('/wallet').then(setHeldWallet).catch(() => undefined);
  }, [user?.role, wallet]);
  if (!user) return null;
  const items = navFor(user);
  const mobile = user.role === 'PARTICIPANT'
    ? [
        ['/', 'Keşfet'],
        ['/draws', 'Çekiliş'],
        ['/tickets', 'Bilet'],
        ['/wallet', 'Cüzdan'],
        ['/profile', 'Profil'],
      ]
    : items;
  return (
    <>
      <SparkleField />
      <div className="notice">KAPALI GELİŞTİRME SÜRÜMÜ · Sanal bakiye · Gerçek ödeme, ödül veya lisanslı çekiliş hizmeti değildir.</div>
      <header className="header">
        <div className="head">
          <Link to={homeFor(user.role)}>
            <Logo name={user.tenant.brandName} />
          </Link>
          <div className="chips">
            {(wallet || heldWallet) && (
              <>
                <span className="chip cash"><Moji name="coin" size={18} /><span><small>Bakiye</small>{tl((wallet || heldWallet).balance)}</span></span>
                <span className="chip credit"><Moji name="ticket" size={18} /><span><small>Hak</small>{(wallet || heldWallet).creditCount}</span></span>
                {(wallet || heldWallet).bonus ? <span className="chip xp"><Moji name="gift" size={18} /><span><small>Bonus</small>{tl((wallet || heldWallet).bonus)}</span></span> : null}
              </>
            )}
            {user.role === 'PARTICIPANT' && !(wallet || heldWallet) && (
              <>
                <span className="chip skel" style={{ width: 96, height: 36 }} />
                <span className="chip skel" style={{ width: 72, height: 36 }} />
              </>
            )}
            {progress && (
              <>
                <span className="chip xp"><Moji name="star" size={18} /><span><small>XP</small>{progress.xp}</span></span>
                <span className="chip streak"><Moji name="fire" size={18} /><span><small>Seri</small>{progress.streakDays} gün</span></span>
              </>
            )}
            {user.role === 'PARTICIPANT' && !progress && (
              <>
                <span className="chip skel" style={{ width: 64, height: 36 }} />
                <span className="chip skel" style={{ width: 80, height: 36 }} />
              </>
            )}
            <span className="chip account-chip"><Icon name="user-round" /><span><small>Hesap</small>{user.name}</span></span>
          </div>
          <div className="head-actions">
            <ThemeToggle />
            <button className="btn small" onClick={() => { logout(); nav('/login'); }}>Çıkış</button>
          </div>
        </div>
      </header>
      <div className="shell">
        <aside className="side">
          {items.map(([to, label]) => (
            <button key={to} className={`navbtn ${loc.pathname === to || (to !== '/' && loc.pathname.startsWith(`${to}/`)) ? 'sel' : ''}`} onClick={() => nav(to)}>
              <Icon name={NAV_ICON[to] || 'sparkle'} />
              {label}
            </button>
          ))}
        </aside>
        <main className="main">{children}</main>
      </div>
      <nav className="bottom">
        {mobile.map(([to, label]) => (
          <button key={to} className={loc.pathname === to || (to !== '/' && loc.pathname.startsWith(`${to}/`)) ? 'sel' : ''} onClick={() => nav(to)}>
            <Icon name={NAV_ICON[to] || 'sparkle'} size={16} />
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}

type DemoAccount = {
  email: string;
  name: string;
  role: string;
  tenantSlug: string;
  brandName: string;
  password: string;
};

const DEMO_ROLES: { email: string; title: string; detail: string; icon: IconName; primary?: boolean }[] = [
  { email: 'deniz@sansabak.demo', title: 'Katılımcı', detail: 'Çekilişe katılır ve bilet alır', icon: 'user-round', primary: true },
  { email: 'yonetim@sansabak.demo', title: 'Yönetici', detail: 'Çekilişleri planlar ve yönetir', icon: 'crown', primary: true },
  { email: 'admin@abcoto.demo', title: 'Kiracı yöneticisi', detail: 'Kendi alanında çekiliş açar', icon: 'sparkles' },
  { email: 'uye@abcoto.demo', title: 'Kiracı üyesi', detail: 'ABC OTO alanında katılır', icon: 'ticket' },
  { email: 'finans@sansabak.demo', title: 'Finans', detail: 'Ödemeyi hazırlar', icon: 'coins' },
  { email: 'onay@sansabak.demo', title: 'Onay', detail: 'İkinci onayı verir', icon: 'badge-check' },
  { email: 'nova@sansabak.demo', title: 'Tedarikçi', detail: 'Ürün teklifi gönderir', icon: 'gift' },
  { email: 'yatirimci@sansabak.demo', title: 'Yatırımcı', detail: 'Özet ve finansı izler', icon: 'gem' },
  { email: 'denetci@sansabak.demo', title: 'Denetçi', detail: 'Kayıt ve şeffaflığı inceler', icon: 'medal' },
];

function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const pulse = usePulse();
  const [email, setEmail] = useState('deniz@sansabak.demo');
  const [password, setPassword] = useState('Demo123!');
  const [tenantSlug, setTenantSlug] = useState('sansabak');
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);
  const [accountsReady, setAccountsReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api<DemoAccount[]>('/auth/demo-accounts')
      .then(setAccounts)
      .catch(() => undefined)
      .finally(() => setAccountsReady(true));
  }, []);

  const enter = async (nextEmail: string, nextPassword: string, nextTenant: string) => {
    setError('');
    setBusy(nextEmail);
    try {
      await login(nextEmail, nextPassword, nextTenant);
      const me = await api<SessionUser>('/auth/me');
      nav(homeFor(me.role));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await enter(email, password, tenantSlug);
  };

  const roleCards = DEMO_ROLES.map((role) => {
    const acc = accounts.find((a) => a.email === role.email);
    return { ...role, acc };
  });

  return (
    <div className="auth">
      <SparkleField />
      <aside className="auth-aside">
        <div className="hero-spark"><Moji name="sparkles" size={42} /><Moji name="star" size={28} /></div>
        <Logo name="Şansa Bak" />
        <p className="hope-line"><Moji name="trophy" size={20} />{hopeLine(pulse)}</p>
        <p>Bugün şansına bak. Açık çekilişlerde kazanan bilet her an çıkabilir.</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-theme"><ThemeToggle /></div>
        <h1>Giriş</h1>
        <p className="hope-line"><Moji name="star" size={18} />{hopeLine(pulse)}</p>
        <p className="muted" style={{ margin: '0 0 16px' }}>Hesap türünü seç, tek dokunuşla şansına bak.</p>
        {!accountsReady && <PageLoader label="Hesaplar hazırlanıyor…" />}
        {accountsReady && <div className="demo-roles">
          {roleCards.map((role) => (
            <button
              key={role.email}
              type="button"
              className={`demo-role ${role.primary ? 'primary-role' : ''}`}
              disabled={!!busy}
              onClick={() => enter(role.acc?.email || role.email, role.acc?.password || 'Demo123!', role.acc?.tenantSlug || (role.email.endsWith('@abcoto.demo') ? 'abc-oto' : 'sansabak'))}
            >
              <Icon name={role.icon} />
              <span>
                <strong>{role.title}</strong>
                <small>{busy === (role.acc?.email || role.email) ? 'Giriş yapılıyor…' : role.detail}</small>
              </span>
            </button>
          ))}
        </div>}
        {error && <p style={{ color: 'var(--red)', marginTop: 10 }}>{error}</p>}
        <details className="manual-login">
          <summary>E-posta ile giriş</summary>
          <div className="fields" style={{ gridTemplateColumns: '1fr', marginTop: 12 }}>
            <label>Demo hesap
              <select value={email} onChange={(e) => {
                const acc = accounts.find((a) => a.email === e.target.value);
                setEmail(e.target.value);
                if (acc) setTenantSlug(acc.tenantSlug);
              }}>
                {accounts.map((a) => (
                  <option key={a.email + a.tenantSlug} value={a.email}>{a.brandName} · {a.name}</option>
                ))}
              </select>
            </label>
            <label>E-posta<input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Şifre<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn primary" type="submit" disabled={!!busy}>Giriş yap</button>
            <Link className="btn" to="/register">Kayıt ol</Link>
          </div>
        </details>
        <p className="auth-register"><Link to="/register">Hesabın yoksa kayıt ol</Link></p>
      </form>
    </div>
  );
}

function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const pulse = usePulse();
  const [form, setForm] = useState({ name: '', email: '', password: '', tenantSlug: 'sansabak' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="auth">
      <SparkleField />
      <aside className="auth-aside">
        <div className="hero-spark"><Moji name="gift" size={40} /><Moji name="star" size={26} /></div>
        <Logo name="Şansa Bak" />
        <p className="hope-line"><Moji name="trophy" size={20} />{hopeLine(pulse)}</p>
        <p>Hesabını aç, ilk çekilişine katıl. Şansın bugün de parlar.</p>
      </aside>
      <form className="auth-form" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await register(form);
          nav('/');
        } catch (err: any) {
          setError(err.message);
        } finally {
          setBusy(false);
        }
      }}>
        <div className="auth-theme"><ThemeToggle /></div>
        <h1>Kayıt</h1>
        <p className="hope-line"><Moji name="gift" size={18} />{hopeLine(pulse)}</p>
        <div className="fields" style={{ gridTemplateColumns: '1fr', marginTop: 16 }}>
          <label>Ad<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>E-posta<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Şifre<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <label>Alan
            <select value={form.tenantSlug} onChange={(e) => setForm({ ...form, tenantSlug: e.target.value })}>
              <option value="sansabak">Şansa Bak</option>
              <option value="abc-oto">ABC OTO</option>
            </select>
          </label>
        </div>
        {error && <p style={{ color: 'var(--red)' }}>{error}</p>}
        <button className="btn primary" style={{ marginTop: 14 }} disabled={busy}>{busy ? 'Hesabın açılıyor…' : 'Hesap oluştur'}</button>
      </form>
    </div>
  );
}

function almostGone(draw: { status?: string; remaining?: number; ticketCount?: number }) {
  return draw.status === 'ACTIVE' && !!draw.ticketCount && (draw.remaining || 0) > 0 && (draw.remaining || 0) / draw.ticketCount <= 0.2;
}

function DrawCard({ draw }: { draw: any }) {
  const scarce = almostGone(draw);
  return (
    <article className={`card ${scarce ? 'scarce-card' : ''}`}>
      <div className="art" style={{ background: ART[draw.kind] || ART.speaker }}>
        {draw.name.slice(0, 18)}
        <Moji name={draw.status === 'DONE' ? 'trophy' : 'ticket'} size={26} />
      </div>
      <div className="pad">
        <div className="between"><Pill status={draw.status} /><span className="muted">{draw.durationLabel}</span></div>
        <h3>{draw.name}</h3>
        <div className="price">{tl(draw.marketValue)}</div>
        <div className="muted">{draw.supplierName} · {tl(draw.ticketPrice)} / bilet</div>
        <div className={`bar ${scarce ? 'hot' : ''}`}><i style={{ width: `${draw.soldPct}%` }} /></div>
        <div className="between muted">
          <span>{draw.soldCount} / {draw.ticketCount} bilet</span>
          <span className={scarce ? 'scarce' : ''}>{scarce ? `Tükenmek üzere · ${draw.remaining}` : `kalan ${draw.remaining}`}</span>
        </div>
        <Link className="btn dark" to={`/draws/${draw.id}`}><Icon name="sparkles" size={16} />İncele</Link>
      </div>
    </article>
  );
}

function ParticipantHome({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const pulse = usePulse(user?.tenant.slug);
  const [draws, setDraws] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api('/draws'), api('/wallet'), api('/me/progress')])
      .then(([d, w, p]) => { setDraws(d); setWallet(w); setProgress(p); })
      .catch((e) => toast(e.message))
      .finally(() => setLoading(false));
  }, []);
  const active = draws.filter((d) => d.status === 'ACTIVE');
  return (
    <Shell wallet={wallet}>
      <section className="hero">
        <div className="hero-spark"><Moji name="sparkles" size={46} /><Moji name="star" size={28} /><Moji name="gift" size={32} /></div>
        <div className="hope-line"><Moji name="trophy" size={20} />{hopeLine(pulse, user?.tenant.brandName)}</div>
        <h1>Bugün şansına <span>bak.</span></h1>
        <p>Açık çekilişlerde kazanan bilet her an çıkabilir. Şansına bak, sıradaki ödül senin olabilir.</p>
        <div className="row">
          <Link className="btn primary" to="/draws"><Icon name="sparkles" />Çekilişleri gör</Link>
          <Link className="btn dark" to="/circles"><Icon name="gem" />Altın günü</Link>
          <Link className="btn" to="/plans"><Icon name="ticket" />Abonelik</Link>
          <Link className="btn" to="/tickets"><Icon name="ticket" />Biletlerim</Link>
        </div>
        {progress && (
          <div className="xpbar">
            <div className="bar"><i style={{ width: `${xpTrack(progress.xp).pct}%` }} /></div>
            <small>{progress.title} · {progress.xp} XP · sonraki unvana {xpTrack(progress.xp).remain} XP</small>
          </div>
        )}
      </section>
      {loading ? <MetricSkeletons /> : progress && (
        <div className="metrics">
          <div className="metric bonus"><span><Moji name="trophy" size={18} />Unvan</span><strong>{progress.title}</strong></div>
          <div className="metric"><span><Moji name="fire" size={18} />Seri</span><strong>{progress.streakDays} gün</strong></div>
          <div className="metric credit"><span><Moji name="ticket" size={18} />Bilet hakkı</span><strong>{wallet?.creditCount ?? 0}</strong></div>
          <div className="metric bonus"><span><Moji name="star" size={18} />XP</span><strong>{progress.xp}</strong></div>
        </div>
      )}
      <div className="between"><h2>Devam edenler</h2><Link to="/draws">Tümü</Link></div>
      {loading ? <div style={{ marginTop: 12 }}><CardSkeletons count={3} /></div> : (
        <>
          <div className="cards" style={{ marginTop: 12 }}>{active.map((d) => <DrawCard key={d.id} draw={d} />)}</div>
          {active.length === 0 && <p className="empty-state">Yeni çekilişler hazırlanıyor. Bu arada sonuçlara bak, şansın açık kalsın.</p>}
        </>
      )}
    </Shell>
  );
}

function DrawsPage({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const pulse = usePulse(user?.tenant.slug);
  const [draws, setDraws] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api('/draws'), api('/wallet').catch(() => null)])
      .then(([d, w]) => { setDraws(d); setWallet(w); })
      .catch((e) => toast(e.message))
      .finally(() => setLoading(false));
  }, []);
  const shown = draws.filter((d) => filter === 'ALL' || d.status === filter);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead">
        <h2>Çekiliş kataloğu</h2>
        <p>{pulse ? hopeLine(pulse, user?.tenant.brandName) : 'Şansını seç. Açık çekilişlerde kazanan bilet her an çıkabilir.'}</p>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        {['ALL', 'ACTIVE', 'UPCOMING', 'DONE', 'CANCELLED'].map((f) => (
          <button key={f} className={`btn small ${filter === f ? 'dark' : ''}`} onClick={() => setFilter(f)}>{f === 'ALL' ? 'Tümü' : STATUS[f]}</button>
        ))}
      </div>
      {loading ? <CardSkeletons /> : (
        <>
          <div className="cards">{shown.map((d) => <DrawCard key={d.id} draw={d} />)}</div>
          {shown.length === 0 && <p className="empty-state">Bu listede henüz çekiliş yok. Şansın açık kalsın, yeni turlar yolda.</p>}
        </>
      )}
    </Shell>
  );
}

function DrawDetailPage({ toast }: { toast: (t: string) => void }) {
  const { id } = useParams();
  const { user } = useAuth();
  const [draw, setDraw] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [qty, setQty] = useState(1);
  const [quote, setQuote] = useState<any>(null);
  const [scene, setScene] = useState<any>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [buying, setBuying] = useState(false);

  const load = async () => {
    const [d, w] = await Promise.all([api(`/draws/${id}`), user?.role === 'PARTICIPANT' ? api('/wallet') : Promise.resolve(null)]);
    setDraw(d);
    setWallet(w);
    if (d.status === 'DONE') api(`/draws/${id}/watch`, { method: 'POST' }).catch(() => undefined);
  };

  useEffect(() => { load().catch((e) => toast(e.message)); }, [id]);
  useEffect(() => {
    if (!id || user?.role !== 'PARTICIPANT' || draw?.status !== 'ACTIVE') return;
    setQuoteLoading(true);
    api(`/draws/${id}/quote?quantity=${qty}`)
      .then(setQuote)
      .catch(() => setQuote(null))
      .finally(() => setQuoteLoading(false));
  }, [id, qty, draw?.soldCount, draw?.status]);

  if (!draw) return <Shell wallet={wallet}><PageLoader label="Çekiliş açılıyor…" /></Shell>;

  return (
    <Shell wallet={wallet}>
      <Link to="/draws" className="btn small">← Katalog</Link>
      <div className="panel detail">
        <div className="art" style={{ height: 240, background: ART[draw.kind] || ART.speaker }}>{draw.name}<Moji name="sparkles" size={42} /></div>
        <div>
          <Pill status={draw.status} />
          <h1 style={{ margin: '8px 0' }}>{draw.name}</h1>
          <p className="muted">{draw.supplierName} · {tl(draw.marketValue)}</p>
          <p>Bilet {tl(draw.ticketPrice)} · {draw.soldCount}/{draw.ticketCount} · şans {draw.oddsLabel}</p>
          {almostGone(draw) && <p className="scarce">Tükenmek üzere · son {draw.remaining} bilet</p>}
          <div className={`bar ${almostGone(draw) ? 'hot' : ''}`} style={{ margin: '10px 0' }}><i style={{ width: `${draw.soldPct}%` }} /></div>
          <div className="callout">Biletler doldukça şansın netleşir. Kazanan bilet herkese açık kayda işlenir.</div>
          {draw.eligibleCredits > 0 && <div className="callout credit">Bu çekilişte kullanabileceğin {draw.eligibleCredits} bilet hakkın var. Önce haklar harcanır.</div>}
          {user?.role === 'PARTICIPANT' && draw.status === 'ACTIVE' && (
            <>
              <label>Bilet adedi<input type="number" min={1} max={draw.remaining} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></label>
              {quoteLoading && <PageLoader compact label="Şansın hesaplanıyor…" />}
              {!quoteLoading && quote && (
                <div className="callout">
                  Hak: {quote.creditUse} · Nakit: {tl(quote.cashTotal)} · Olasılık {quote.odds}
                  <div>{quote.loseNote}</div>
                </div>
              )}
              <button className="btn primary" disabled={!quote?.canAfford || buying || quoteLoading} onClick={async () => {
                setBuying(true);
                try {
                  const res = await api<any>(`/draws/${id}/buy`, { method: 'POST', body: JSON.stringify({ quantity: qty }) });
                  toast('Biletlerin kaydedildi. Şansın açık.');
                  setDraw(res.draw);
                  if (res.finished) setScene(res.draw);
                  const w = await api('/wallet');
                  setWallet(w);
                } catch (e: any) { toast(e.message); }
                finally { setBuying(false); }
              }}><Icon name="ticket" />{buying ? 'Katılıyorsun…' : 'Katıl'}</button>
            </>
          )}
          {draw.myTicketCount > 0 && <p style={{ marginTop: 10 }}>Biletlerin: {draw.myTicketNumbers.map((n: number) => `#${n}`).join(', ')}</p>}
          {draw.status === 'DONE' && (
            <div className="callout credit" style={{ marginTop: 12 }}>
              Kazanan bilet #{draw.winnerTicketNo} · {draw.winnerPublic}
              {draw.won ? ' · Bu çekilişi sen kazandın.' : ' · Bu tur kapandı. Sıradaki çekilişte şansın devam ediyor.'}
              {draw.myGrant && <div>Bu turdan {draw.myGrant.ticketsGranted} bilet hakkı kazandın.</div>}
            </div>
          )}
        </div>
      </div>
      {scene && (
        <div className="modal" onClick={() => setScene(null)}>
          <div className="panel scene" onClick={(e) => e.stopPropagation()}>
            <Moji name={scene.won ? 'trophy' : 'sparkles'} size={54} />
            <div className="muted">Sonuç</div>
            <div className="big">#{scene.winnerTicketNo}</div>
            <p>{scene.won ? 'Tebrikler, kazanan bilet sende.' : 'Bu tur kapandı. Sıradaki çekilişte şansın devam ediyor.'}</p>
            {scene.myGrant && <div className="callout credit">Bu turdan {scene.myGrant.ticketsGranted} bilet hakkı kazandın.</div>}
            <button className="btn primary" onClick={() => setScene(null)}>Tamam</button>
          </div>
        </div>
      )}
    </Shell>
  );
}

function TicketsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api('/me/tickets'), api('/wallet')])
      .then(([t, w]) => { setRows(t); setWallet(w); })
      .catch((e) => toast(e.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>Biletlerim</h2><p>Katıldığın her çekiliş yeni bir fırsat. Sonuçlar burada parlar.</p></div>
      {loading ? <TableSkeleton /> : (
        <div className="panel tablewrap">
          <table>
            <thead><tr><th>Ürün</th><th>Biletler</th><th>Durum</th><th>Sonuç</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.drawId}>
                  <td><Link to={`/draws/${r.drawId}`}>{r.name}</Link></td>
                  <td>{r.numbers.map((n: number) => `#${n}`).join(', ')}</td>
                  <td><Pill status={r.status} /></td>
                  <td>{r.won ? 'Kazandın' : r.grant ? `${r.grant} hak` : r.status === 'DONE' ? 'Sıradaki tur' : r.status === 'CANCELLED' ? 'İade edildi' : 'Şansın açık'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="empty-state">Henüz biletin yok. Açık çekilişlerden birine katıl, şansın başlasın.</p>}
        </div>
      )}
    </Shell>
  );
}

function WalletPage({ toast }: { toast: (t: string) => void }) {
  const [wallet, setWallet] = useState<any>(null);
  const [amount, setAmount] = useState(250);
  const [mode, setMode] = useState<'topup' | 'withdraw' | null>(null);
  const load = () => api('/wallet').then(setWallet).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  if (!wallet) return <Shell><PageLoader label="Cüzdanın açılıyor…" /></Shell>;
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>Cüzdanım</h2><p>Bakiyen ve hakların bir sonraki çekilişin için hazır.</p></div>
      <div className="metrics">
        <div className="metric bonus"><span><Moji name="coin" size={18} />Ana bakiye</span><strong>{tl(wallet.balance)}</strong></div>
        <div className="metric bonus"><span><Moji name="gift" size={18} />Bonus</span><strong>{tl(wallet.bonus)}</strong></div>
        <div className="metric credit"><span><Moji name="ticket" size={18} />Bilet hakları</span><strong>{wallet.creditCount}</strong></div>
        <div className="metric"><span><Icon name="wallet" />Bekleyen çekim</span><strong>{tl(wallet.pendingWithdraw)}</strong></div>
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => setMode('topup')}><Moji name="coin" size={18} />Sanal yükle</button>
        <button className="btn" onClick={() => setMode('withdraw')}>Çekim talebi</button>
        <Link className="btn credit" to="/draws"><Moji name="ticket" size={18} />Haklarımı kullan</Link>
        <Link className="btn" to="/plans">Abonelik hakları</Link>
      </div>
      <div className="panel">
        <h3><Moji name="gift" size={22} /> Hakların</h3>
        {wallet.credits.length === 0 && <p className="muted">Hakların sonraki turlarda birikebilir. Şimdilik açık çekilişlere bakabilirsin.</p>}
        {wallet.credits.map((c: any) => (
          <div key={c.id} className="credit-row">
            <strong><Moji name="star" size={18} /> {c.remaining} hak</strong>
            <span className="muted">tavan {tl(c.maxTicketPrice)} · son {dt(c.expiresAt)}</span>
          </div>
        ))}
      </div>
      <div className="panel tablewrap">
        <h3>Hareketler</h3>
        <table>
          <thead><tr><th>Tarih</th><th>İşlem</th><th>Tutar</th><th>Hak</th></tr></thead>
          <tbody>
            {wallet.ledger.map((l: any) => (
              <tr key={l.id}><td>{dt(l.createdAt)}</td><td>{l.label}</td><td>{tl(l.amount)}</td><td>{l.credits || '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {mode && (
        <div className="modal" onClick={() => setMode(null)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <h3>{mode === 'topup' ? 'Sanal bakiye yükle' : 'Sanal çekim talebi'}</h3>
            <div className="callout">Kart veya IBAN alınmaz. Bu işlem yalnızca geliştirme bakiyesidir.</div>
            <div className="row" style={{ margin: '10px 0' }}>
              {[100, 250, 500, 1000].map((n) => <button key={n} className="btn small" onClick={() => setAmount(n)}>{n} TL</button>)}
            </div>
            <label>Tutar<input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></label>
            <button className="btn primary" style={{ marginTop: 12 }} onClick={async () => {
              try {
                const w = await api(`/wallet/${mode === 'topup' ? 'topup' : 'withdraw'}`, { method: 'POST', body: JSON.stringify({ amount }) });
                setWallet(w);
                setMode(null);
                toast('Cüzdan güncellendi.');
              } catch (e: any) { toast(e.message); }
            }}>Onayla</button>
          </div>
        </div>
      )}
    </Shell>
  );
}

function ProfilePage({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const [progress, setProgress] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api('/me/progress'), api('/me/notifications'), api('/wallet')])
      .then(([p, n, w]) => { setProgress(p); setNotes(n); setWallet(w); })
      .catch((e) => toast(e.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>{user?.name}</h2><p>{user?.publicCode} · Her katılım seni bir sonraki unvana taşır.</p></div>
      {loading && <MetricSkeletons />}
      {!loading && progress && (
        <>
          <div className="metrics">
            <div className="metric bonus"><span><Moji name="trophy" size={18} />Unvan</span><strong>{progress.title}</strong></div>
            <div className="metric"><span><Moji name="fire" size={18} />Seri</span><strong>{progress.streakDays} gün</strong></div>
            <div className="metric"><span><Moji name="star" size={18} />İzlenen sonuç</span><strong>{progress.resultsWatched}</strong></div>
            <div className="metric credit"><span><Moji name="ticket" size={18} />Katılım</span><strong>{progress.participations}</strong></div>
          </div>
          <div className="xpbar" style={{ marginBottom: 16 }}>
            <div className="bar"><i style={{ width: `${xpTrack(progress.xp).pct}%` }} /></div>
            <small>{progress.xp} XP · sonraki unvana {xpTrack(progress.xp).remain} XP</small>
          </div>
          <div className="cards">
            {progress.badges.map((b: any) => (
              <div key={b.code} className={`badge ${b.earned ? 'on' : ''}`}>
                <Moji name={b.earned ? 'medal' : 'star'} size={32} />
                <strong>{b.name}</strong>
                <p className="muted">{b.description}</p>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="panel">
        <h3>Bildirimler</h3>
        {loading ? <TableSkeleton rows={3} /> : notes.length === 0 ? <p className="muted">Yeni haberler burada parlayacak.</p> : notes.map((n) => <p key={n.id}><strong>{n.title}</strong> · {n.body}</p>)}
      </div>
      <div className="row">
        <Link className="btn" to="/tickets">Biletlerim</Link>
        <Link className="btn" to="/circles">Altın günü</Link>
        <Link className="btn" to="/plans">Abonelik</Link>
        <Link className="btn" to="/results">Sonuçlar</Link>
        <Link className="btn" to="/trust">Şeffaflık</Link>
      </div>
    </Shell>
  );
}

function ResultsPage({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const pulse = usePulse(user?.tenant.slug);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api('/results').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false));
  }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Sonuçlar</h2><p>{pulse ? hopeLine(pulse, user?.tenant.brandName) : 'Kazananlar herkese açık kayda işlenir.'}</p></div>
      {loading ? <TableSkeleton /> : (
        <div className="panel tablewrap">
          <table>
            <thead><tr><th>No</th><th>Ürün</th><th>Durum</th><th>Kazanan</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}><td>#{r.publicNo}</td><td>{r.name}</td><td><Pill status={r.status} /></td><td>{r.winnerPublic || '—'} {r.winnerTicketNo ? `#${r.winnerTicketNo}` : ''}</td></tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="empty-state">İlk kazananlar burada görünecek. Şansın açık kalsın.</p>}
        </div>
      )}
    </Shell>
  );
}

function TrustPage({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api('/trust').then(setData).catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell><PageLoader label="Kazanan kayıtları açılıyor…" /></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Şeffaflık merkezi</h2><p>Kazananlar herkese açık kayıttır. Kişisel veri gösterilmez.</p></div>
      <div className="metrics">
        <div className="metric"><span>Tamamlanan</span><strong>{data.completed}</strong></div>
        <div className="metric"><span>İptal</span><strong>{data.cancelled}</strong></div>
        <div className="metric"><span>Teselli hakkı</span><strong>{data.consolationGrants}</strong></div>
        <div className="metric"><span>Doluluk kuralı</span><strong>{data.fillRule}</strong></div>
      </div>
      <div className="panel tablewrap">
        <table>
          <thead><tr><th>Çekiliş</th><th>Kazanan</th><th>Bilet</th><th>Teslimat</th></tr></thead>
          <tbody>
            {data.results.map((r: any) => (
              <tr key={r.publicNo}><td>#{r.publicNo} {r.name}</td><td>{r.winnerPublic}</td><td>#{r.winningTicketNo}</td><td>{r.delivered ? 'Teslim' : 'Bekliyor'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function AdminHome({ toast, title = 'Operasyon', subtitle }: { toast: (t: string) => void; title?: string; subtitle?: string }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api('/admin/dashboard').then(setData).catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell><PageLoader label="Özet hazırlanıyor…" /></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      <div className="metrics">
        <div className="metric"><span>Aktif</span><strong>{data.active}</strong></div>
        <div className="metric"><span>Planlı</span><strong>{data.upcoming}</strong></div>
        <div className="metric"><span>Teklif</span><strong>{data.pendingSubmissions}</strong></div>
        <div className="metric"><span>Teslimat</span><strong>{data.pendingDeliveries}</strong></div>
      </div>
      <DrawTable rows={data.draws} />
    </Shell>
  );
}

function DrawTable({ rows, fill }: { rows: any[]; fill?: (id: string) => void }) {
  return (
    <div className="panel tablewrap">
      <table>
        <thead><tr><th>No</th><th>Ürün</th><th>Durum</th><th>Bilet</th><th></th></tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              <td>#{d.publicNo}</td>
              <td>{d.name}</td>
              <td><Pill status={d.status} /></td>
              <td>{d.soldCount}/{d.ticketCount}</td>
              <td className="row">
                <Link className="btn small" to={`/draws/${d.id}`}>Aç</Link>
                {fill && d.status === 'ACTIVE' && <button className="btn small" onClick={() => fill(d.id)}>Demo doldur</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AdminDraws({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => api('/admin/dashboard').then((d) => setRows(d.draws)).catch((e) => toast(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Çekiliş yönetimi</h2><p>Demo doldur, kalan biletleri havuz kaydıyla tamamlar ve sonucu üretir.</p></div>
      {loading && rows.length === 0 ? <TableSkeleton /> : <DrawTable rows={rows} fill={async (id) => { await api(`/admin/draws/${id}/fill`, { method: 'POST' }); toast('Çekiliş tamamlandı.'); load(); }} />}
    </Shell>
  );
}

function SubmissionsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => api('/admin/submissions').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Ürün teklifleri</h2></div>
      {loading && rows.length === 0 ? <TableSkeleton /> : <div className="panel tablewrap">
        <table>
          <thead><tr><th>Ürün</th><th>Firma</th><th>Durum</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.supplier?.name}</td>
                <td><Pill status={r.status} /></td>
                <td className="row">
                  {['PENDING', 'REVIEW'].includes(r.status) && (
                    <>
                      <button className="btn small primary" onClick={async () => { await api(`/admin/submissions/${r.id}/review`, { method: 'POST', body: JSON.stringify({ status: 'APPROVED' }) }); load(); }}>Onayla</button>
                      <button className="btn small" onClick={async () => { await api(`/admin/submissions/${r.id}/review`, { method: 'POST', body: JSON.stringify({ status: 'REVIEW' }) }); load(); }}>İncele</button>
                    </>
                  )}
                  {r.status === 'APPROVED' && (
                    <button className="btn small" onClick={async () => {
                      await api(`/admin/submissions/${r.id}/plan`, { method: 'POST', body: JSON.stringify({ ticketPrice: 5, ticketCount: 20, expense: 200, durationType: 'DAILY' }) });
                      toast('Yarın için planlandı.');
                      load();
                    }}>Planla</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </Shell>
  );
}

function DeliveriesPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => api('/admin/deliveries').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Teslimatlar</h2></div>
      {loading && rows.length === 0 ? <TableSkeleton /> : <div className="panel tablewrap">
        <table>
          <thead><tr><th>Ürün</th><th>Kazanan</th><th>Durum</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.draw?.name}</td>
                <td>{r.draw?.winnerPublic}</td>
                <td>{r.delivered ? 'Teslim edildi' : 'Bekliyor'}</td>
                <td>{!r.delivered && <button className="btn small" onClick={async () => { await api(`/admin/deliveries/${r.drawId}/complete`, { method: 'POST' }); load(); }}>Teslim et</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </Shell>
  );
}

function LogsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api('/admin/logs').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>İşlem kayıtları</h2></div>
      {loading ? <TableSkeleton /> : (
        <div className="panel">
          {rows.map((r) => <p key={r.id}><span className="muted">{dt(r.createdAt)}</span> · <strong>{r.actor}</strong> · {r.action}</p>)}
        </div>
      )}
    </Shell>
  );
}

function SettingsPage({ toast }: { toast: (t: string) => void }) {
  const { refresh } = useAuth();
  const [form, setForm] = useState<any>(null);
  useEffect(() => { api('/admin/tenant').then(setForm).catch((e) => toast(e.message)); }, []);
  if (!form) return <Shell><PageLoader label="Marka ayarları açılıyor…" /></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Marka ve teselli kuralı</h2><p>Ana renk buton ve seçili menüyü, vurgu rengi fiyat ve ödül vurgularını yönetir.</p></div>
      <div className="panel fields">
        <label>Görünen ad<input value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} /></label>
        <label>Slogan<input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></label>
        <label>Ana renk
          <span className="color-field">
            <input type="color" value={form.primaryColor || '#C45A14'} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} />
            <input value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} />
          </span>
        </label>
        <label>Vurgu
          <span className="color-field">
            <input type="color" value={form.accentColor || '#8F6A22'} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} />
            <input value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} />
          </span>
        </label>
        <label>Teselli oranı<input type="number" step="0.01" value={Number(form.consolationRate)} onChange={(e) => setForm({ ...form, consolationRate: e.target.value })} /></label>
        <label>Hak adedi<input type="number" value={form.consolationTickets} onChange={(e) => setForm({ ...form, consolationTickets: e.target.value })} /></label>
      </div>
      <div className="actions">
        <button className="btn primary" onClick={async () => { await api('/admin/tenant', { method: 'PATCH', body: JSON.stringify(form) }); await refresh(); toast('Kaydedildi.'); }}>Kaydet</button>
      </div>
    </Shell>
  );
}

function TenantsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api('/admin/tenants').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Kiracılar</h2><p>ABC OTO kendi alanında bağımsız çalışır.</p></div>
      {loading ? <CardSkeletons count={2} /> : (
        <div className="cards">
          {rows.map((t) => (
            <div className="card pad" key={t.id}>
              <h3>{t.brandName}</h3>
              <p className="muted">{t.slug}</p>
              <p>{t.tagline}</p>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

function FinancePage({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api('/finance/summary').then(setData).catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell><PageLoader label="Finans özeti hazırlanıyor…" /></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Finans özeti</h2><p>{data.note}</p></div>
      <div className="metrics">
        <div className="metric"><span>Brüt</span><strong>{tl(data.gross)}</strong></div>
        <div className="metric"><span>Maliyet</span><strong>{tl(data.cost + data.expense)}</strong></div>
        <div className="metric"><span>Model fark</span><strong>{tl(data.modelDiff)}</strong></div>
        <div className="metric credit"><span>Teselli bileti</span><strong>{data.consolationTickets}</strong></div>
      </div>
    </Shell>
  );
}

function PaymentsPage({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const load = () => api('/finance/payments').then(setData).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  if (!data) return <Shell><PageLoader label="Ödeme listesi açılıyor…" /></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Ödeme ve onay</h2></div>
      <div className="panel tablewrap">
        <h3>Çekim talepleri</h3>
        <table>
          <thead><tr><th>Kullanıcı</th><th>Tutar</th><th>Durum</th><th></th></tr></thead>
          <tbody>
            {data.withdrawals.map((w: any) => (
              <tr key={w.id}>
                <td>{w.userName}</td><td>{tl(w.amount)}</td><td><Pill status={w.status} /></td>
                <td>
                  {user?.role === 'FINANCE' && w.status === 'PENDING' && <button className="btn small" onClick={async () => { await api(`/finance/withdrawals/${w.id}/prepare`, { method: 'POST' }); load(); }}>Hazırla</button>}
                  {user?.role === 'FINANCE_APPROVER' && w.status === 'PREPARED' && <button className="btn small primary" onClick={async () => { await api(`/finance/withdrawals/${w.id}/approve`, { method: 'POST' }); load(); }}>Onayla</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel tablewrap">
        <h3>Tedarikçi ödemeleri</h3>
        <table>
          <thead><tr><th>Ürün</th><th>Tutar</th><th>Teslimat</th><th>Durum</th><th></th></tr></thead>
          <tbody>
            {data.payouts.map((p: any) => (
              <tr key={p.id}>
                <td>{p.product}</td><td>{tl(p.amount)}</td><td>{p.delivered ? 'Teslim' : 'Bekliyor'}</td><td><Pill status={p.status} /></td>
                <td>
                  {user?.role === 'FINANCE' && p.status === 'PENDING' && p.delivered && <button className="btn small" onClick={async () => { await api(`/finance/payouts/${p.id}/prepare`, { method: 'POST' }); load(); }}>Hazırla</button>}
                  {user?.role === 'FINANCE_APPROVER' && p.status === 'PREPARED' && <button className="btn small primary" onClick={async () => { await api(`/finance/payouts/${p.id}/approve`, { method: 'POST' }); load(); }}>Onayla</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function LedgerPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api('/finance/ledger').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Hesap hareketleri</h2></div>
      {loading ? <TableSkeleton /> : (
        <div className="panel tablewrap">
          <table>
            <thead><tr><th>Tarih</th><th>İşlem</th><th>Tutar</th><th>Hak</th></tr></thead>
            <tbody>
              {rows.map((r) => <tr key={r.id}><td>{dt(r.createdAt)}</td><td>{r.label}</td><td>{tl(Number(r.amount))}</td><td>{r.credits}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

function SupplierPage({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ name: '', marketValue: 5000, cost: 4000, stock: 5, category: 'Elektronik', kind: 'speaker' });
  const load = () => api('/supplier/home').then(setData).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  if (!data) return <Shell><PageLoader label="İş merkezi açılıyor…" /></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>{data.supplier?.name}</h2><p>Yalnızca kendi teklif ve çekilişlerin görünür.</p></div>
      <div className="panel fields">
        <label>Ürün<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Piyasa değeri<input type="number" value={form.marketValue} onChange={(e) => setForm({ ...form, marketValue: Number(e.target.value) })} /></label>
        <label>Talep<input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} /></label>
        <label>Stok<input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></label>
      </div>
      <div className="actions">
        <button className="btn primary" onClick={async () => { await api('/supplier/submissions', { method: 'POST', body: JSON.stringify(form) }); toast('Teklif gönderildi.'); load(); }}>Teklif gönder</button>
      </div>
      <DrawTable rows={data.draws} />
    </Shell>
  );
}

function TenantHome({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  return <AdminHome toast={toast} title={user?.tenant.brandName || 'Kiracı özeti'} subtitle="Bu alan yalnızca kendi çekilişlerini ve katılımcılarını gösterir." />;
}

function TenantDraws({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', marketValue: 10000, ticketPrice: 20, ticketCount: 16, durationType: 'WEEKLY', category: 'Otomobil', kind: 'car' });
  const load = () => api('/draws').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Kiracı çekilişleri</h2><p>Bu çekilişler yalnızca ABC OTO alanında görünür.</p></div>
      <div className="panel fields">
        <label>Ürün<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Değer<input type="number" value={form.marketValue} onChange={(e) => setForm({ ...form, marketValue: Number(e.target.value) })} /></label>
        <label>Bilet fiyatı<input type="number" value={form.ticketPrice} onChange={(e) => setForm({ ...form, ticketPrice: Number(e.target.value) })} /></label>
        <label>Adet<input type="number" value={form.ticketCount} onChange={(e) => setForm({ ...form, ticketCount: Number(e.target.value) })} /></label>
      </div>
      <div className="actions">
        <button className="btn primary" onClick={async () => { await api('/admin/draws', { method: 'POST', body: JSON.stringify(form) }); toast('Çekiliş açıldı.'); load(); }}>Çekiliş aç</button>
      </div>
      {loading && rows.length === 0 ? <TableSkeleton /> : <DrawTable rows={rows} fill={async (id) => { await api(`/admin/draws/${id}/fill`, { method: 'POST' }); load(); }} />}
    </Shell>
  );
}

function PeoplePage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api('/admin/people').then(setRows).catch((e) => toast(e.message)).finally(() => setLoading(false)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Katılımcılar</h2></div>
      {loading ? <TableSkeleton /> : (
        <div className="panel tablewrap">
          <table>
            <thead><tr><th>Kod</th><th>Ad</th><th>Rol</th><th>Bakiye</th></tr></thead>
            <tbody>
              {rows.map((r) => <tr key={r.email}><td>{r.publicCode}</td><td>{r.name}</td><td>{r.role}</td><td>{tl(r.balance || 0)}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

function PlansPage({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const load = async () => {
    const [catalog, nextWallet] = await Promise.all([
      api('/plans'),
      user?.role === 'PARTICIPANT' ? api('/wallet') : Promise.resolve(null),
    ]);
    setData(catalog);
    setWallet(nextWallet);
  };
  useEffect(() => { load().catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell wallet={wallet}><PageLoader label="Abonelikler açılıyor…" /></Shell>;
  return (
    <Shell wallet={wallet}>
      <div className="pagehead">
        <h2>Aylık abonelik</h2>
        <p>Bir modele abone ol, her ay bilet hakkı kazan. Haklar bilet tavanına kadar çekilişlerde önce kullanılır.</p>
      </div>
      {data.current && (
        <div className="callout credit">
          Açık aboneliğin: {data.current.plan.name} · {data.current.plan.ticketRights} hak · dönem sonu {dt(data.current.currentPeriodEnd)}
          {data.current.status === 'PAST_DUE' ? ' · Yenileme için bakiye bekleniyor.' : ''}
          {data.current.cancelledAt ? ' · Dönem sonunda yenilenmeyecek.' : ''}
          {user?.role === 'PARTICIPANT' && !data.current.cancelledAt && (
            <div style={{ marginTop: 8 }}>
              <button className="btn small" disabled={!!busy} onClick={async () => {
                setBusy('cancel');
                try {
                  setData(await api('/plans/cancel', { method: 'POST' }));
                  toast('Abonelik dönem sonunda kapanacak.');
                } catch (e: any) { toast(e.message); }
                finally { setBusy(''); }
              }}>Yenilemeyi durdur</button>
            </div>
          )}
        </div>
      )}
      <div className="cards">
        {data.plans.map((plan: any) => (
          <article key={plan.id} className="card">
            <div className="art" style={{ background: ART.ticket || ART.speaker }}>
              Aylık hak
              <Moji name="ticket" size={26} />
            </div>
            <div className="pad">
              <h3>{plan.name}</h3>
              <p className="muted">{plan.blurb}</p>
              <div className="price">{tl(plan.monthlyPrice)} / ay</div>
              <p>{plan.paidTickets} bilet hakkı + {plan.bonusTickets} hediye</p>
              <p className="muted">Bilet tavanı {tl(plan.maxTicketPrice)} · haklar dönem sonunda biter</p>
              {user?.role === 'PARTICIPANT' && (
                <button
                  className="btn primary"
                  disabled={!!data.current || busy === plan.id}
                  onClick={async () => {
                    setBusy(plan.id);
                    try {
                      const next = await api<any>('/plans/subscribe', { method: 'POST', body: JSON.stringify({ planId: plan.id }) });
                      setData(next);
                      setWallet(await api('/wallet'));
                      toast(`${plan.name} aboneliğin başladı. Hakların cüzdana işlendi.`);
                    } catch (e: any) { toast(e.message); }
                    finally { setBusy(''); }
                  }}
                >
                  {data.current ? 'Açık aboneliğin var' : busy === plan.id ? 'Abone olunuyor…' : 'Abone ol'}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </Shell>
  );
}

function CirclesPage({ toast, admin }: { toast: (t: string) => void; admin?: boolean }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: 'Oyun konsolu altın günü', prizeName: 'Oyun konsolu', marketValue: 50000, seatCount: 12, monthlyAmount: 5000 });
  const load = async () => {
    const [circles, nextWallet] = await Promise.all([
      api('/circles'),
      user?.role === 'PARTICIPANT' ? api('/wallet') : Promise.resolve(null),
    ]);
    setRows(circles);
    setWallet(nextWallet);
  };
  useEffect(() => { load().catch((e) => toast(e.message)).finally(() => setLoading(false)); }, []);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead">
        <h2>Altın günü</h2>
        <p>Bir gruba abone ol. Kontenjan dolunca iki haftada bir kura çekilir. Kazanan bir kez ödül alır, sıra henüz kazanmayanlara geçer. Grup bitene kadar herkes bir kez kazanır.</p>
      </div>
      {admin && (user?.role === 'PLATFORM_ADMIN' || user?.role === 'TENANT_ADMIN') && (
        <form className="panel" onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api('/circles', { method: 'POST', body: JSON.stringify(form) });
            toast('Altın günü açıldı.');
            await load();
          } catch (err: any) { toast(err.message); }
        }}>
          <h3>Yeni altın günü</h3>
          <div className="fields">
            <label>Ad<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Ödül<input value={form.prizeName} onChange={(e) => setForm({ ...form, prizeName: e.target.value })} /></label>
            <label>Piyasa değeri<input type="number" value={form.marketValue} onChange={(e) => setForm({ ...form, marketValue: Number(e.target.value) })} /></label>
            <label>Kişi sayısı<input type="number" min={2} value={form.seatCount} onChange={(e) => setForm({ ...form, seatCount: Number(e.target.value) })} /></label>
            <label>Aylık aidat<input type="number" value={form.monthlyAmount} onChange={(e) => setForm({ ...form, monthlyAmount: Number(e.target.value) })} /></label>
          </div>
          <button className="btn primary" type="submit">Aç</button>
        </form>
      )}
      {loading ? <CardSkeletons count={3} /> : (
        <div className="cards">
          {rows.map((circle) => (
            <article key={circle.id} className="card">
              <div className="art" style={{ background: ART[circle.kind] || ART.speaker }}>
                {circle.prizeName}
                <Moji name="gift" size={26} />
              </div>
              <div className="pad">
                <div className="between"><Pill status={circle.status} /><span className="muted">#{circle.publicNo}</span></div>
                <h3>{circle.name}</h3>
                <div className="price">{tl(circle.marketValue)}</div>
                <p className="muted">{circle.seatCount} kişi · aylık {tl(circle.monthlyAmount)} · {circle.drawEveryDays} günde bir kura</p>
                <div className="bar"><i style={{ width: `${Math.round((circle.filledCount / circle.seatCount) * 100)}%` }} /></div>
                <p className="muted">{circle.filledCount} / {circle.seatCount} koltuk · kalan {circle.remainingSeats}</p>
                {circle.joined && <p>Koltuk {circle.mySeat} · {circle.won ? 'Bu ödülü aldın' : 'Sıran gelebilir'}</p>}
                <Link className="btn dark" to={`/circles/${circle.id}`}>İncele</Link>
              </div>
            </article>
          ))}
          {rows.length === 0 && <p className="empty-state">Açık altın günü yok.</p>}
        </div>
      )}
    </Shell>
  );
}

function CircleDetailPage({ toast }: { toast: (t: string) => void }) {
  const { id } = useParams();
  const { user } = useAuth();
  const [circle, setCircle] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [row, nextWallet] = await Promise.all([
      api(`/circles/${id}`),
      user?.role === 'PARTICIPANT' ? api('/wallet') : Promise.resolve(null),
    ]);
    setCircle(row);
    setWallet(nextWallet);
  };
  useEffect(() => { load().catch((e) => toast(e.message)); }, [id]);
  if (!circle) return <Shell wallet={wallet}><PageLoader label="Altın günü açılıyor…" /></Shell>;
  return (
    <Shell wallet={wallet}>
      <Link to={user?.role === 'PARTICIPANT' ? '/circles' : user?.role === 'TENANT_ADMIN' ? '/tenant/circles' : '/admin/circles'} className="btn small">← Altın günleri</Link>
      <div className="panel detail">
        <div className="art" style={{ height: 240, background: ART[circle.kind] || ART.speaker }}>{circle.prizeName}<Moji name="gift" size={42} /></div>
        <div>
          <Pill status={circle.status} />
          <h1 style={{ margin: '8px 0' }}>{circle.name}</h1>
          <p className="muted">{tl(circle.marketValue)} · {circle.seatCount} kişi · aylık {tl(circle.monthlyAmount)}</p>
          <div className="callout">
            Kontenjan dolunca grup başlar. Her {circle.drawEveryDays} günde bir kura, henüz kazanmayanlar arasından bir kişiyi ödül sahibi yapar. Kazanan aynı grupta bir daha çıkmaz. {circle.seatCount} tur sonunda herkes bir kez {circle.prizeName.toLowerCase()} alır.
          </div>
          <p>{circle.filledCount} / {circle.seatCount} koltuk dolu · tur {circle.round}</p>
          {circle.nextDrawAt && <p className="muted">Sıradaki kura {dt(circle.nextDrawAt)}</p>}
          {circle.joined && <p>Senin koltuğun {circle.mySeat}. {circle.won ? 'Bu gruptaki ödülü aldın.' : 'Henüz kazanmadın, sıran gelebilir.'}</p>}
          {user?.role === 'PARTICIPANT' && circle.status === 'OPEN' && !circle.joined && (
            <button className="btn primary" disabled={busy} onClick={async () => {
              setBusy(true);
              try {
                setCircle(await api(`/circles/${id}/join`, { method: 'POST' }));
                setWallet(await api('/wallet'));
                toast('Altın gününe katıldın. İlk aidat bakiyenden alındı.');
              } catch (e: any) { toast(e.message); }
              finally { setBusy(false); }
            }}>{busy ? 'Katılıyorsun…' : `Katıl · ${tl(circle.monthlyAmount)}`}</button>
          )}
          {user?.role === 'PLATFORM_ADMIN' && circle.status === 'ACTIVE' && (
            <button className="btn primary" disabled={busy} onClick={async () => {
              setBusy(true);
              try {
                setCircle(await api(`/circles/${id}/draw`, { method: 'POST' }));
                toast('Kura çekildi.');
              } catch (e: any) { toast(e.message); }
              finally { setBusy(false); }
            }}>Kurayı çek</button>
          )}
        </div>
      </div>
      <div className="panel tablewrap">
        <h3>Koltuklar</h3>
        <table>
          <thead><tr><th>Koltuk</th><th>Katılımcı</th><th>Durum</th><th>Tur</th></tr></thead>
          <tbody>
            {circle.members.map((m: any) => (
              <tr key={m.seatNo}>
                <td>{m.seatNo}{m.mine ? ' · sen' : ''}</td>
                <td>{m.publicCode}</td>
                <td><Pill status={m.status} /></td>
                <td>{m.wonRound ? `Tur ${m.wonRound}` : 'Bekliyor'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {circle.members.length === 0 && <p className="empty-state">İlk koltuk boş. Katılınca grup dolmaya başlar.</p>}
      </div>
      <div className="panel tablewrap">
        <h3>Kuralar</h3>
        <table>
          <thead><tr><th>Tur</th><th>Kazanan</th><th>Tarih</th></tr></thead>
          <tbody>
            {circle.rounds.map((r: any) => (
              <tr key={r.roundNo}>
                <td>{r.roundNo}</td>
                <td>{r.winnerPublic}{r.mine ? ' · sen' : ''}</td>
                <td>{dt(r.drawnAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {circle.rounds.length === 0 && <p className="empty-state">İlk kura, kontenjan dolunca çekilir.</p>}
      </div>
    </Shell>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  const { msg, toast } = useToast();
  const start = useMemo(() => (user ? homeFor(user.role) : '/login'), [user]);

  if (loading) return <div className="auth-loading"><PageLoader label="Hesabın açılıyor…" /></div>;

  return (
    <>
      <Routes>
        <Route path="/login" element={user ? <Navigate to={start} /> : <LoginPage />} />
        <Route path="/register" element={user ? <Navigate to={start} /> : <RegisterPage />} />
        <Route path="/" element={<Guard>{user?.role === 'PARTICIPANT' ? <ParticipantHome toast={toast} /> : <Navigate to={start} />}</Guard>} />
        <Route path="/draws" element={<Guard><DrawsPage toast={toast} /></Guard>} />
        <Route path="/draws/:id" element={<Guard><DrawDetailPage toast={toast} /></Guard>} />
        <Route path="/tickets" element={<Guard><TicketsPage toast={toast} /></Guard>} />
        <Route path="/wallet" element={<Guard><WalletPage toast={toast} /></Guard>} />
        <Route path="/plans" element={<Guard><PlansPage toast={toast} /></Guard>} />
        <Route path="/circles" element={<Guard><CirclesPage toast={toast} /></Guard>} />
        <Route path="/circles/:id" element={<Guard><CircleDetailPage toast={toast} /></Guard>} />
        <Route path="/admin/circles" element={<Guard><CirclesPage toast={toast} admin /></Guard>} />
        <Route path="/tenant/circles" element={<Guard><CirclesPage toast={toast} admin /></Guard>} />
        <Route path="/profile" element={<Guard><ProfilePage toast={toast} /></Guard>} />
        <Route path="/results" element={<Guard><ResultsPage toast={toast} /></Guard>} />
        <Route path="/trust" element={<Guard><TrustPage toast={toast} /></Guard>} />
        <Route path="/admin" element={<Guard><AdminHome toast={toast} /></Guard>} />
        <Route path="/admin/draws" element={<Guard><AdminDraws toast={toast} /></Guard>} />
        <Route path="/admin/submissions" element={<Guard><SubmissionsPage toast={toast} /></Guard>} />
        <Route path="/admin/deliveries" element={<Guard><DeliveriesPage toast={toast} /></Guard>} />
        <Route path="/admin/logs" element={<Guard><LogsPage toast={toast} /></Guard>} />
        <Route path="/admin/settings" element={<Guard><SettingsPage toast={toast} /></Guard>} />
        <Route path="/admin/tenants" element={<Guard><TenantsPage toast={toast} /></Guard>} />
        <Route path="/finance" element={<Guard><FinancePage toast={toast} /></Guard>} />
        <Route path="/finance/payments" element={<Guard><PaymentsPage toast={toast} /></Guard>} />
        <Route path="/finance/ledger" element={<Guard><LedgerPage toast={toast} /></Guard>} />
        <Route path="/supplier" element={<Guard><SupplierPage toast={toast} /></Guard>} />
        <Route path="/supplier/products" element={<Guard><SupplierPage toast={toast} /></Guard>} />
        <Route path="/investor" element={<Guard><FinancePage toast={toast} /></Guard>} />
        <Route path="/audit" element={<Guard><TrustPage toast={toast} /></Guard>} />
        <Route path="/tenant" element={<Guard><TenantHome toast={toast} /></Guard>} />
        <Route path="/tenant/draws" element={<Guard><TenantDraws toast={toast} /></Guard>} />
        <Route path="/tenant/people" element={<Guard><PeoplePage toast={toast} /></Guard>} />
        <Route path="/tenant/settings" element={<Guard><SettingsPage toast={toast} /></Guard>} />
        <Route path="*" element={<Navigate to={user ? start : '/login'} />} />
      </Routes>
      {msg && <div className="toast"><Moji name="sparkles" size={18} /> {msg}</div>}
      <p className="credits-note">İkonlar: Lucide (ISC) · OpenMoji (CC BY-SA 4.0)</p>
    </>
  );
}
