import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AlertsService } from '../alerts/alerts.service';
import { ProductsService } from './products.service';
import { IngestItemDto } from './dto/ingest-item.dto';

export interface IngestionResult {
  processed: number;
  productsCreated: number;
  pricesRecorded: number;
  alertsTriggered: number;
}

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly alertsService: AlertsService,
    private readonly productsService: ProductsService,
  ) {}

  async recordPrice(productId: number, price: number, date: Date = new Date()) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException(`Product #${productId} not found`);
    }

    const record = await this.prisma.priceHistory.create({
      data: {
        productId,
        price,
        date,
      },
    });

    this.productsService.invalidateCache();
    const alertResult = await this.alertsService.checkAlerts(productId);

    this.logger.log(
      `Recorded price ${price} for product #${productId}. Alerts triggered: ${alertResult.triggeredCount}`,
    );

    return {
      priceHistoryId: record.id,
      productId,
      price: Number(record.price),
      date: record.date,
      alertsTriggered: alertResult.triggeredCount,
    };
  }

  async ingestBatch(items: IngestItemDto[]): Promise<IngestionResult> {
    // All or nothing: a failing item leaves no half-applied batch
    const written = await this.prisma.$transaction(
      async (tx) => {
        let productsCreated = 0;
        const productIds = new Set<number>();

        for (const item of items) {
          let product = await tx.product.findUnique({
            where: { sku: item.sku },
          });
          if (!product) {
            product = await tx.product.create({
              data: { sku: item.sku, name: item.name },
            });
            productsCreated++;
          }

          await tx.priceHistory.create({
            data: {
              productId: product.id,
              price: item.price,
              date: item.date ? new Date(item.date) : new Date(),
            },
          });
          productIds.add(product.id);
        }

        return { productsCreated, productIds };
      },
      { timeout: 30_000 },
    );

    this.productsService.invalidateCache();

    let alertsTriggered = 0;
    for (const productId of written.productIds) {
      const check = await this.alertsService.checkAlerts(productId);
      alertsTriggered += check.triggeredCount;
    }

    this.logger.log(
      `Batch ingestion completed: ${items.length} items, ${written.productsCreated} products created.`,
    );

    return {
      processed: items.length,
      productsCreated: written.productsCreated,
      pricesRecorded: items.length,
      alertsTriggered,
    };
  }
}
