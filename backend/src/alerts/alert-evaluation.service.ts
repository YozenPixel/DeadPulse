import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from './mailer.service';
import {
  MAX_LIST_PRICE_POINTS,
  NOTIFICATION_RETENTION_MS,
  PENDING_ALERT_TTL_MS,
} from '../common/constants';
import {
  bestPriceSeries,
  latestDrop,
  PricePointAt,
  recentPrices,
} from '../products/best-price';
import { AlertTokenService } from './alert-token.service';

export interface AlertCheckResult {
  totalEvaluated: number;
  triggeredCount: number;
  notificationsSent: number;
  triggeredAlerts: Array<{
    alertId: number;
    email: string;
    productName: string;
    targetPrice: number | null;
    currentPrice: number;
  }>;
}

interface PriceMatch {
  price: number;
  /** Set for general alerts, which are not tied to one product. */
  productName?: string;
}

type DueAlert = Awaited<
  ReturnType<PrismaService['priceAlert']['findMany']>
>[number];

/** Alerts loaded per database round trip. */
const EVALUATION_BATCH = 500;
/** Minimum delay between two notifications for the same alert. */
const NOTIFICATION_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** Decides which alerts fire, and notifies their owners. */
@Injectable()
export class AlertEvaluationService {
  private readonly logger = new Logger(AlertEvaluationService.name);
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly tokens: AlertTokenService,
  ) {}

  /**
   * Evaluates active alerts:
   * - product alert with a target: current price <= target;
   * - product alert without a target: the latest price is a new drop;
   * - general alert (no product): any product has a new drop.
   * A "new drop" is lower than the previous price and more recent than the
   * alert creation or its last notification.
   * Evaluations run one at a time, so concurrent calls cannot notify twice.
   */
  checkAlerts(productIds?: number[]): Promise<AlertCheckResult> {
    const run = this.queue.then(() => this.evaluate(productIds));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async evaluate(productIds?: number[]): Promise<AlertCheckResult> {
    const cutoff = new Date(Date.now() - NOTIFICATION_COOLDOWN_MS);
    const result: AlertCheckResult = {
      totalEvaluated: 0,
      triggeredCount: 0,
      notificationsSent: 0,
      triggeredAlerts: [],
    };
    // Each product's prices are read once per run
    const prices = new Map<number, Promise<PricePointAt[]>>();
    let drops: Awaited<
      ReturnType<AlertEvaluationService['findLatestDrops']>
    > | null = null;
    let cursor = 0;
    await this.purgeExpired();

    for (;;) {
      const alerts = await this.prisma.priceAlert.findMany({
        where: {
          confirmedAt: { not: null },
          id: { gt: cursor },
          AND: [
            {
              OR: [
                { lastNotifiedAt: null },
                { lastNotifiedAt: { lte: cutoff } },
              ],
            },
            productIds
              ? {
                  OR: [{ productId: { in: productIds } }, { productId: null }],
                }
              : {},
          ],
        },
        orderBy: { id: 'asc' },
        take: EVALUATION_BATCH,
      });
      result.totalEvaluated += alerts.length;

      for (const alert of alerts) {
        if (alert.lastNotifiedAt && alert.lastNotifiedAt > cutoff) continue;

        const since =
          alert.lastNotifiedAt ?? alert.confirmedAt ?? alert.createdAt;
        let match: PriceMatch | null | undefined;
        if (alert.productId === null) {
          drops ??= await this.findLatestDrops(productIds);
          match = drops.find((drop) => drop.date > since);
        } else {
          let series = prices.get(alert.productId);
          if (!series) {
            series = this.priceSeries(alert.productId);
            prices.set(alert.productId, series);
          }
          match = this.matchProductAlert(alert, await series, since);
        }

        if (match) await this.notify(alert, match, result);
      }

      if (alerts.length < EVALUATION_BATCH) break;
      cursor = alerts[alerts.length - 1].id;
    }

    this.logger.log(
      `Alert evaluation complete: ${result.totalEvaluated} evaluated, ${result.triggeredCount} triggered, ${result.notificationsSent} dispatched.`,
    );

    return result;
  }

  /** Personal data is not kept longer than needed. */
  private async purgeExpired() {
    const now = Date.now();
    await this.prisma.notificationLog.deleteMany({
      where: { sentAt: { lt: new Date(now - NOTIFICATION_RETENTION_MS) } },
    });
    await this.prisma.priceAlert.deleteMany({
      where: {
        confirmedAt: null,
        createdAt: { lt: new Date(now - PENDING_ALERT_TTL_MS) },
      },
    });
  }

  private async notify(
    alert: DueAlert,
    match: PriceMatch,
    result: AlertCheckResult,
  ) {
    // One e-mail per mailbox and subject per period, whatever the alert count
    const alreadyTold = await this.prisma.priceAlert.findFirst({
      where: {
        emailKey: alert.emailKey,
        productId: alert.productId,
        id: { not: alert.id },
        lastNotifiedAt: {
          gt: new Date(Date.now() - NOTIFICATION_COOLDOWN_MS),
        },
      },
      select: { id: true },
    });
    if (alreadyTold) return;

    // Claim first: only the caller that moves lastNotifiedAt may send
    const claim = await this.prisma.priceAlert.updateMany({
      where: { id: alert.id, lastNotifiedAt: alert.lastNotifiedAt },
      data: { lastNotifiedAt: new Date() },
    });
    if (claim.count === 0) return;

    const productName = match.productName ?? alert.productName;
    const targetPrice =
      alert.productId !== null && alert.targetPrice
        ? Number(alert.targetPrice)
        : null;

    result.triggeredCount++;
    result.triggeredAlerts.push({
      alertId: alert.id,
      email: alert.email,
      productName,
      targetPrice,
      currentPrice: match.price,
    });

    const dispatch = await this.mailer.sendPriceAlertEmail({
      email: alert.email,
      productName,
      currentPrice: match.price,
      targetPrice,
      unsubscribeUrl: this.tokens.link(alert.id, 'unsubscribe'),
    });

    if (!dispatch.success) {
      // Release the claim so the next run retries
      await this.prisma.priceAlert.updateMany({
        where: { id: alert.id },
        data: { lastNotifiedAt: alert.lastNotifiedAt },
      });
      return;
    }

    result.notificationsSent++;
    await this.prisma.notificationLog.create({
      data: {
        alertId: alert.id,
        email: alert.email,
        subject: dispatch.subject,
        message: `Price drop triggered at ${match.price} EUR (target: ${targetPrice ?? 'N/A'} EUR)`,
        status: 'SENT',
      },
    });
  }

  private async priceSeries(productId: number) {
    const offers = await this.prisma.offer.findMany({
      where: { productId },
      ...recentPrices(MAX_LIST_PRICE_POINTS),
    });
    return bestPriceSeries(offers);
  }

  private matchProductAlert(
    alert: { targetPrice: unknown },
    series: PricePointAt[],
    since: Date,
  ): PriceMatch | null {
    const latest = series[series.length - 1];
    if (!latest) return null;

    if (alert.targetPrice !== null) {
      return latest.price <= Number(alert.targetPrice)
        ? { price: latest.price }
        : null;
    }

    const drop = latestDrop(series);
    return drop && drop.date > since ? { price: drop.price } : null;
  }

  /** Products whose latest price is lower than the one before it. */
  private async findLatestDrops(
    productIds?: number[],
  ): Promise<Array<{ productName: string; price: number; date: Date }>> {
    const products = await this.prisma.product.findMany({
      where: productIds ? { id: { in: productIds } } : {},
      include: { offers: recentPrices(MAX_LIST_PRICE_POINTS) },
    });

    return products.flatMap(({ name, offers }) => {
      const drop = latestDrop(bestPriceSeries(offers));
      return drop ? [{ productName: name, ...drop }] : [];
    });
  }
}
