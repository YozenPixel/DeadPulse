import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { MailerService } from './mailer.service';
import { maskEmail } from '../common/utils/sanitize';
import { MAX_ACTIVE_ALERTS_PER_EMAIL } from '../common/constants';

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

interface LatestPrice {
  price: unknown;
  date: Date;
}

type DueAlert = Awaited<
  ReturnType<PrismaService['priceAlert']['findMany']>
>[number];

/** Alerts loaded per database round trip. */
const EVALUATION_BATCH = 500;

const GENERAL_ALERT_NAME = 'DealPulse watchlist';

/** Minimum delay between two notifications for the same alert. */
const NOTIFICATION_COOLDOWN_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  /**
   * Public endpoint: the answer is identical whether the alert is new, already
   * registered or over the per-address quota, so it reveals nothing about an
   * e-mail address.
   */
  async create(createAlertDto: CreateAlertDto) {
    const { email } = createAlertDto;
    const productId =
      createAlertDto.productId === 'general'
        ? null
        : Number(createAlertDto.productId);
    const targetPrice = createAlertDto.targetPrice ?? null;
    const response = {
      ok: true,
      message: 'Price alert registered successfully.',
    };

    // Never trust a client-supplied name: it ends up in outgoing e-mails
    let productName = GENERAL_ALERT_NAME;
    if (productId !== null) {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        select: { name: true },
      });
      if (!product) {
        throw new NotFoundException(`Product #${productId} not found`);
      }
      productName = product.name;
    }

    // The advisory lock serialises requests for one address, so concurrent
    // calls cannot pass the duplicate and quota checks together
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${email}))`;

      const duplicate = await tx.priceAlert.findFirst({
        where: { email, productId, targetPrice, isActive: true },
        select: { id: true },
      });
      if (duplicate) return;

      const activeAlerts = await tx.priceAlert.count({
        where: { email, isActive: true },
      });
      if (activeAlerts >= MAX_ACTIVE_ALERTS_PER_EMAIL) {
        this.logger.warn(`Alert quota reached for ${maskEmail(email)}`);
        return;
      }

      const alert = await tx.priceAlert.create({
        data: { email, productId, productName, targetPrice, isActive: true },
      });

      this.logger.log(
        `Created price alert #${alert.id} for ${maskEmail(email)} on product ${productId ?? 'general'}`,
      );
    });

    return response;
  }

  async findAll(email?: string) {
    const where = email ? { email } : {};
    return this.prisma.priceAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        notifications: {
          orderBy: { sentAt: 'desc' },
          take: 3,
        },
      },
    });
  }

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
    const prices = new Map<number, Promise<LatestPrice[]>>();
    let drops: Awaited<ReturnType<AlertsService['findLatestDrops']>> | null =
      null;
    let cursor = 0;

    for (;;) {
      const alerts = await this.prisma.priceAlert.findMany({
        where: {
          isActive: true,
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

        const since = alert.lastNotifiedAt ?? alert.createdAt;
        let match: PriceMatch | null | undefined;
        if (alert.productId === null) {
          drops ??= await this.findLatestDrops(productIds);
          match = drops.find((drop) => drop.date > since);
        } else {
          let latest = prices.get(alert.productId);
          if (!latest) {
            latest = this.latestPrices(alert.productId);
            prices.set(alert.productId, latest);
          }
          match = this.matchProductAlert(alert, await latest, since);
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

  private async notify(
    alert: DueAlert,
    match: PriceMatch,
    result: AlertCheckResult,
  ) {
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

  private latestPrices(productId: number): Promise<LatestPrice[]> {
    return this.prisma.priceHistory.findMany({
      where: { productId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: 2,
    });
  }

  private matchProductAlert(
    alert: { targetPrice: unknown },
    [latest, previous]: LatestPrice[],
    since: Date,
  ): PriceMatch | null {
    if (!latest) return null;

    const price = Number(latest.price);

    if (alert.targetPrice !== null) {
      return price <= Number(alert.targetPrice) ? { price } : null;
    }

    const isNewDrop =
      !!previous && price < Number(previous.price) && latest.date > since;
    return isNewDrop ? { price } : null;
  }

  /** Products whose latest price is lower than the one before it. */
  private async findLatestDrops(
    productIds?: number[],
  ): Promise<Array<{ productName: string; price: number; date: Date }>> {
    const products = await this.prisma.product.findMany({
      where: productIds ? { id: { in: productIds } } : {},
      include: {
        prices: { orderBy: [{ date: 'desc' }, { id: 'desc' }], take: 2 },
      },
    });

    return products.flatMap(({ name, prices: [latest, previous] }) =>
      latest && previous && Number(latest.price) < Number(previous.price)
        ? [
            {
              productName: name,
              price: Number(latest.price),
              date: latest.date,
            },
          ]
        : [],
    );
  }

  async getNotificationHistory(email?: string) {
    return this.prisma.notificationLog.findMany({
      where: email ? { email } : {},
      orderBy: { sentAt: 'desc' },
      take: 50,
    });
  }
}
