import { Prisma } from '@prisma/client';
import type { PriceHistory } from '@prisma/client';

/** An offer not seen for this long no longer counts in the best price. */
export const OFFER_PRICE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface OfferPrices {
  prices: Array<{ id: number; price: unknown; date: Date }>;
}

export interface PricePointAt {
  price: number;
  date: Date;
}

/**
 * Adds the newest prices of each offer: what every price computation reads.
 * Prisma applies a nested `take` after loading every row, so the limit is
 * written in SQL: each offer reads at most `take` entries of its index.
 */
export async function withRecentPrices<T extends { id: number }>(
  db: Prisma.TransactionClient,
  offers: T[],
  take: number,
): Promise<Array<T & { prices: PriceHistory[] }>> {
  if (offers.length === 0) return [];

  const rows = await db.$queryRaw<PriceHistory[]>`
    SELECT price.*
    FROM unnest(ARRAY[${Prisma.join(offers.map(({ id }) => id))}]::int[]) AS offer(id)
    CROSS JOIN LATERAL (
      SELECT "id", "price", "date", "offerId"
      FROM "PriceHistory"
      WHERE "offerId" = offer.id
      ORDER BY "date" DESC, "id" DESC
      LIMIT ${take}
    ) AS price`;

  const byOffer = new Map<number, PriceHistory[]>(
    offers.map(({ id }) => [id, []]),
  );
  for (const row of rows) byOffer.get(row.offerId)?.push(row);
  return offers.map((offer) => ({
    ...offer,
    prices: byOffer.get(offer.id) ?? [],
  }));
}

/** `withRecentPrices` for the offers of several products, in one query. */
export async function productsWithRecentPrices<
  P extends { offers: Array<{ id: number }> },
>(
  db: Prisma.TransactionClient,
  products: P[],
  take: number,
): Promise<
  Array<
    Omit<P, 'offers'> & {
      offers: Array<P['offers'][number] & { prices: PriceHistory[] }>;
    }
  >
> {
  const offers = await withRecentPrices(
    db,
    products.flatMap((product): P['offers'][number][] => product.offers),
    take,
  );
  const byId = new Map(offers.map((offer) => [offer.id, offer]));
  return products.map((product) => ({
    ...product,
    offers: product.offers.map((offer) => byId.get(offer.id)!),
  }));
}

/**
 * The lowest price on offer over time, oldest first. Each merchant keeps its
 * last price until it reports a new one or goes stale. With a single merchant,
 * this is simply its price history.
 */
export function bestPriceSeries(
  offers: OfferPrices[],
  window = Infinity,
): PricePointAt[] {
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

  // When each offer was loaded with its `window` newest prices, only the last
  // `window` points are exact: before them, a frequently read offer is missing
  // and its arrival would look like a price change
  return series.slice(Math.max(series.length - window, 0));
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
