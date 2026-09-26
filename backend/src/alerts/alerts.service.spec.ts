import { AlertsService } from './alerts.service';
import { MailerService } from './mailer.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AlertsService', () => {
  let service: AlertsService;
  let mockPrisma: any;
  let mockMailer: any;

  beforeEach(() => {
    mockPrisma = {
      priceAlert: {
        create: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      priceHistory: {
        findFirst: jest.fn(),
      },
      notificationLog: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
    };

    mockMailer = {
      sendPriceAlertEmail: jest.fn().mockResolvedValue({
        success: true,
        messageId: 'msg-test-123',
        recipient: 'test@example.com',
        subject: 'Test Subject',
        timestamp: new Date().toISOString(),
      }),
    };

    service = new AlertsService(
      mockPrisma as unknown as PrismaService,
      mockMailer as unknown as MailerService,
    );
  });

  describe('create', () => {
    it('creates an alert record with target price', async () => {
      mockPrisma.priceAlert.create.mockResolvedValue({
        id: 1,
        email: 'user@example.com',
        productId: 42,
        productName: 'iPhone 15',
        targetPrice: 850,
        createdAt: new Date('2026-03-01T12:00:00Z'),
      });

      const result = await service.create({
        email: 'user@example.com',
        productId: '42',
        productName: 'iPhone 15',
        targetPrice: 850,
      });

      expect(result.ok).toBe(true);
      expect(result.alert.id).toBe(1);
      expect(result.alert.email).toBe('user@example.com');
      expect(result.alert.targetPrice).toBe(850);
      expect(mockPrisma.priceAlert.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('checkAlerts', () => {
    it('triggers notification when current price <= targetPrice', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValue([
        {
          id: 10,
          email: 'buyer@example.com',
          productId: 1,
          productName: 'MacBook Pro',
          targetPrice: 1900,
          isActive: true,
        },
      ]);

      mockPrisma.priceHistory.findFirst.mockResolvedValue({
        productId: 1,
        price: 1850, // lower than 1900!
        date: new Date(),
      });

      mockPrisma.notificationLog.create.mockResolvedValue({ id: 1 });
      mockPrisma.priceAlert.update.mockResolvedValue({ id: 10 });

      const check = await service.checkAlerts();

      expect(check.totalEvaluated).toBe(1);
      expect(check.triggeredCount).toBe(1);
      expect(check.notificationsSent).toBe(1);
      expect(mockMailer.sendPriceAlertEmail).toHaveBeenCalledWith({
        email: 'buyer@example.com',
        productName: 'MacBook Pro',
        currentPrice: 1850,
        targetPrice: 1900,
      });
      expect(mockPrisma.notificationLog.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.priceAlert.update).toHaveBeenCalledTimes(1);
    });

    it('does NOT trigger notification when current price > targetPrice', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValue([
        {
          id: 11,
          email: 'buyer@example.com',
          productId: 2,
          productName: 'Headphones',
          targetPrice: 200,
          isActive: true,
        },
      ]);

      mockPrisma.priceHistory.findFirst.mockResolvedValue({
        productId: 2,
        price: 250, // higher than 200!
        date: new Date(),
      });

      const check = await service.checkAlerts();

      expect(check.totalEvaluated).toBe(1);
      expect(check.triggeredCount).toBe(0);
      expect(check.notificationsSent).toBe(0);
      expect(mockMailer.sendPriceAlertEmail).not.toHaveBeenCalled();
      expect(mockPrisma.notificationLog.create).not.toHaveBeenCalled();
    });
  });
});
