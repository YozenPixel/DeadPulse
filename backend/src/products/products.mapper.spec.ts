import { mapProductToDto, ProductWithPrices } from './products.mapper';
import { Decimal } from '@prisma/client/runtime/client';

const product = (
  name: string,
  category: string,
  ...prices: number[]
): ProductWithPrices => ({
  id: 1,
  name,
  sku: 'sku-1',
  category,
  offers: [
    {
      id: 1,
      productId: 1,
      merchant: 'default',
      url: null,
      priceSelector: null,
      currency: 'EUR',
      prices: prices.map((price, month) => ({
        id: month + 1,
        offerId: 1,
        price: new Decimal(price),
        date: new Date(Date.UTC(2026, month, 1)),
      })),
    },
  ],
});

describe('ProductsMapper', () => {
  it('maps a product and computes a downward trend', () => {
    const dto = mapProductToDto(
      product('MacBook Pro 14"', 'Laptops', 2000, 1800),
    );

    expect(dto.id).toBe('1');
    expect(dto.name).toBe('MacBook Pro 14"');
    expect(dto.category).toBe('Laptops');
    expect(dto.price).toBe(1800);
    // (1800 - 2000) / 2000 = -10%
    expect(dto.trend).toBe(-10);
    expect(dto.priceHistory).toHaveLength(2);
  });

  it('computes upward trend when prices rise', () => {
    const dto = mapProductToDto(product('Sony', 'Headphones', 300, 330));

    expect(dto.price).toBe(330);
    // (330 - 300) / 300 = +10%
    expect(dto.trend).toBe(10);
  });

  it('keeps the newest points only', () => {
    const dto = mapProductToDto(
      product('Sony', 'Headphones', 100, 200, 150),
      2,
    );

    expect(dto.priceHistory.map((point) => point.price)).toEqual([200, 150]);
    expect(dto.trend).toBe(-25);
  });

  it('handles products with no price history gracefully', () => {
    const dto = mapProductToDto(product('Empty Item', 'General'));

    expect(dto.price).toBe(0);
    expect(dto.trend).toBe(0);
    expect(dto.priceHistory).toHaveLength(0);
  });
});
