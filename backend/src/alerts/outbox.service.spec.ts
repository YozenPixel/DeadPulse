import { OutboxService } from './outbox.service';
import { MailerService } from './mailer.service';
import { AlertTokenService } from './alert-token.service';
import { PrismaService } from '../prisma/prisma.service';

const queued = (attempts = 0) => ({
  id: 5,
  kind: 'PRICE_ALERT',
  alertId: 10,
  payload: {
    productName: 'Phone',
    currentPrice: 90,
    targetPrice: 100,
    previousNotifiedAt: null,
  },
  attempts,
  nextAttemptAt: new Date(0),
  createdAt: new Date(0),
  alert: { email: 'buyer@example.com', emailKey: 'buyer@example.com' },
});

describe('OutboxService', () => {
  const prisma = {
    $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
      run(prisma),
    ),
    outboxEmail: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    $executeRaw: jest.fn(),
    notificationLog: { create: jest.fn() },
    priceAlert: { updateMany: jest.fn() },
  };
  const mailer = { sendPriceAlertEmail: jest.fn() };
  const outbox = new OutboxService(
    prisma as unknown as PrismaService,
    mailer as unknown as MailerService,
    new AlertTokenService(),
  );
  const logged = (status: string) => ({
    data: expect.objectContaining({
      alertId: 10,
      email: 'buyer@example.com',
      status,
    }) as unknown,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.outboxEmail.findMany.mockResolvedValue([queued()]);
    prisma.outboxEmail.updateMany.mockResolvedValue({ count: 1 });
    prisma.outboxEmail.deleteMany.mockResolvedValue({ count: 1 });
    mailer.sendPriceAlertEmail.mockResolvedValue({
      success: true,
      subject: 'Subject',
    });
  });

  it('sends a due e-mail, records it and removes it', async () => {
    await outbox.deliverDue();

    expect(mailer.sendPriceAlertEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'buyer@example.com',
        currentPrice: 90,
        unsubscribeUrl: expect.stringContaining('token=') as unknown,
      }),
    );
    expect(prisma.outboxEmail.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.notificationLog.create).toHaveBeenCalledWith(logged('SENT'));
  });

  it('leaves an e-mail leased by another instance', async () => {
    prisma.outboxEmail.updateMany.mockResolvedValue({ count: 0 });

    await outbox.deliverDue();

    expect(mailer.sendPriceAlertEmail).not.toHaveBeenCalled();
  });

  it.each([
    () => Promise.reject(new Error('provider down')),
    () => Promise.resolve({ success: false }),
  ])('keeps an e-mail that could not be sent', async (answer) => {
    mailer.sendPriceAlertEmail.mockImplementation(answer);

    await outbox.deliverDue();

    expect(prisma.outboxEmail.deleteMany).not.toHaveBeenCalled();
    expect(prisma.outboxEmail.updateMany).toHaveBeenLastCalledWith({
      where: { id: 5 },
      data: { attempts: 1, nextAttemptAt: expect.any(Date) as unknown },
    });
  });

  it('gives up after the last attempt and records the failure', async () => {
    prisma.outboxEmail.findMany.mockResolvedValue([queued(4)]);
    mailer.sendPriceAlertEmail.mockRejectedValue(new Error('refused'));

    await outbox.deliverDue();

    expect(prisma.outboxEmail.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.notificationLog.create).toHaveBeenCalledWith(
      logged('FAILED'),
    );
    // Released: a later evaluation may notify again
    expect(prisma.priceAlert.updateMany).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { lastNotifiedAt: null },
    });
  });

  it('stops after the e-mail in progress when the API shuts down', async () => {
    const stopped = new OutboxService(
      prisma as unknown as PrismaService,
      mailer as unknown as MailerService,
      new AlertTokenService(),
    );
    prisma.outboxEmail.findMany.mockResolvedValue([queued(), queued()]);
    let shutdown: Promise<void> | undefined;
    mailer.sendPriceAlertEmail.mockImplementation(() => {
      shutdown = stopped.onModuleDestroy();
      return Promise.resolve({ success: true, subject: 'Subject' });
    });

    await stopped.deliverDue();
    await shutdown;

    expect(mailer.sendPriceAlertEmail).toHaveBeenCalledTimes(1);
  });

  it('records nothing when the owner unsubscribed meanwhile', async () => {
    prisma.outboxEmail.deleteMany.mockResolvedValue({ count: 0 });

    await outbox.deliverDue();

    expect(prisma.notificationLog.create).not.toHaveBeenCalled();
  });
});
