import { Injectable } from '@nestjs/common';
import type { Pagination } from '@dealpulse/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { MAX_LIST_PRICE_POINTS, MAX_PRICE_POINTS } from '../common/constants';
import type { Prisma } from '@prisma/client';
import type { ProductWithPrices } from './products.mapper';
import type { FindProductsQuery } from './dto/find-products.query';
import { productsWithRecentPrices } from './best-price';

export interface PaginatedProductsResult {
  data: ProductWithPrices[];
  pagination: Pagination;
}

@Injectable()
export class ProductsService {
  private cache = new Map<
    string,
    { data: PaginatedProductsResult; timestamp: number }
  >();
  private readonly ttl = 30000; // 30 seconds cache
  private readonly maxEntries = 20;

  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: FindProductsQuery = {},
  ): Promise<PaginatedProductsResult> {
    const { page = 1, limit = 20, search, category } = query;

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
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (category) {
      where.category = { equals: category, mode: 'insensitive' };
    }

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: { offers: true },
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    // Newest points only, so responses stay bounded
    const data = await productsWithRecentPrices(
      this.prisma,
      products,
      MAX_LIST_PRICE_POINTS,
    );

    const result: PaginatedProductsResult = {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };

    // Free-text queries are unbounded: they are never kept in memory
    if (!search && !category) this.remember(cacheKey, result, now);
    return result;
  }

  async findOne(id: number): Promise<ProductWithPrices | null> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { offers: true },
    });
    if (!product) return null;

    const [result] = await productsWithRecentPrices(
      this.prisma,
      [product],
      MAX_PRICE_POINTS,
    );
    return result;
  }

  private remember(key: string, data: PaginatedProductsResult, now: number) {
    for (const [oldKey, entry] of this.cache) {
      if (now - entry.timestamp >= this.ttl) this.cache.delete(oldKey);
    }
    if (this.cache.size >= this.maxEntries) {
      // Map keeps insertion order: drop the oldest entry
      const [oldest] = this.cache.keys();
      this.cache.delete(oldest);
    }
    this.cache.set(key, { data, timestamp: now });
  }

  invalidateCache() {
    this.cache.clear();
  }
}
