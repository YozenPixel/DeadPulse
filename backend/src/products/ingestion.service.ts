import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AlertEvaluationService } from '../alerts/alert-evaluation.service';
import { ProductsService } from './products.service';
import { IngestItemDto } from './dto/ingest-item.dto';
import { categoryFromSku } from './category';
import { DEFAULT_MERCHANT } from '../common/constants';

export interface IngestionResult {
  processed: number;
  productsCreated: number;
  pricesRecorded: number;
  alertsTriggered: number;
  /** `false` when the prices were saved but the alerts could not be checked. */
  alertsEvaluated: boolean;
}

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertEvaluationService,
    private readonly productsService: ProductsService,
  ) {}

  async recordPrice(
    productId: number,
    price: number,
    merchant: string = DEFAULT_MERCHANT,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException(`Product #${productId} not found`);
    }

    const offer = await this.prisma.offer.upsert({
      where: { productId_merchant: { productId, merchant } },
      create: { productId, merchant },
      update: {},
    });
    const record = await this.prisma.priceHistory.create({
      data: { offerId: offer.id, price },
    });

    this.productsService.invalidateCache();
    const alerts = await this.evaluateAlerts([productId]);

    this.logger.log(
      `Recorded price ${price} for product #${productId}. Alerts triggered: ${alerts.alertsTriggered}`,
    );

    return {
      priceHistoryId: record.id,
      productId,
      price: Number(record.price),
      date: record.date,
      ...alerts,
    };
  }

  /**
   * The prices are already saved: a failure here must not make the caller send
   * them again. The next evaluation picks the alerts up.
   */
  private async evaluateAlerts(productIds: number[]) {
    try {
      const check = await this.alerts.checkAlerts(productIds);
      return {
        alertsTriggered: check.triggeredCount,
        alertsEvaluated: true,
      };
    } catch (error) {
      this.logger.error(
        'Prices saved, but the alert evaluation failed',
        error instanceof Error ? error.stack : String(error),
      );
      return { alertsTriggered: 0, alertsEvaluated: false };
    }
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
            // Upsert: a concurrent batch may create the same product
            product = await tx.product.upsert({
              where: { sku: item.sku },
              create: {
                sku: item.sku,
                name: item.name,
                category: item.category ?? categoryFromSku(item.sku),
              },
              update: { sku: item.sku },
            });
            productsCreated++;
          } else if (item.category && item.category !== product.category) {
            await tx.product.update({
              where: { id: product.id },
              data: { category: item.category },
            });
          }

          const merchant = item.merchant ?? DEFAULT_MERCHANT;
          // Fields the item does not carry keep their stored value
          const source = {
            url: item.url,
            priceSelector: item.priceSelector,
            currency: item.currency,
          };
          const offer = await tx.offer.upsert({
            where: {
              productId_merchant: { productId: product.id, merchant },
            },
            create: { productId: product.id, merchant, ...source },
            update: { merchant, ...source },
          });

          // The same dated reading sent again corrects it instead of adding one
          const date = item.date ? new Date(item.date) : new Date();
          await tx.priceHistory.upsert({
            where: { offerId_date: { offerId: offer.id, date } },
            create: { offerId: offer.id, price: item.price, date },
            update: { price: item.price },
          });
          productIds.add(product.id);
        }

        return { productsCreated, productIds };
      },
      { timeout: 30_000 },
    );

    this.productsService.invalidateCache();

    // One evaluation for the whole batch
    const alerts = await this.evaluateAlerts([...written.productIds]);

    this.logger.log(
      `Batch ingestion completed: ${items.length} items, ${written.productsCreated} products created.`,
    );

    return {
      processed: items.length,
      productsCreated: written.productsCreated,
      pricesRecorded: items.length,
      ...alerts,
    };
  }
}
