import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, dt, STATUS, tl } from './api';
import { useAuth, type SessionUser } from './auth';
import { Icon, Moji, SparkleField, xpTrack, type IconName } from './icons';
import { applyTheme, readTheme, toggleTheme, type Theme } from './theme';

const ART: Record<string, string> = {
  headphones: 'linear-gradient(160deg,#ffe7a3,#ffb703)',
  phone: 'linear-gradient(160deg,#ffd6f2,#c084fc)',
  vacuum: 'linear-gradient(160deg,#c8ffe8,#5dffc8)',
  car: 'linear-gradient(160deg,#cfe4ff,#60a5fa)',
  coffee: 'linear-gradient(160deg,#ffd7b0,#fb923c)',
  tv: 'linear-gradient(160deg,#ddd6fe,#818cf8)',
  keyboard: 'linear-gradient(160deg,#fde68a,#f59e0b)',
  laptop: 'linear-gradient(160deg,#bae6fd,#38bdf8)',
  watch: 'linear-gradient(160deg,#fecdd3,#fb7185)',
  bike: 'linear-gradient(160deg,#d9f99d,#84cc16)',
  tablet: 'linear-gradient(160deg,#e0e7ff,#818cf8)',
  speaker: 'linear-gradient(160deg,#fde68a,#fbbf24)',
};

const NAV_ICON: Record<string, IconName> = {
  '/': 'house',
  '/draws': 'compass',
  '/tickets': 'ticket',
  '/wallet': 'wallet',
  '/profile': 'user-round',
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
      ['/tickets', 'Biletler'],
      ['/wallet', 'Cüzdan'],
      ['/profile', 'Profil'],
    ];
  }
  if (user.role === 'PLATFORM_ADMIN') {
    return [
      ['/admin', 'Özet'],
      ['/admin/draws', 'Çekilişler'],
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
  if (loading) return <p className="auth-loading">Yükleniyor…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Shell({ children, wallet }: { children: ReactNode; wallet?: { balance: number; creditCount: number; bonus?: number } | null }) {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [progress, setProgress] = useState<any>(null);
  useEffect(() => {
    if (user?.role === 'PARTICIPANT') api('/me/progress').then(setProgress).catch(() => undefined);
  }, [user?.role]);
  if (!user) return null;
  const items = navFor(user);
  const mobile = items;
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
            {wallet && (
              <>
                <span className="chip cash"><Moji name="coin" size={18} /><span><small>Bakiye</small>{tl(wallet.balance)}</span></span>
                <span className="chip credit"><Moji name="ticket" size={18} /><span><small>Hak</small>{wallet.creditCount}</span></span>
                {wallet.bonus ? <span className="chip xp"><Moji name="gift" size={18} /><span><small>Bonus</small>{tl(wallet.bonus)}</span></span> : null}
              </>
            )}
            {progress && (
              <>
                <span className="chip xp"><Moji name="star" size={18} /><span><small>XP</small>{progress.xp}</span></span>
                <span className="chip streak"><Moji name="fire" size={18} /><span><small>Seri</small>{progress.streakDays} gün</span></span>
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
            <button key={to} className={`navbtn ${loc.pathname === to ? 'sel' : ''}`} onClick={() => nav(to)}>
              <Icon name={NAV_ICON[to] || 'sparkle'} />
              {label}
            </button>
          ))}
        </aside>
        <main className="main">{children}</main>
      </div>
      <nav className="bottom">
        {mobile.map(([to, label]) => (
          <button key={to} className={loc.pathname === to ? 'sel' : ''} onClick={() => nav(to)}>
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
  const [email, setEmail] = useState('deniz@sansabak.demo');
  const [password, setPassword] = useState('Demo123!');
  const [tenantSlug, setTenantSlug] = useState('sansabak');
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api<DemoAccount[]>('/auth/demo-accounts').then(setAccounts).catch(() => undefined);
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
        <p>Katıl, sonucu izle, hakkını sakla. Yıldızlar, seriler ve bonus haklar burada parlar.</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-theme"><ThemeToggle /></div>
        <h1>Giriş</h1>
        <p className="muted" style={{ margin: '0 0 16px' }}>Demo için hesap türünü seç. Tek dokunuşla o role girersin.</p>
        <div className="demo-roles">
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
        </div>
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
  const [form, setForm] = useState({ name: '', email: '', password: '', tenantSlug: 'sansabak' });
  const [error, setError] = useState('');
  return (
    <div className="auth">
      <SparkleField />
      <aside className="auth-aside">
        <div className="hero-spark"><Moji name="gift" size={40} /><Moji name="star" size={26} /></div>
        <Logo name="Şansa Bak" />
        <p>Yeni hesap sanal bakiyeyle açılır. İlk girişte seri ve XP sayacı yanar.</p>
      </aside>
      <form className="auth-form" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await register(form);
          nav('/');
        } catch (err: any) {
          setError(err.message);
        }
      }}>
        <div className="auth-theme"><ThemeToggle /></div>
        <h1>Kayıt</h1>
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
        <button className="btn primary" style={{ marginTop: 14 }}>Hesap oluştur</button>
      </form>
    </div>
  );
}

function DrawCard({ draw }: { draw: any }) {
  return (
    <article className="card">
      <div className="art" style={{ background: ART[draw.kind] || ART.speaker }}>
        {draw.name.slice(0, 18)}
        <Moji name={draw.status === 'DONE' ? 'trophy' : 'ticket'} size={26} />
      </div>
      <div className="pad">
        <div className="between"><Pill status={draw.status} /><span className="muted">{draw.durationLabel}</span></div>
        <h3>{draw.name}</h3>
        <div className="price">{tl(draw.marketValue)}</div>
        <div className="muted">{draw.supplierName} · {tl(draw.ticketPrice)} / bilet</div>
        <div className="bar"><i style={{ width: `${draw.soldPct}%` }} /></div>
        <div className="between muted"><span>{draw.soldCount} / {draw.ticketCount} bilet</span><span>kalan {draw.remaining}</span></div>
        <Link className="btn dark" to={`/draws/${draw.id}`}><Icon name="sparkles" size={16} />İncele</Link>
      </div>
    </article>
  );
}

function ParticipantHome({ toast }: { toast: (t: string) => void }) {
  const { user } = useAuth();
  const [draws, setDraws] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  useEffect(() => {
    Promise.all([api('/draws'), api('/wallet'), api('/me/progress')])
      .then(([d, w, p]) => { setDraws(d); setWallet(w); setProgress(p); })
      .catch((e) => toast(e.message));
  }, []);
  const active = draws.filter((d) => d.status === 'ACTIVE');
  return (
    <Shell wallet={wallet}>
      <section className="hero">
        <div className="hero-spark"><Moji name="sparkles" size={46} /><Moji name="star" size={28} /><Moji name="gift" size={32} /></div>
        <div className="muted">{user?.tenant.tagline}</div>
        <h1>Bugün şansına <span>bak.</span></h1>
        <p>Kurallar açık: bilet dolmadan sonuç yok. Kazanamazsan nakit iade yok; şansına başka çekilişte kullanabileceğin bilet hakkı çıkabilir.</p>
        <div className="row">
          <Link className="btn primary" to="/draws"><Icon name="sparkles" />Çekilişleri gör</Link>
          <Link className="btn dark" to="/wallet"><Moji name="gift" size={18} />Cüzdan ve haklar</Link>
        </div>
        {progress && (
          <div className="xpbar">
            <div className="bar"><i style={{ width: `${xpTrack(progress.xp).pct}%` }} /></div>
            <small>{progress.title} · {progress.xp} XP · sonraki unvana {xpTrack(progress.xp).remain} XP</small>
          </div>
        )}
      </section>
      {progress && (
        <div className="metrics">
          <div className="metric bonus"><span><Moji name="trophy" size={18} />Unvan</span><strong>{progress.title}</strong></div>
          <div className="metric"><span><Moji name="fire" size={18} />Seri</span><strong>{progress.streakDays} gün</strong></div>
          <div className="metric credit"><span><Moji name="ticket" size={18} />Bilet hakkı</span><strong>{wallet?.creditCount ?? 0}</strong></div>
          <div className="metric bonus"><span><Moji name="star" size={18} />XP</span><strong>{progress.xp}</strong></div>
        </div>
      )}
      <div className="between"><h2>Devam edenler</h2><Link to="/draws">Tümü</Link></div>
      <div className="cards" style={{ marginTop: 12 }}>{active.map((d) => <DrawCard key={d.id} draw={d} />)}</div>
    </Shell>
  );
}

function DrawsPage({ toast }: { toast: (t: string) => void }) {
  const [draws, setDraws] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [filter, setFilter] = useState('ALL');
  useEffect(() => {
    Promise.all([api('/draws'), api('/wallet').catch(() => null)]).then(([d, w]) => { setDraws(d); setWallet(w); }).catch((e) => toast(e.message));
  }, []);
  const shown = draws.filter((d) => filter === 'ALL' || d.status === filter);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>Çekiliş kataloğu</h2><p>Doluluk, fiyat ve kalan bilet gerçek kayıttır.</p></div>
      <div className="row" style={{ marginBottom: 12 }}>
        {['ALL', 'ACTIVE', 'UPCOMING', 'DONE', 'CANCELLED'].map((f) => (
          <button key={f} className={`btn small ${filter === f ? 'dark' : ''}`} onClick={() => setFilter(f)}>{f === 'ALL' ? 'Tümü' : STATUS[f]}</button>
        ))}
      </div>
      <div className="cards">{shown.map((d) => <DrawCard key={d.id} draw={d} />)}</div>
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

  const load = async () => {
    const [d, w] = await Promise.all([api(`/draws/${id}`), user?.role === 'PARTICIPANT' ? api('/wallet') : Promise.resolve(null)]);
    setDraw(d);
    setWallet(w);
    if (d.status === 'DONE') api(`/draws/${id}/watch`, { method: 'POST' }).catch(() => undefined);
  };

  useEffect(() => { load().catch((e) => toast(e.message)); }, [id]);
  useEffect(() => {
    if (!id || user?.role !== 'PARTICIPANT') return;
    api(`/draws/${id}/quote?quantity=${qty}`).then(setQuote).catch(() => setQuote(null));
  }, [id, qty, draw?.soldCount]);

  if (!draw) return <Shell wallet={wallet}><p>Yükleniyor…</p></Shell>;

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
          <div className="bar" style={{ margin: '10px 0' }}><i style={{ width: `${draw.soldPct}%` }} /></div>
          <div className="callout">Bütün biletler satılmadan sonuç yok. Süre biter ve uzatma da dolmazsa katılım %100 iade edilir. Kazanamazsan nakit iade yoktur.</div>
          {draw.eligibleCredits > 0 && <div className="callout credit">Bu çekilişte kullanabileceğin {draw.eligibleCredits} bilet hakkın var. Önce haklar harcanır.</div>}
          {user?.role === 'PARTICIPANT' && draw.status === 'ACTIVE' && (
            <>
              <label>Bilet adedi<input type="number" min={1} max={draw.remaining} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></label>
              {quote && (
                <div className="callout">
                  Hak: {quote.creditUse} · Nakit: {tl(quote.cashTotal)} · Olasılık {quote.odds}
                  <div>{quote.loseNote}</div>
                </div>
              )}
              <button className="btn primary" disabled={!quote?.canAfford} onClick={async () => {
                try {
                  const res = await api<any>(`/draws/${id}/buy`, { method: 'POST', body: JSON.stringify({ quantity: qty }) });
                  toast('Biletlerin kaydedildi.');
                  setDraw(res.draw);
                  if (res.finished) setScene(res.draw);
                  const w = await api('/wallet');
                  setWallet(w);
                } catch (e: any) { toast(e.message); }
              }}><Icon name="ticket" />Katıl</button>
            </>
          )}
          {draw.myTicketCount > 0 && <p style={{ marginTop: 10 }}>Biletlerin: {draw.myTicketNumbers.map((n: number) => `#${n}`).join(', ')}</p>}
          {draw.status === 'DONE' && (
            <div className="callout credit" style={{ marginTop: 12 }}>
              Kazanan bilet #{draw.winnerTicketNo} · {draw.winnerPublic}
              {draw.won ? ' · Bu çekilişi sen kazandın.' : ' · Bu turda kazanamadın.'}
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
            <p>{scene.won ? 'Tebrikler, kazanan bilet sende.' : 'Bu tur kapandı. Sonuç şeffaflık kaydına işlendi.'}</p>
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
  useEffect(() => {
    Promise.all([api('/me/tickets'), api('/wallet')]).then(([t, w]) => { setRows(t); setWallet(w); }).catch((e) => toast(e.message));
  }, []);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>Biletlerim</h2><p>Katıldığın çekilişler ve sonuçları.</p></div>
      <div className="panel tablewrap">
        <table>
          <thead><tr><th>Ürün</th><th>Biletler</th><th>Durum</th><th>Sonuç</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.drawId}>
                <td><Link to={`/draws/${r.drawId}`}>{r.name}</Link></td>
                <td>{r.numbers.map((n: number) => `#${n}`).join(', ')}</td>
                <td><Pill status={r.status} /></td>
                <td>{r.won ? 'Kazandın' : r.grant ? `${r.grant} hak` : r.status === 'DONE' ? 'Kazanamadın' : 'Bekliyor'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function WalletPage({ toast }: { toast: (t: string) => void }) {
  const [wallet, setWallet] = useState<any>(null);
  const [amount, setAmount] = useState(250);
  const [mode, setMode] = useState<'topup' | 'withdraw' | null>(null);
  const load = () => api('/wallet').then(setWallet).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  if (!wallet) return <Shell><p>Yükleniyor…</p></Shell>;
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>Cüzdanım</h2><p>Ana bakiye çekilebilir sanal tutardır. Bilet hakkı nakde çevrilmez.</p></div>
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
      </div>
      <div className="panel">
        <h3><Moji name="gift" size={22} /> Hakların</h3>
        {wallet.credits.length === 0 && <p className="muted">Şu an kullanılabilir hakkın yok.</p>}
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
  useEffect(() => {
    Promise.all([api('/me/progress'), api('/me/notifications'), api('/wallet')])
      .then(([p, n, w]) => { setProgress(p); setNotes(n); setWallet(w); })
      .catch((e) => toast(e.message));
  }, []);
  return (
    <Shell wallet={wallet}>
      <div className="pagehead"><h2>{user?.name}</h2><p>{user?.publicCode} · Seviye olasılığı değiştirmez.</p></div>
      {progress && (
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
        {notes.map((n) => <p key={n.id}><strong>{n.title}</strong> · {n.body}</p>)}
      </div>
      <div className="row">
        <Link className="btn" to="/results">Sonuçlar</Link>
        <Link className="btn" to="/trust">Şeffaflık</Link>
      </div>
    </Shell>
  );
}

function ResultsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/results').then(setRows).catch((e) => toast(e.message)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Sonuçlar</h2></div>
      <div className="panel tablewrap">
        <table>
          <thead><tr><th>No</th><th>Ürün</th><th>Durum</th><th>Kazanan</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}><td>#{r.publicNo}</td><td>{r.name}</td><td><Pill status={r.status} /></td><td>{r.winnerPublic || '—'} {r.winnerTicketNo ? `#${r.winnerTicketNo}` : ''}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function TrustPage({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api('/trust').then(setData).catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell><p>Yükleniyor…</p></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Şeffaflık merkezi</h2><p>Kişisel veri gösterilmez. Bağımsız doğrulama henüz entegre değildir.</p></div>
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

function AdminHome({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api('/admin/dashboard').then(setData).catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell><p>Yükleniyor…</p></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Operasyon</h2></div>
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
  const load = () => api('/admin/dashboard').then((d) => setRows(d.draws)).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Çekiliş yönetimi</h2><p>Demo doldur, kalan biletleri havuz kaydıyla tamamlar ve sonucu üretir.</p></div>
      <DrawTable rows={rows} fill={async (id) => { await api(`/admin/draws/${id}/fill`, { method: 'POST' }); toast('Çekiliş tamamlandı.'); load(); }} />
    </Shell>
  );
}

function SubmissionsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api('/admin/submissions').then(setRows).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Ürün teklifleri</h2></div>
      <div className="panel tablewrap">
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
      </div>
    </Shell>
  );
}

function DeliveriesPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api('/admin/deliveries').then(setRows).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Teslimatlar</h2></div>
      <div className="panel tablewrap">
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
      </div>
    </Shell>
  );
}

function LogsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/admin/logs').then(setRows).catch((e) => toast(e.message)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>İşlem kayıtları</h2></div>
      <div className="panel">
        {rows.map((r) => <p key={r.id}><span className="muted">{dt(r.createdAt)}</span> · <strong>{r.actor}</strong> · {r.action}</p>)}
      </div>
    </Shell>
  );
}

function SettingsPage({ toast }: { toast: (t: string) => void }) {
  const [form, setForm] = useState<any>(null);
  useEffect(() => { api('/admin/tenant').then(setForm).catch((e) => toast(e.message)); }, []);
  if (!form) return <Shell><p>Yükleniyor…</p></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>Marka ve teselli kuralı</h2></div>
      <div className="panel fields">
        <label>Görünen ad<input value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} /></label>
        <label>Slogan<input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></label>
        <label>Ana renk<input value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} /></label>
        <label>Vurgu<input value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} /></label>
        <label>Teselli oranı<input type="number" step="0.01" value={Number(form.consolationRate)} onChange={(e) => setForm({ ...form, consolationRate: e.target.value })} /></label>
        <label>Hak adedi<input type="number" value={form.consolationTickets} onChange={(e) => setForm({ ...form, consolationTickets: e.target.value })} /></label>
      </div>
      <button className="btn primary" onClick={async () => { await api('/admin/tenant', { method: 'PATCH', body: JSON.stringify(form) }); toast('Kaydedildi.'); }}>Kaydet</button>
    </Shell>
  );
}

function TenantsPage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/admin/tenants').then(setRows).catch((e) => toast(e.message)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Kiracılar</h2><p>ABC OTO kendi alanında bağımsız çalışır.</p></div>
      <div className="cards">
        {rows.map((t) => (
          <div className="card pad" key={t.id}>
            <h3>{t.brandName}</h3>
            <p className="muted">{t.slug}</p>
            <p>{t.tagline}</p>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function FinancePage({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { api('/finance/summary').then(setData).catch((e) => toast(e.message)); }, []);
  if (!data) return <Shell><p>Yükleniyor…</p></Shell>;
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
  if (!data) return <Shell><p>Yükleniyor…</p></Shell>;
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
  useEffect(() => { api('/finance/ledger').then(setRows).catch((e) => toast(e.message)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Hesap hareketleri</h2></div>
      <div className="panel tablewrap">
        <table>
          <thead><tr><th>Tarih</th><th>İşlem</th><th>Tutar</th><th>Hak</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.id}><td>{dt(r.createdAt)}</td><td>{r.label}</td><td>{tl(Number(r.amount))}</td><td>{r.credits}</td></tr>)}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function SupplierPage({ toast }: { toast: (t: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ name: '', marketValue: 5000, cost: 4000, stock: 5, category: 'Elektronik', kind: 'speaker' });
  const load = () => api('/supplier/home').then(setData).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  if (!data) return <Shell><p>Yükleniyor…</p></Shell>;
  return (
    <Shell>
      <div className="pagehead"><h2>{data.supplier?.name}</h2><p>Yalnızca kendi teklif ve çekilişlerin görünür.</p></div>
      <div className="panel fields">
        <label>Ürün<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Piyasa değeri<input type="number" value={form.marketValue} onChange={(e) => setForm({ ...form, marketValue: Number(e.target.value) })} /></label>
        <label>Talep<input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} /></label>
        <label>Stok<input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></label>
      </div>
      <button className="btn primary" onClick={async () => { await api('/supplier/submissions', { method: 'POST', body: JSON.stringify(form) }); toast('Teklif gönderildi.'); load(); }}>Teklif gönder</button>
      <DrawTable rows={data.draws} />
    </Shell>
  );
}

function TenantHome({ toast }: { toast: (t: string) => void }) {
  return <AdminHome toast={toast} />;
}

function TenantDraws({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', marketValue: 10000, ticketPrice: 20, ticketCount: 16, durationType: 'WEEKLY', category: 'Otomobil', kind: 'car' });
  const load = () => api('/draws').then(setRows).catch((e) => toast(e.message));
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
      <button className="btn primary" onClick={async () => { await api('/admin/draws', { method: 'POST', body: JSON.stringify(form) }); toast('Çekiliş açıldı.'); load(); }}>Çekiliş aç</button>
      <DrawTable rows={rows} fill={async (id) => { await api(`/admin/draws/${id}/fill`, { method: 'POST' }); load(); }} />
    </Shell>
  );
}

function PeoplePage({ toast }: { toast: (t: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/admin/people').then(setRows).catch((e) => toast(e.message)); }, []);
  return (
    <Shell>
      <div className="pagehead"><h2>Katılımcılar</h2></div>
      <div className="panel tablewrap">
        <table>
          <thead><tr><th>Kod</th><th>Ad</th><th>Rol</th><th>Bakiye</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.email}><td>{r.publicCode}</td><td>{r.name}</td><td>{r.role}</td><td>{tl(r.balance || 0)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  const { msg, toast } = useToast();
  const start = useMemo(() => (user ? homeFor(user.role) : '/login'), [user]);

  if (loading) return <p className="auth-loading">Yükleniyor…</p>;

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
