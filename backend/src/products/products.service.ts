import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MAX_PRICE_POINTS } from '../common/constants';
import type { Product, PriceHistory, Prisma } from '@prisma/client';

export type ProductWithPrices = Product & { prices: PriceHistory[] };

export interface FindAllProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
}

export interface PaginatedProductsResult {
  data: ProductWithPrices[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class ProductsService {
  private cache = new Map<
    string,
    { data: PaginatedProductsResult; timestamp: number }
  >();
  private readonly ttl = 30000; // 30 seconds cache
  private readonly maxEntries = 100;

  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    params: FindAllProductsParams = {},
  ): Promise<PaginatedProductsResult> {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const search = params.search?.trim();
    const category = params.category?.trim();

    // JSON keeps the fields distinct, whatever characters they contain
    const cacheKey = JSON.stringify([page, limit, search, category]);
    const now = Date.now();
    const cached = this.cache.get(cacheKey);

    if (cached && now - cached.timestamp < this.ttl) {
      return cached.data;
    }

    const where: Prisma.ProductWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (category) {
      where.sku = { startsWith: category.toLowerCase(), mode: 'insensitive' };
    }

    const [total, data] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: {
          // Newest points only, so responses stay bounded
          prices: { orderBy: { date: 'desc' }, take: MAX_PRICE_POINTS },
        },
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const result: PaginatedProductsResult = {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };

    if (this.cache.size >= this.maxEntries) {
      // Map keeps insertion order: drop the oldest entry
      const [oldest] = this.cache.keys();
      this.cache.delete(oldest);
    }
    this.cache.set(cacheKey, { data: result, timestamp: now });
    return result;
  }

  async findOne(id: number): Promise<ProductWithPrices | null> {
    return this.prisma.product.findUnique({
      where: { id },
      include: {
        prices: { orderBy: { date: 'desc' }, take: MAX_PRICE_POINTS },
      },
    });
  }

  invalidateCache() {
    this.cache.clear();
  }
}
