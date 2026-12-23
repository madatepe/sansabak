export type BrandTenant = {
  primaryColor?: string | null;
  accentColor?: string | null;
  isPlatform?: boolean;
};

const PLATFORM_BRAND = '#C45A14';
const PLATFORM_ACCENT = '#8F6A22';
const LEGACY = new Set(['#E96C26', '#F6A532', '#C4491D', '#FF8A3D', '#E56B22']);

let activeTenant: BrandTenant | null = null;

function normalizeHex(value?: string | null) {
  if (!value) return null;
  const raw = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const [, r, g, b] = raw;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

function rgb(hex: string) {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const { r, g, b } = rgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mix(hex: string, other: string, amount: number) {
  const a = rgb(hex);
  const b = rgb(other);
  const t = Math.min(1, Math.max(0, amount));
  const to = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${to(a.r + (b.r - a.r) * t)}${to(a.g + (b.g - a.g) * t)}${to(a.b + (b.b - a.b) * t)}`.toUpperCase();
}

function contrastInk(hex: string) {
  return luminance(hex) > 0.42 ? '#1C1814' : '#FFFcf7';
}

function inkOnCanvas(hex: string, dark: boolean) {
  if (!dark) return luminance(hex) > 0.45 ? mix(hex, '#1C1814', 0.35) : hex;
  let next = hex;
  for (let i = 0; i < 6 && luminance(next) < 0.45; i += 1) next = mix(next, '#F6F1E8', 0.28);
  return next;
}

function usable(hex: string | null, fallback: string) {
  if (!hex || LEGACY.has(hex)) return fallback;
  return hex;
}

export function rememberTenant(tenant: BrandTenant | null) {
  activeTenant = tenant;
}

export function applyTenantBrand(tenant: BrandTenant | null = activeTenant) {
  activeTenant = tenant;
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark';
  const custom = !!tenant && tenant.isPlatform === false;
  const brand = custom ? usable(normalizeHex(tenant?.primaryColor), PLATFORM_BRAND) : PLATFORM_BRAND;
  const accent = custom ? usable(normalizeHex(tenant?.accentColor), PLATFORM_ACCENT) : PLATFORM_ACCENT;
  const paper = dark ? '#221E19' : '#FFFCF7';
  const canvas = dark ? '#161410' : '#F4F0E8';

  root.style.setProperty('--brand', brand);
  root.style.setProperty('--brand-ink', inkOnCanvas(brand, dark));
  root.style.setProperty('--orange', brand);
  root.style.setProperty('--on-brand', contrastInk(brand));
  root.style.setProperty('--on-primary', contrastInk(brand));
  root.style.setProperty('--brand-soft', mix(brand, paper, dark ? 0.78 : 0.88));
  root.style.setProperty('--brand-line', mix(brand, paper, dark ? 0.55 : 0.62));
  root.style.setProperty('--gold', accent);
  root.style.setProperty('--gold-soft', mix(accent, paper, dark ? 0.76 : 0.86));
  root.style.setProperty('--soft', mix(accent, paper, dark ? 0.76 : 0.86));
  root.style.setProperty('--hero-a', mix(brand, canvas, dark ? 0.82 : 0.9));
  root.style.setProperty('--hero-b', mix(accent, canvas, dark ? 0.86 : 0.92));
  root.dataset.brand = custom ? 'tenant' : 'platform';
}

export function resetTenantBrand() {
  activeTenant = null;
  const root = document.documentElement;
  [
    '--brand',
    '--brand-ink',
    '--orange',
    '--on-brand',
    '--on-primary',
    '--brand-soft',
    '--brand-line',
    '--gold',
    '--gold-soft',
    '--soft',
    '--hero-a',
    '--hero-b',
  ].forEach((key) => root.style.removeProperty(key));
  delete root.dataset.brand;
  applyTenantBrand(null);
}
