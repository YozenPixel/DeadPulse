import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from '@/components/ui/button';
import { sendAlertAction } from '@/services/alert-service';

const copy = {
  confirm: {
    title: 'Confirm your price alert',
    button: 'Confirm alert',
  },
  unsubscribe: {
    title: 'Stop all price alerts',
    button: 'Unsubscribe',
  },
};

/**
 * Target of the e-mailed links. Nothing happens until the button is pressed,
 * so mail scanners that open links cannot confirm or cancel anything.
 */
export default function AlertAction({
  action,
}: {
  action: 'confirm' | 'unsubscribe';
}) {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [message, setMessage] = useState('');
  const { title, button } = copy[action];

  const handleClick = async () => {
    if (!token) return;
    setStatus('loading');
    try {
      const result = await sendAlertAction(action, token);
      setMessage(result.message);
      setStatus('done');
    } catch {
      setMessage('This link is invalid or has expired.');
      setStatus('idle');
    }
  };

  return (
    <>
      <Helmet>
        <title>{`${title} | DealPulse`}</title>
      </Helmet>
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
          {title}
        </h1>
        {status !== 'done' && (
          <Button
            className="mt-6"
            onClick={handleClick}
            disabled={!token || status === 'loading'}
          >
            {button}
          </Button>
        )}
        <p className="mt-4 text-zinc-600 dark:text-zinc-400" role="status">
          {token ? message : 'This link is incomplete.'}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/">Back to Home</Link>
        </Button>
      </div>
    </>
  );
}
