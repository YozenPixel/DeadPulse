import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createPriceAlert, type AlertProduct } from '@/services/alert-service';
import { formatPrice } from '@/lib/format';

interface PriceAlertModalProps {
  product: AlertProduct | null;
  open: boolean;
  onClose: () => void;
}

export function PriceAlertModal({ product, open, onClose }: PriceAlertModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.showModal();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus('idle');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMessage('');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTargetPrice(product ? String(product.price) : '');
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, product]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };

    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;

    setStatus('loading');
    try {
      const result = await createPriceAlert({
        email,
        productId: product.id,
        productName: product.name,
        targetPrice: targetPrice ? Number(targetPrice) : undefined,
      });
      setStatus('success');
      setMessage(result.message);
    } catch {
      setStatus('error');
      setMessage('Unable to save your alert. Please try again.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="alert-modal-title"
      className="fixed inset-0 z-[100] m-auto w-[min(100%-2rem,28rem)] rounded-xl border border-zinc-200 bg-white p-0 shadow-xl backdrop:bg-black/50 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="alert-modal-title" className="text-lg font-semibold text-zinc-900 dark:text-white">
              Set price alert
            </h2>
            {product && (
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {product.name} · current {formatPrice(product.price)}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close alert dialog"
            className="shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {status === 'success' ? (
        <div className="px-6 py-8 text-center">
          <Bell className="mx-auto mb-3 h-8 w-8 text-blue-600" aria-hidden="true" />
          <p className="text-sm font-medium text-zinc-900 dark:text-white">Alert saved</p>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{message}</p>
          <Button className="mt-6" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="px-6 py-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="alert-email" className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Email address
              </label>
              <Input
                id="alert-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="alert-target-price" className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Target price (optional)
              </label>
              <Input
                id="alert-target-price"
                type="number"
                min="0"
                step="1"
                placeholder="Enter your target price"
                value={targetPrice}
                onChange={(event) => setTargetPrice(event.target.value)}
              />
            </div>
          </div>

          {status === 'error' && (
            <p className="mt-4 text-sm text-red-600 dark:text-red-400" role="alert">
              {message}
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={status === 'loading'}>
              {status === 'loading' ? 'Saving\u2026' : 'Create alert'}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
