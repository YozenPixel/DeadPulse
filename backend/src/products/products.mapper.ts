import { PriceHistory, Product } from '@prisma/client';

export type ProductWithPrices = Product & { prices: PriceHistory[] };

export interface ProductResponseDto {
  id: string;
  name: string;
  category: string;
  price: number;
  trend: number;
  priceHistory: { date: string; price: number }[];
}

function categoryFromSku(sku: string): string {
  const segment = sku.split('-')[0]?.trim();
  if (!segment) return 'General';
  return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
}

export function mapProductToDto(
  product: ProductWithPrices,
): ProductResponseDto {
  const sorted = [...product.prices].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  const latest = sorted[sorted.length - 1];
  const first = sorted[0];
  const price = latest ? Number(latest.price) : 0;

  let trend = 0;
  if (first && latest && Number(first.price) > 0) {
    trend = Math.round(
      ((Number(latest.price) - Number(first.price)) / Number(first.price)) *
        100,
    );
  }

  const priceHistory = sorted.map((entry) => ({
    date: new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(entry.date)),
    price: Number(entry.price),
  }));

  return {
    id: String(product.id),
    name: product.name,
    category: categoryFromSku(product.sku),
    price,
    trend,
    priceHistory,
  };
}
