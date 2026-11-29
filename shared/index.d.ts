/**
 * The HTTP contract between the API and the web application. Types only: always
 * import them with `import type`, nothing exists at run time.
 */

export interface PricePoint {
  /** Short display date, for example "Jan 15". */
  date: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  /** Change over the returned history, in percent. */
  trend: number;
  priceHistory: PricePoint[];
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** `GET /products` */
export interface ProductListResponse {
  products: Product[];
  pagination: Pagination;
}

/** `POST /alerts` */
export interface CreateAlertPayload {
  email: string;
  /** A product identifier, or "general". */
  productId: string;
  /** Accepted for compatibility; the API uses its own product name. */
  productName?: string;
  targetPrice?: number;
}

/** Answer of the alert routes. */
export interface AlertResponse {
  ok: boolean;
  message: string;
}
