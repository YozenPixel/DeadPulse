import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AlertResponse } from '@dealpulse/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { MailerService } from './mailer.service';
import { maskEmail } from '../common/utils/sanitize';
import {
  ALERTS_PAGE_SIZE,
  HISTORY_PAGE_SIZE,
  NOTIFICATION_RETENTION_MS,
  MAX_ACTIVE_ALERTS_PER_EMAIL,
  MAX_CONFIRMATIONS_PER_HOUR,
  PENDING_ALERT_TTL_MS,
} from '../common/constants';
import { emailKey } from '../common/utils/email-key';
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
    private readonly tokens: AlertTokenService,
  ) {}

  /**
   * Public endpoint. The alert stays pending until the owner of the address
   * confirms it. The answer is always the same, so it reveals nothing about an
   * e-mail address.
   */
  async create(createAlertDto: CreateAlertDto): Promise<AlertResponse> {
    const { email } = createAlertDto;
    const productId =
      createAlertDto.productId === 'general'
        ? null
        : Number(createAlertDto.productId);
    // A general alert has no target: it would only create duplicates
    const targetPrice =
      productId === null ? null : (createAlertDto.targetPrice ?? null);
    const response = {
      ok: true,
      message: 'Check your inbox to confirm your alert.',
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

    const pending = await this.registerPending({
      email,
      emailKey: emailKey(email),
      productId,
      productName,
      targetPrice,
    });

    if (pending) {
      await this.mailer.sendConfirmationEmail({
        email: pending.email,
        productName,
        confirmUrl: this.tokens.link(pending.id, 'confirm'),
        unsubscribeUrl: this.tokens.link(pending.id, 'unsubscribe'),
      });
    }

    return response;
  }

  /** The alert awaiting confirmation, or `null` when nothing must be sent. */
  private registerPending(data: {
    email: string;
    emailKey: string;
    productId: number | null;
    productName: string;
    targetPrice: number | null;
  }) {
    const { emailKey: key, productId, targetPrice } = data;

    // The advisory lock serialises requests for one mailbox, so concurrent
    // calls cannot pass the duplicate and quota checks together
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      const now = Date.now();
      const hourAgo = new Date(now - 60 * 60 * 1000);

      await tx.priceAlert.deleteMany({
        where: {
          emailKey: key,
          confirmedAt: null,
          createdAt: { lt: new Date(now - PENDING_ALERT_TTL_MS) },
        },
      });

      const existing = await tx.priceAlert.findFirst({
        where: { emailKey: key, productId, targetPrice },
      });
      // Already confirmed, or a link was sent moments ago
      if (existing && (existing.confirmedAt || existing.createdAt > hourAgo)) {
        return null;
      }

      const recent = await tx.priceAlert.count({
        where: {
          emailKey: key,
          confirmedAt: null,
          createdAt: { gt: hourAgo },
        },
      });
      const confirmed = await tx.priceAlert.count({
        where: { emailKey: key, confirmedAt: { not: null } },
      });
      if (
        recent >= MAX_CONFIRMATIONS_PER_HOUR ||
        confirmed >= MAX_ACTIVE_ALERTS_PER_EMAIL
      ) {
        this.logger.warn(`Alert limit reached for ${maskEmail(data.email)}`);
        return null;
      }

      // An old unanswered request gets a fresh link
      if (existing) {
        return tx.priceAlert.update({
          where: { id: existing.id },
          data: { createdAt: new Date(now) },
        });
      }
      return tx.priceAlert.create({ data: { ...data, isActive: true } });
    });
  }

  async confirm(token: string): Promise<AlertResponse> {
    const id = this.tokens.verify(token, 'confirm');
    const invalid = new BadRequestException('Invalid or expired link');
    if (id === null) throw invalid;

    await this.prisma.$transaction(async (tx) => {
      const alert = await tx.priceAlert.findUnique({ where: { id } });
      if (!alert) throw invalid;
      if (alert.confirmedAt) return;

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${alert.emailKey}))`;
      const confirmed = await tx.priceAlert.count({
        where: { emailKey: alert.emailKey, confirmedAt: { not: null } },
      });
      if (confirmed >= MAX_ACTIVE_ALERTS_PER_EMAIL) {
        throw new BadRequestException('Alert limit reached');
      }
      await tx.priceAlert.update({
        where: { id },
        data: { confirmedAt: new Date() },
      });
    });

    return { ok: true, message: 'Your alert is now active.' };
  }

  /** Removes every alert of the mailbox, with its notification history. */
  async unsubscribe(token: string): Promise<AlertResponse> {
    const id = this.tokens.verify(token, 'unsubscribe');
    if (id === null) throw new BadRequestException('Invalid link');

    const alert = await this.prisma.priceAlert.findUnique({ where: { id } });
    if (alert) {
      const mailbox = { emailKey: alert.emailKey };
      const addresses = await this.prisma.priceAlert.findMany({
        where: mailbox,
        select: { email: true },
      });
      await this.prisma.notificationLog.deleteMany({
        where: { email: { in: addresses.map((a) => a.email) } },
      });
      await this.prisma.priceAlert.deleteMany({ where: mailbox });
    }

    return { ok: true, message: 'You will receive no further alerts.' };
  }

  async findAll(email?: string, page = 1) {
    const where = email ? { email } : {};
    return this.prisma.priceAlert.findMany({
      where,
      take: ALERTS_PAGE_SIZE,
      skip: (page - 1) * ALERTS_PAGE_SIZE,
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
    await this.purgeExpired();

    for (;;) {
      const alerts = await this.prisma.priceAlert.findMany({
        where: {
          isActive: true,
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

  async getNotificationHistory(email?: string, page = 1) {
    return this.prisma.notificationLog.findMany({
      where: email ? { email } : {},
      orderBy: { sentAt: 'desc' },
      take: HISTORY_PAGE_SIZE,
      skip: (page - 1) * HISTORY_PAGE_SIZE,
    });
  }
}
