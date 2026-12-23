const TOKEN_KEY = 'sansabak-token';
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(message || 'İşlem tamamlanamadı.');
  }
  return data as T;
}

export function tl(n: number) {
  return `${Number(n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL`;
}

export function dt(value: string | Date) {
  return new Date(value).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

export const STATUS: Record<string, string> = {
  ACTIVE: 'Devam ediyor',
  UPCOMING: 'Planlandı',
  DONE: 'Tamamlandı',
  CANCELLED: 'İptal',
  PENDING: 'Bekliyor',
  REVIEW: 'İncelemede',
  APPROVED: 'Onaylandı',
  REJECTED: 'Reddedildi',
  PREPARED: 'İkinci onay bekliyor',
  PAID: 'Ödendi',
  OPEN: 'Katılıma açık',
  PAST_DUE: 'Ödeme bekliyor',
  WON: 'Kazandı',
};
