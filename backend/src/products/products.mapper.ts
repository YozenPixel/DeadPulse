import type { Product as ProductContract } from '@dealpulse/contracts';
import type { Offer, PriceHistory, Product } from '@prisma/client';
import { bestPriceSeries } from './best-price';

export type ProductWithPrices = Product & {
  offers: Array<Offer & { prices: PriceHistory[] }>;
};

/** The product as the web application sees it: its best price over time. */
export function mapProductToDto(
  product: ProductWithPrices,
  maxPoints = Infinity,
): ProductContract {
  const series = bestPriceSeries(product.offers);
  const sorted = series.slice(Math.max(series.length - maxPoints, 0));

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
    category: product.category,
    price,
    trend,
    priceHistory,
  };
}
