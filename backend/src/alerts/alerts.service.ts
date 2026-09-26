import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { MailerService } from './mailer.service';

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

    const alert = await this.prisma.priceAlert.create({
      data: {
        email: createAlertDto.email,
        productId: Number.isNaN(productId) ? null : productId,
        productName: createAlertDto.productName,
        targetPrice: createAlertDto.targetPrice ?? null,
        isActive: true,
      },
    });

    this.logger.log(
      `Created price alert #${alert.id} for ${alert.email} on "${alert.productName}" (target: ${alert.targetPrice ?? 'none'})`,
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

  async checkAlerts(targetProductId?: number): Promise<AlertCheckResult> {
    const whereClause: { isActive: boolean; productId?: number } = {
      isActive: true,
    };
    if (targetProductId) {
      whereClause.productId = targetProductId;
    }

    const alerts = await this.prisma.priceAlert.findMany({
      where: whereClause,
    });

    const result: AlertCheckResult = {
      totalEvaluated: alerts.length,
      triggeredCount: 0,
      notificationsSent: 0,
      triggeredAlerts: [],
    };

    for (const alert of alerts) {
      if (!alert.productId) continue;

      const latestPriceRecord = await this.prisma.priceHistory.findFirst({
        where: { productId: alert.productId },
        orderBy: { date: 'desc' },
      });

      if (!latestPriceRecord) continue;

      const currentPrice = Number(latestPriceRecord.price);
      const targetPrice = alert.targetPrice ? Number(alert.targetPrice) : null;

      // Trigger if current price is <= target price (or if no target specified)
      const shouldTrigger = targetPrice === null || currentPrice <= targetPrice;

      if (shouldTrigger) {
        result.triggeredCount++;
        result.triggeredAlerts.push({
          alertId: alert.id,
          email: alert.email,
          productName: alert.productName,
          targetPrice,
          currentPrice,
        });

        // Dispatch notification
        const dispatch = await this.mailer.sendPriceAlertEmail({
          email: alert.email,
          productName: alert.productName,
          currentPrice,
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
              message: `Price drop triggered at ${currentPrice} EUR (target: ${targetPrice ?? 'N/A'} EUR)`,
              status: 'SENT',
            },
          });

          await this.prisma.priceAlert.update({
            where: { id: alert.id },
            data: { lastNotifiedAt: new Date() },
          });
        }
      }
    }

    this.logger.log(
      `Alert evaluation complete: ${result.totalEvaluated} evaluated, ${result.triggeredCount} triggered, ${result.notificationsSent} dispatched.`,
    );

    return result;
  }

  async getNotificationHistory(email?: string) {
    return this.prisma.notificationLog.findMany({
      where: email ? { email } : {},
      orderBy: { sentAt: 'desc' },
      take: 50,
    });
  }
}
