import type { Product } from '@/lib/mock-data';
import { mockProducts } from '@/lib/mock-data';
import { API_BASE_URL } from '@/lib/api-config';

export class ProductFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductFetchError';
  }
}

export interface FetchProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
}

export interface ProductsResult {
  products: Product[];
  source: 'api' | 'mock';
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function fetchProducts(
  params: FetchProductsParams = {},
): Promise<ProductsResult> {
  try {
    const url = new URL(`${API_BASE_URL}/products`);
    if (params.page) url.searchParams.set('page', String(params.page));
    if (params.limit) url.searchParams.set('limit', String(params.limit));
    if (params.search) url.searchParams.set('search', params.search);
    if (params.category) url.searchParams.set('category', params.category);

    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new ProductFetchError(`Failed to fetch products (${response.status})`);
    }

    const data = (await response.json()) as {
      products: Product[];
      pagination?: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    };

    if (!data.products || data.products.length === 0) {
      return { products: mockProducts, source: 'mock' };
    }

    return {
      products: data.products,
      source: 'api',
      pagination: data.pagination,
    };
  } catch (error) {
    if (error instanceof ProductFetchError) {
      throw error;
    }

    console.warn('[fetchProducts] API unavailable, using mock fallback.', error);
    return { products: mockProducts, source: 'mock' };
  }
}
