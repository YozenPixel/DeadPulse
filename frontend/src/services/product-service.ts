import type { Product } from '@/lib/mock-data';
import { mockProducts } from '@/lib/mock-data';
import { API_BASE_URL } from '@/lib/api-config';

export class ProductFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductFetchError';
  }
}

export interface ProductsResult {
  products: Product[];
  source: 'api' | 'mock';
}

export async function fetchProducts(): Promise<ProductsResult> {
  try {
    const response = await fetch(`${API_BASE_URL}/products`);

    if (!response.ok) {
      throw new ProductFetchError(`Failed to fetch products (${response.status})`);
    }

    const data = (await response.json()) as { products: Product[] };
    if (!data.products || data.products.length === 0) {
      return { products: mockProducts, source: 'mock' };
    }

    return { products: data.products, source: 'api' };
  } catch (error) {
    if (error instanceof ProductFetchError) {
      throw error;
    }

    console.warn('[fetchProducts] API unavailable, using mock fallback.', error);
    return { products: mockProducts, source: 'mock' };
  }
}
