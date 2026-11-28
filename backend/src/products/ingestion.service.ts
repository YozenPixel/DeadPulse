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
    let productsCreated = 0;
    let pricesRecorded = 0;
    let totalAlertsTriggered = 0;

    for (const item of items) {
      let product = await this.prisma.product.findUnique({
        where: { sku: item.sku },
      });

      if (!product) {
        product = await this.prisma.product.create({
          data: {
            sku: item.sku,
            name: item.name,
          },
        });
        productsCreated++;
      }

      const recorded = await this.recordPrice(
        product.id,
        item.price,
        item.date ? new Date(item.date) : new Date(),
      );

      pricesRecorded++;
      totalAlertsTriggered += recorded.alertsTriggered;
    }

    this.logger.log(
      `Batch ingestion completed: ${items.length} items, ${productsCreated} products created, ${pricesRecorded} prices recorded.`,
    );

    return {
      processed: items.length,
      productsCreated,
      pricesRecorded,
      alertsTriggered: totalAlertsTriggered,
    };
  }
}
