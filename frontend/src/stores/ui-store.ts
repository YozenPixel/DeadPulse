import { create } from 'zustand';
import { getThemeCookie, setThemeCookie, type Theme } from '@/lib/theme-cookie';

export type { Theme };

export interface UIState {
  theme: Theme;
  mobileMenuOpen: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
}

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'light';
  const fromCookie = getThemeCookie();
  if (fromCookie) return fromCookie;
  const stored = localStorage.getItem('dealpulse-theme') as Theme | null;
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const useUIStore = create<UIState>((set) => ({
  theme: getInitialTheme(),
  mobileMenuOpen: false,

  setTheme: (theme) => {
    setThemeCookie(theme);
    localStorage.setItem('dealpulse-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    set({ theme });
  },

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'light' ? 'dark' : 'light';
      setThemeCookie(next);
      localStorage.setItem('dealpulse-theme', next);
      document.documentElement.classList.toggle('dark', next === 'dark');
      return { theme: next };
    }),

  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  toggleMobileMenu: () => set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),
}));
