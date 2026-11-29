import type { Prisma } from '@prisma/client';

/** An offer not seen for this long no longer counts in the best price. */
export const OFFER_PRICE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface OfferPrices {
  prices: Array<{ id: number; price: unknown; date: Date }>;
}

export interface PricePointAt {
  price: number;
  date: Date;
}

/** The newest prices of each offer: what every price computation reads. */
export const recentPrices = (take: number) =>
  ({
    include: { prices: { orderBy: [{ date: 'desc' }, { id: 'desc' }], take } },
  }) satisfies Prisma.OfferDefaultArgs;

/**
 * The lowest price on offer over time, oldest first. Each merchant keeps its
 * last price until it reports a new one or goes stale. With a single merchant,
 * this is simply its price history.
 */
export function bestPriceSeries(offers: OfferPrices[]): PricePointAt[] {
  const events = offers
    .flatMap(({ prices }, offer) =>
      prices.map(({ id, price, date }) => ({
        offer,
        id,
        price: Number(price),
        date,
      })),
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.id - b.id);

  const current = new Map<number, PricePointAt>();
  const series: PricePointAt[] = [];

  events.forEach((event, index) => {
    current.set(event.offer, event);
    // Readings of the same instant make a single point
    if (events[index + 1]?.date.getTime() === event.date.getTime()) return;

    const oldest = event.date.getTime() - OFFER_PRICE_TTL_MS;
    const live = [...current.values()].filter(
      (p) => p.date.getTime() >= oldest,
    );
    series.push({
      price: Math.min(...live.map((p) => p.price)),
      date: event.date,
    });
  });

  return series;
}

/**
 * The point where the price last changed, if it went down. Unchanged readings
 * after a drop do not hide it.
 */
export function latestDrop(series: PricePointAt[]): PricePointAt | null {
  for (let i = series.length - 1; i > 0; i--) {
    if (series[i].price !== series[i - 1].price) {
      return series[i].price < series[i - 1].price ? series[i] : null;
    }
  }
  return null;
}
