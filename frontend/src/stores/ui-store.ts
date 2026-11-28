import { create } from 'zustand';
import { getThemeCookie, setThemeCookie, type Theme } from '@/lib/theme-cookie';

interface UIState {
  theme: Theme;
  mobileMenuOpen: boolean;
  toggleTheme: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
}

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'light';
  const fromCookie = getThemeCookie();
  if (fromCookie) return fromCookie;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const useUIStore = create<UIState>((set) => ({
  theme: getInitialTheme(),
  mobileMenuOpen: false,

  // ThemeWatcher applies the class to the document
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'light' ? 'dark' : 'light';
      setThemeCookie(next);
      return { theme: next };
    }),

  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  toggleMobileMenu: () => set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),
}));
