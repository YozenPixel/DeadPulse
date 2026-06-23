import { useState } from 'react';
import { Bell, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createPriceAlert } from '@/services/alert-service';

export function HeroAlertSignup() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('loading');

    try {
      const result = await createPriceAlert({
        email,
        productId: 'general',
        productName: 'DealPulse watchlist',
      });
      setStatus('success');
      setMessage(result.message);
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('Unable to save your alert. Please try again.');
    }
  };

  return (
    <div className="mt-8 rounded-2xl border border-blue-200/70 bg-white/70 p-4 shadow-sm backdrop-blur-sm dark:border-blue-900/60 dark:bg-zinc-950/50 sm:p-5">
      <div className="mb-3 flex items-center justify-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        Get price drop alerts by email
      </div>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <label htmlFor="hero-alert-email" className="sr-only">
          Email for price alerts
        </label>
        <Input
          id="hero-alert-email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="sm:flex-1"
          aria-describedby={message ? 'hero-alert-feedback' : undefined}
        />
        <Button type="submit" size="lg" disabled={status === 'loading'} className="sm:shrink-0">
          <Bell className="h-4 w-4" aria-hidden="true" />
          {status === 'loading' ? 'Saving\u2026' : 'Get alerts'}
        </Button>
      </form>
      {message && (
        <p
          id="hero-alert-feedback"
          className={`mt-3 text-sm ${status === 'error' ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-400'}`}
          role="status"
        >
          {message}
        </p>
      )}
    </div>
  );
}
