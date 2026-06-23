import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface FeedbackPanelProps {
  variant: 'error' | 'empty';
  title: string;
  description?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export function FeedbackPanel({
  variant,
  title,
  description,
  icon: Icon,
  actionLabel,
  onAction,
  className,
  children,
}: FeedbackPanelProps) {
  const isError = variant === 'error';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl p-8 text-center',
        isError
          ? 'border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30'
          : 'border border-dashed border-zinc-300 dark:border-zinc-700',
        className,
      )}
      role={isError ? 'alert' : 'status'}
    >
      {Icon && (
        <Icon
          className={cn(
            'mb-3 h-8 w-8',
            isError
              ? 'text-red-400 dark:text-red-500'
              : 'text-zinc-300 dark:text-zinc-600',
          )}
          aria-hidden="true"
        />
      )}
      <p
        className={cn(
          'text-sm font-medium',
          isError
            ? 'text-red-700 dark:text-red-400'
            : 'text-zinc-600 dark:text-zinc-400',
        )}
      >
        {title}
      </p>
      {description && (
        <p
          className={cn(
            'mt-1 text-xs',
            isError
              ? 'text-red-500 dark:text-red-500'
              : 'text-zinc-400 dark:text-zinc-500',
          )}
        >
          {description}
        </p>
      )}
      {children}
      {actionLabel && onAction && (
        <Button
          variant={isError ? 'destructive' : 'outline'}
          size="sm"
          onClick={onAction}
          className="mt-4"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
