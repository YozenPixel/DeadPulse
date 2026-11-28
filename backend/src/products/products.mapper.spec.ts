import { mapProductToDto, ProductWithPrices } from './products.mapper';
import { Decimal } from '@prisma/client/runtime/client';

describe('ProductsMapper', () => {
  it('correctly maps product, formats category from SKU, and computes downward trend', () => {
    const mockProduct: ProductWithPrices = {
      id: 1,
      name: 'MacBook Pro 14"',
      sku: 'laptops-MBP14',
      prices: [
        {
          id: 1,
          productId: 1,
          price: new Decimal(2000),
          date: new Date('2026-01-01T00:00:00Z'),
        },
        {
          id: 2,
          productId: 1,
          price: new Decimal(1800),
          date: new Date('2026-02-01T00:00:00Z'),
        },
      ],
    };

    const dto = mapProductToDto(mockProduct);

    expect(dto.id).toBe('1');
    expect(dto.name).toBe('MacBook Pro 14"');
    expect(dto.category).toBe('Laptops');
    expect(dto.price).toBe(1800);
    // (1800 - 2000) / 2000 = -10%
    expect(dto.trend).toBe(-10);
    expect(dto.priceHistory).toHaveLength(2);
  });

  it('computes upward trend when prices rise', () => {
    const mockProduct: ProductWithPrices = {
      id: 2,
      name: 'Sony WH-1000XM5',
      sku: 'headphones-XM5',
      prices: [
        {
          id: 1,
          productId: 2,
          price: new Decimal(300),
          date: new Date('2026-01-01T00:00:00Z'),
        },
        {
          id: 2,
          productId: 2,
          price: new Decimal(330),
          date: new Date('2026-02-01T00:00:00Z'),
        },
      ],
    };

    const dto = mapProductToDto(mockProduct);

    expect(dto.price).toBe(330);
    // (330 - 300) / 300 = +10%
    expect(dto.trend).toBe(10);
  });

  it('handles products with no price history gracefully', () => {
    const mockProduct: ProductWithPrices = {
      id: 3,
      name: 'Empty Item',
      sku: 'misc-ITEM',
      prices: [],
    };

    const dto = mapProductToDto(mockProduct);

    expect(dto.price).toBe(0);
    expect(dto.trend).toBe(0);
    expect(dto.priceHistory).toHaveLength(0);
  });
});
