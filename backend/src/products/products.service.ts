import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import type { Product, PriceHistory } from '@prisma/client';

type ProductWithPrices = Product & { prices: PriceHistory[] };

@Injectable()
export class ProductsService {
  private cache: {
    data: ProductWithPrices[] | null;
    timestamp: number;
    ttl: number; // milliseconds
  } = {
    data: null,
    timestamp: 0,
    ttl: 30000, // 30 seconds
  };

  constructor(private readonly prisma: PrismaService) {}

  create(createProductDto: CreateProductDto) {
    this.invalidateCache();
    return this.prisma.product.create({
      data: createProductDto,
      include: { prices: true },
    });
  }

  async findAll() {
    const now = Date.now();
    if (this.cache.data && now - this.cache.timestamp < this.cache.ttl) {
      return this.cache.data;
    }

    const data = await this.prisma.product.findMany({
      include: {
        prices: {
          orderBy: { date: 'asc' },
        },
      },
      orderBy: { id: 'asc' },
    });

    this.cache.data = data;
    this.cache.timestamp = now;

    return data;
  }

  findOne(id: number) {
    return this.prisma.product.findUnique({
      where: { id },
      include: { prices: true },
    });
  }

  update(id: number, updateProductDto: UpdateProductDto) {
    this.invalidateCache();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: __, ...data } = updateProductDto;
    return this.prisma.product.update({
      where: { id },
      data,
      include: { prices: true },
    });
  }

  remove(id: number) {
    this.invalidateCache();
    return this.prisma.product.delete({
      where: { id },
    });
  }

  private invalidateCache() {
    this.cache.data = null;
    this.cache.timestamp = 0;
  }
}
