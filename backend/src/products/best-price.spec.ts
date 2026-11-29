import { bestPriceSeries, latestDrop } from './best-price';

let nextId = 1;
const offer = (...readings: Array<[day: number, price: number]>) => ({
  prices: readings.map(([day, price]) => ({
    id: nextId++,
    price,
    date: new Date(Date.UTC(2026, 0, day)),
  })),
});
const values = (offers: ReturnType<typeof offer>[]) =>
  bestPriceSeries(offers).map((point) => point.price);

describe('bestPriceSeries', () => {
  it('is the price history of a single offer, oldest first', () => {
    expect(values([offer([3, 90], [1, 100], [2, 110])])).toEqual([
      100, 110, 90,
    ]);
  });

  it('keeps the lowest price among the merchants', () => {
    const first = offer([1, 100], [4, 130]);
    const second = offer([2, 120], [3, 80]);

    expect(values([first, second])).toEqual([100, 100, 80, 80]);
  });

  it('forgets a merchant not seen for a month', () => {
    // Day 40 is 39 days after the cheap reading of day 1
    expect(values([offer([1, 50]), offer([2, 100], [40, 100])])).toEqual([
      50, 50, 100,
    ]);
  });

  it('merges readings of the same instant', () => {
    expect(values([offer([1, 100]), offer([1, 90])])).toEqual([90]);
  });

  it('is empty without prices', () => {
    expect(bestPriceSeries([offer()])).toEqual([]);
  });
});

describe('bestPriceSeries with truncated histories', () => {
  it('invents no drop where a frequently read offer starts', () => {
    // Both prices are constant; only the newest three of each were loaded
    const often = offer([8, 80], [9, 80], [10, 80]);
    const rarely = offer([1, 100], [4, 100], [7, 100]);

    expect(latestDrop(bestPriceSeries([often, rarely], 3))).toBeNull();
    expect(bestPriceSeries([often, rarely], 3)).toHaveLength(3);
  });
});

describe('latestDrop', () => {
  const drop = (...offers: ReturnType<typeof offer>[]) =>
    latestDrop(bestPriceSeries(offers));

  it('finds a drop, even after unchanged readings', () => {
    expect(drop(offer([1, 100], [2, 90], [3, 90]))).toEqual({
      price: 90,
      date: new Date(Date.UTC(2026, 0, 2)),
    });
  });

  it('ignores a drop followed by a rise', () => {
    expect(drop(offer([1, 100], [2, 90], [3, 95]))).toBeNull();
  });

  it('ignores a higher price from another merchant', () => {
    expect(drop(offer([1, 100], [2, 90]), offer([3, 120]))?.price).toBe(90);
  });

  it('needs two different prices', () => {
    expect(drop(offer([1, 100]))).toBeNull();
    expect(drop(offer([1, 100], [2, 100]))).toBeNull();
  });
});
