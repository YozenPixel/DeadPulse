import { Link } from 'react-router-dom';

interface InternalLink {
  label: string;
  to: string;
}

interface ExternalLink {
  label: string;
  href: string;
}

type FooterLink = InternalLink | ExternalLink;

const footerLinks: FooterLink[] = [
  { label: 'Home', to: '/' },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Contact', href: 'mailto:hello@dealpulse.app' },
];

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-surface-default py-10 dark:border-zinc-800">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-6 text-center lg:px-8">
        <div>
          <p className="font-semibold text-zinc-700 dark:text-zinc-300">DealPulse</p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Premium AI Price Monitoring &amp; Analytics
          </p>
        </div>

        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {footerLinks.map((link) => (
              <li key={link.label}>
                {'to' in link ? (
                  <Link
                    to={link.to}
                    className="text-sm text-zinc-500 transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:text-zinc-400 dark:hover:text-white rounded-sm"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <a
                    href={link.href}
                    className="text-sm text-zinc-500 transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:text-zinc-400 dark:hover:text-white rounded-sm"
                  >
                    {link.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <p className="max-w-xl text-xs text-zinc-400 dark:text-zinc-500">
          Metrics shown on this page are illustrative based on aggregated market data.
          Prediction accuracy varies by category and retailer.
        </p>

        <p className="text-xs text-zinc-400 dark:text-zinc-500">
          &copy; {new Date().getFullYear()} DealPulse. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
