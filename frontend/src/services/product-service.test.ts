import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchProducts } from './product-service';
import { mockProducts } from '@/lib/mock-data';

describe('product-service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns products from API when response is successful', async () => {
    const fakeApiProducts = [
      {
        id: '100',
        name: 'Test Monitor',
        category: 'Displays',
        price: 299,
        trend: -4,
        priceHistory: [{ date: 'Jan', price: 310 }],
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ products: fakeApiProducts }),
      }),
    );

    const result = await fetchProducts();
    expect(result.source).toBe('api');
    expect(result.products).toEqual(fakeApiProducts);
  });

  it('never shows demo data outside development', async () => {
    vi.stubEnv('DEV', false);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Server unreachable')),
    );

    await expect(fetchProducts()).rejects.toThrow('Server unreachable');
    vi.unstubAllEnvs();
  });

  it('applies the search to the demo data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')));

    const result = await fetchProducts({ search: 'headphones' });

    expect(result.products.map((product) => product.name)).toEqual([
      'Sony WH-1000XM5',
    ]);
  });

  it('falls back to mockProducts when API is unavailable or throws', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network error / Server unreachable')),
    );

    const result = await fetchProducts();
    expect(result.source).toBe('mock');
    expect(result.products).toEqual(mockProducts);
  });
});
