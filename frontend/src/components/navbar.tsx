import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Sparkles, Sun, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useUIStore } from '@/stores/ui-store';

const navLinks = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Features', to: '/' },
];

export function Navbar() {
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const toggleMobileMenu = useUIStore((s) => s.toggleMobileMenu);

  const [isScrolled, setIsScrolled] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuId = useId();

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const firstLink = mobileMenuRef.current?.querySelector('a');
    firstLink?.focus();
  }, [mobileMenuOpen]);

  const handleLinkClick = () => setMobileMenuOpen(false);

  const getLinkClassName = (isMobile: boolean = false) => ({ isActive }: { isActive: boolean }) =>
    cn(
      `${isMobile ? 'block' : ''} rounded-lg px-4 py-${isMobile ? '2.5' : '2'} text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2`,
      isActive
        ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white'
        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white',
    );

  const linkClassName = getLinkClassName(false);
  const mobileLinkClassName = getLinkClassName(true);

  return (
    <nav
      aria-label="Primary"
      className={cn(
        'sticky top-0 z-50 w-full border-b transition-all duration-200',
        isScrolled
          ? 'border-zinc-200 bg-surface-default/80 backdrop-blur-md dark:border-zinc-800'
          : 'border-transparent bg-surface-default',
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-sm text-lg font-bold text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:text-white"
        >
          <Sparkles className="h-5 w-5 text-blue-600" aria-hidden="true" />
          DealPulse
        </Link>

        <div className="hidden items-center gap-1 sm:flex">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={linkClassName}
            >
              {link.label}
            </NavLink>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>
        </div>

        <div className="flex items-center gap-1 sm:hidden">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="sm"
            onClick={toggleMobileMenu}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuId}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      <div
        id={mobileMenuId}
        ref={mobileMenuRef}
        className={cn(
          'overflow-hidden transition-all duration-300 ease-in-out sm:hidden',
          mobileMenuOpen ? 'max-h-64' : 'max-h-0',
        )}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="space-y-1 border-t border-zinc-200 px-6 pb-4 pt-2 dark:border-zinc-800">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onClick={handleLinkClick}
              tabIndex={mobileMenuOpen ? 0 : -1}
              className={mobileLinkClassName}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
}
