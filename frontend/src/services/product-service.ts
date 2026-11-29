import type {
  Pagination,
  Product,
  ProductListResponse,
} from '@dealpulse/contracts';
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
  pagination?: Pagination;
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

    const data = (await response.json()) as ProductListResponse;

    if (!Array.isArray(data.products)) {
      throw new ProductFetchError('Invalid products response');
    }

    return {
      products: data.products,
      source: 'api',
      pagination: data.pagination,
    };
  } catch (error) {
    // Invented prices are a development aid: visitors must get the error
    if (error instanceof ProductFetchError || !import.meta.env.DEV) {
      throw error;
    }

    console.warn('[fetchProducts] API unavailable, using mock fallback.', error);
    const search = params.search?.toLowerCase() ?? '';
    const products = mockProducts.filter(({ name, category }) =>
      `${name} ${category}`.toLowerCase().includes(search),
    );
    return { products, source: 'mock' };
  }
}
