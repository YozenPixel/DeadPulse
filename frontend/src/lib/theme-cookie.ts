const THEME_COOKIE_NAME = 'dealpulse-theme';
const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export type Theme = 'light' | 'dark';

export function setThemeCookie(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? ';Secure' : '';
  document.cookie = `${THEME_COOKIE_NAME}=${theme};path=/;max-age=${THEME_COOKIE_MAX_AGE};SameSite=Lax${secure}`;
}

export function getThemeCookie(): Theme | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^| )${THEME_COOKIE_NAME}=([^;]+)`));
  const value = match?.[2] as Theme | undefined;
  if (value === 'light' || value === 'dark') return value;
  return null;
}
