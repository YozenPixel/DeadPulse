import { AlertSubscriptionService } from './alert-subscription.service';
import { AlertEvaluationService } from './alert-evaluation.service';
import { MailerService } from './mailer.service';
import { AlertTokenService } from './alert-token.service';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);

function createMocks() {
  const mocks = {
    prisma: {
      $executeRaw: jest.fn(),
      $transaction: jest.fn(),
      priceAlert: {
        create: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn(),
        findUnique: jest.fn(),
        deleteMany: jest.fn(),
      },
      offer: { findMany: jest.fn() },
      product: {
        findMany: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ name: 'iPhone 15' }),
      },
      notificationLog: {
        create: jest.fn(),
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    },
    mailer: {
      sendConfirmationEmail: jest.fn(),
      sendPriceAlertEmail: jest.fn().mockResolvedValue({
        success: true,
        messageId: 'msg-test-123',
        recipient: 'test@example.com',
        subject: 'Test Subject',
        timestamp: new Date().toISOString(),
      }),
    },
  };
  mocks.prisma.$transaction.mockImplementation(
    (run: (tx: unknown) => unknown) => run(mocks.prisma),
  );
  return mocks;
}

const baseAlert = {
  id: 10,
  email: 'buyer@example.com',
  productId: 1 as number | null,
  productName: 'MacBook Pro',
  targetPrice: null as number | null,
  createdAt: ago(48),
  lastNotifiedAt: null as Date | null,
  confirmedAt: ago(48) as Date | null,
  emailKey: 'buyer@example.com',
};

/** The offers of a product sold by one merchant. */
const offers = (latest: number, previous: number, latestAge = 1) => [
  {
    id: 1,
    prices: [
      { id: 2, price: latest, date: ago(latestAge) },
      { id: 1, price: previous, date: ago(100) },
    ],
  },
];

describe('Alerts', () => {
  let subscriptions: AlertSubscriptionService;
  let evaluation: AlertEvaluationService;
  const tokens = new AlertTokenService();
  let mocks: ReturnType<typeof createMocks>;

  beforeEach(() => {
    mocks = createMocks();
    subscriptions = new AlertSubscriptionService(
      mocks.prisma as unknown as PrismaService,
      mocks.mailer as unknown as MailerService,
      tokens,
    );
    evaluation = new AlertEvaluationService(
      mocks.prisma as unknown as PrismaService,
      mocks.mailer as unknown as MailerService,
      tokens,
    );
  });

  const givenAlert = (overrides: Partial<typeof baseAlert> = {}) =>
    mocks.prisma.priceAlert.findMany.mockResolvedValue([
      { ...baseAlert, ...overrides },
    ]);

  describe('create', () => {
    it('creates an alert record with target price', async () => {
      mocks.prisma.priceAlert.create.mockResolvedValue({
        id: 1,
        email: 'user@example.com',
        productId: 42,
        productName: 'iPhone 15',
        targetPrice: 850,
        createdAt: new Date('2026-03-01T12:00:00Z'),
      });

      const result = await subscriptions.create({
        email: 'user@example.com',
        productId: '42',
        productName: 'iPhone 15',
        targetPrice: 850,
      });

      expect(result.ok).toBe(true);
      expect(mocks.prisma.priceAlert.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('checkAlerts with a target price', () => {
    it('notifies when current price <= targetPrice', async () => {
      givenAlert({ targetPrice: 1900 });
      mocks.prisma.offer.findMany.mockResolvedValue(offers(1850, 2000));

      const check = await evaluation.checkAlerts();

      expect(check.notificationsSent).toBe(1);
      expect(mocks.mailer.sendPriceAlertEmail).toHaveBeenCalledWith({
        email: 'buyer@example.com',
        productName: 'MacBook Pro',
        currentPrice: 1850,
        targetPrice: 1900,
        unsubscribeUrl: expect.stringContaining(
          '/alerts/unsubscribe?token=',
        ) as unknown,
      });
      expect(mocks.prisma.notificationLog.create).toHaveBeenCalledTimes(1);
      expect(mocks.prisma.priceAlert.updateMany).toHaveBeenCalledTimes(1);
    });

    it('does not notify when current price > targetPrice', async () => {
      givenAlert({ targetPrice: 200 });
      mocks.prisma.offer.findMany.mockResolvedValue(offers(250, 300));

      const check = await evaluation.checkAlerts();

      expect(check.triggeredCount).toBe(0);
      expect(mocks.mailer.sendPriceAlertEmail).not.toHaveBeenCalled();
    });

    it('does not notify twice within 24 hours', async () => {
      givenAlert({ targetPrice: 1900, lastNotifiedAt: ago(2) });

      const check = await evaluation.checkAlerts();

      expect(check.triggeredCount).toBe(0);
      expect(mocks.prisma.offer.findMany).not.toHaveBeenCalled();
    });
  });

  describe('checkAlerts without a target price', () => {
    it('notifies on a new price drop', async () => {
      givenAlert();
      mocks.prisma.offer.findMany.mockResolvedValue(offers(90, 100));

      expect((await evaluation.checkAlerts()).notificationsSent).toBe(1);
    });

    it('does not notify when the price rises', async () => {
      givenAlert();
      mocks.prisma.offer.findMany.mockResolvedValue(offers(110, 100));

      expect((await evaluation.checkAlerts()).triggeredCount).toBe(0);
    });

    it('ignores a drop older than the last notification', async () => {
      givenAlert({ lastNotifiedAt: ago(30) });
      mocks.prisma.offer.findMany.mockResolvedValue(offers(90, 100, 40));

      expect((await evaluation.checkAlerts()).triggeredCount).toBe(0);
    });
  });

  describe('confirmation and unsubscription', () => {
    const request = {
      email: 'user@example.com',
      productId: 'general',
      targetPrice: 5,
    };

    it('stores a pending alert and e-mails a confirmation link', async () => {
      mocks.prisma.priceAlert.create.mockResolvedValue({
        id: 3,
        email: request.email,
      });

      await subscriptions.create(request);

      expect(mocks.prisma.priceAlert.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          emailKey: 'user@example.com',
          targetPrice: null,
        }) as unknown,
      });
      expect(mocks.mailer.sendConfirmationEmail).toHaveBeenCalledTimes(1);
    });

    it('sends nothing past the hourly limit', async () => {
      mocks.prisma.priceAlert.count.mockResolvedValue(3);

      await subscriptions.create(request);

      expect(mocks.prisma.priceAlert.create).not.toHaveBeenCalled();
      expect(mocks.mailer.sendConfirmationEmail).not.toHaveBeenCalled();
    });

    it('activates an alert with a valid token', async () => {
      mocks.prisma.priceAlert.findUnique.mockResolvedValue({
        ...baseAlert,
        confirmedAt: null,
      });

      await subscriptions.confirm(tokens.sign(10, 'confirm'));

      expect(mocks.prisma.priceAlert.update).toHaveBeenCalledTimes(1);
    });

    it('rejects a forged token', async () => {
      await expect(
        subscriptions.confirm('confirm.10.0.forged'),
      ).rejects.toThrow('Invalid or expired link');
      await expect(
        subscriptions.unsubscribe('unsubscribe.10.0.x'),
      ).rejects.toThrow('Invalid link');
      expect(mocks.prisma.priceAlert.deleteMany).not.toHaveBeenCalled();
    });

    it('removes every alert of the mailbox', async () => {
      mocks.prisma.priceAlert.findUnique.mockResolvedValue(baseAlert);
      mocks.prisma.priceAlert.findMany.mockResolvedValue([baseAlert]);

      await subscriptions.unsubscribe(tokens.sign(10, 'unsubscribe'));

      expect(mocks.prisma.priceAlert.deleteMany).toHaveBeenCalledWith({
        where: { emailKey: 'buyer@example.com' },
      });
    });

    it('does not repeat an e-mail to the same mailbox', async () => {
      givenAlert({ targetPrice: 1900 });
      mocks.prisma.offer.findMany.mockResolvedValue(offers(1850, 2000));
      mocks.prisma.priceAlert.findFirst.mockResolvedValue({ id: 11 });

      expect((await evaluation.checkAlerts()).triggeredCount).toBe(0);
    });
  });

  describe('concurrency', () => {
    beforeEach(() => {
      givenAlert({ targetPrice: 1900 });
      mocks.prisma.offer.findMany.mockResolvedValue(offers(1850, 2000));
    });

    it('does not send when another run claimed the alert', async () => {
      mocks.prisma.priceAlert.updateMany.mockResolvedValue({ count: 0 });

      expect((await evaluation.checkAlerts()).triggeredCount).toBe(0);
      expect(mocks.mailer.sendPriceAlertEmail).not.toHaveBeenCalled();
    });

    it('releases the claim when sending fails', async () => {
      mocks.mailer.sendPriceAlertEmail.mockResolvedValue({ success: false });

      expect((await evaluation.checkAlerts()).notificationsSent).toBe(0);
      expect(mocks.prisma.priceAlert.updateMany).toHaveBeenLastCalledWith({
        where: { id: 10 },
        data: { lastNotifiedAt: null },
      });
    });
  });

  describe('general alerts', () => {
    it('notifies with the name of the product that dropped', async () => {
      givenAlert({ productId: null, productName: 'DealPulse watchlist' });
      mocks.prisma.product.findMany.mockResolvedValue([
        { name: 'Stable', offers: offers(100, 100) },
        { name: 'Dell XPS 13', offers: offers(1100, 1200) },
      ]);

      const check = await evaluation.checkAlerts();

      expect(check.notificationsSent).toBe(1);
      expect(check.triggeredAlerts[0].productName).toBe('Dell XPS 13');
    });

    it('does not notify when no price dropped', async () => {
      givenAlert({ productId: null });
      mocks.prisma.product.findMany.mockResolvedValue([
        { name: 'Stable', offers: offers(100, 100) },
      ]);

      expect((await evaluation.checkAlerts([1])).triggeredCount).toBe(0);
    });
  });
});
