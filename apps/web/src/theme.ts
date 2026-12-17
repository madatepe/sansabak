export type Theme = 'dark' | 'light';

const KEY = 'sansabak-theme';
const DEFAULT_MARK = 'sansabak-theme-default';

function storedTheme(): Theme | null {
  const value = localStorage.getItem(KEY);
  return value === 'dark' || value === 'light' ? value : null;
}

export function readTheme(): Theme {
  try {
    if (localStorage.getItem(DEFAULT_MARK) !== 'light') {
      localStorage.setItem(DEFAULT_MARK, 'light');
      localStorage.setItem(KEY, 'light');
      return 'light';
    }
    return storedTheme() ?? 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#fff6e4' : '#140f28');
  try {
    localStorage.setItem(DEFAULT_MARK, 'light');
    localStorage.setItem(KEY, theme);
  } catch {
    undefined;
  }
}

export function toggleTheme(): Theme {
  const next = readTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}
