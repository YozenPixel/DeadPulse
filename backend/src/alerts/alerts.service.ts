import {
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { MailerService } from './mailer.service';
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

const GENERAL_ALERT_NAME = 'DealPulse watchlist';

/** Minimum delay between two notifications for the same alert. */
const NOTIFICATION_COOLDOWN_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  async create(createAlertDto: CreateAlertDto) {
    const productId =
      createAlertDto.productId === 'general'
        ? null
        : Number.parseInt(createAlertDto.productId, 10);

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

    const duplicate = await this.prisma.priceAlert.findFirst({
      where: {
        email: createAlertDto.email,
        productId,
        targetPrice: createAlertDto.targetPrice ?? null,
        isActive: true,
      },
    });
    if (!duplicate) {
      const activeAlerts = await this.prisma.priceAlert.count({
        where: { email: createAlertDto.email, isActive: true },
      });
      if (activeAlerts >= MAX_ACTIVE_ALERTS_PER_EMAIL) {
        throw new HttpException('Alert quota reached', 429);
      }
    }

    const createAlert = () =>
      this.prisma.priceAlert.create({
        data: {
          email: createAlertDto.email,
          productId: Number.isNaN(productId) ? null : productId,
          productName,
          targetPrice: createAlertDto.targetPrice ?? null,
          isActive: true,
        },
      });
    const alert = duplicate ?? (await createAlert());

    this.logger.log(
      `Created price alert #${alert.id} for ${alert.email} on "${alert.productName}" (target: ${alert.targetPrice?.toString() ?? 'none'})`,
    );

    return {
      ok: true,
      message: 'Price alert registered successfully.',
      alert: {
        id: alert.id,
        email: alert.email,
        productId: alert.productId
          ? String(alert.productId)
          : createAlertDto.productId,
        productName: alert.productName,
        targetPrice: alert.targetPrice ? Number(alert.targetPrice) : undefined,
        createdAt: alert.createdAt.toISOString(),
      },
    };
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
   */
  async checkAlerts(targetProductId?: number): Promise<AlertCheckResult> {
    const alerts = await this.prisma.priceAlert.findMany({
      where: {
        isActive: true,
        ...(targetProductId
          ? { OR: [{ productId: targetProductId }, { productId: null }] }
          : {}),
      },
    });

    const result: AlertCheckResult = {
      totalEvaluated: alerts.length,
      triggeredCount: 0,
      notificationsSent: 0,
      triggeredAlerts: [],
    };

    const due = alerts.filter(
      (alert) =>
        !alert.lastNotifiedAt ||
        Date.now() - alert.lastNotifiedAt.getTime() >= NOTIFICATION_COOLDOWN_MS,
    );

    const hasGeneralAlert = due.some((alert) => alert.productId === null);
    const drops = hasGeneralAlert
      ? await this.findLatestDrops(targetProductId)
      : [];

    for (const alert of due) {
      const since = alert.lastNotifiedAt ?? alert.createdAt;
      const match: PriceMatch | null | undefined =
        alert.productId === null
          ? drops.find((drop) => drop.date > since)
          : await this.matchProductAlert(alert, since);

      if (!match) continue;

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

      // Dispatch notification
      const dispatch = await this.mailer.sendPriceAlertEmail({
        email: alert.email,
        productName,
        currentPrice: match.price,
        targetPrice,
      });

      if (dispatch.success) {
        result.notificationsSent++;

        // Record in notification history and update lastNotifiedAt
        await this.prisma.notificationLog.create({
          data: {
            alertId: alert.id,
            email: alert.email,
            subject: dispatch.subject,
            message: `Price drop triggered at ${match.price} EUR (target: ${targetPrice ?? 'N/A'} EUR)`,
            status: 'SENT',
          },
        });

        await this.prisma.priceAlert.update({
          where: { id: alert.id },
          data: { lastNotifiedAt: new Date() },
        });
      }
    }

    this.logger.log(
      `Alert evaluation complete: ${result.totalEvaluated} evaluated, ${result.triggeredCount} triggered, ${result.notificationsSent} dispatched.`,
    );

    return result;
  }

  private async matchProductAlert(
    alert: { productId: number | null; targetPrice: unknown },
    since: Date,
  ): Promise<PriceMatch | null> {
    if (alert.productId === null) return null;

    const [latest, previous] = await this.prisma.priceHistory.findMany({
      where: { productId: alert.productId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: 2,
    });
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
    productId?: number,
  ): Promise<Array<{ productName: string; price: number; date: Date }>> {
    const products = await this.prisma.product.findMany({
      where: productId ? { id: productId } : {},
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
