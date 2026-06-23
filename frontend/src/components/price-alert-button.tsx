import { useState } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PriceAlertModal } from '@/components/price-alert-modal';
import type { AlertProduct } from '@/services/alert-service';

interface PriceAlertButtonProps {
  product: AlertProduct;
  className?: string;
}

export function PriceAlertButton({ product, className }: PriceAlertButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        onClick={() => setOpen(true)}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        Set alert
      </Button>
      <PriceAlertModal
        product={product}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
