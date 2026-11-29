import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { validateEnvironment } from './../src/common/config/env.validation';
import { PrismaService } from './../src/prisma/prisma.service';
import { MailerService } from './../src/alerts/mailer.service';
import { OutboxService } from './../src/alerts/outbox.service';
import { AlertTokenService } from './../src/alerts/alert-token.service';

const KEY = 'db-test-key-0123456789';

/** Every table is emptied: only a database dedicated to tests is accepted. */
function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith('_test')) {
    throw new Error(
      'TEST_DATABASE_URL must name a database ending in "_test" (it is emptied)',
    );
  }
  return url;
}

const tokenOf = (link: string) => new URL(link).searchParams.get('token');

describe('API on a real PostgreSQL', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const confirmationLinks: string[] = [];
  const http = () => request(app.getHttpServer());
  const admin = (path: string) => http().post(path).set('x-api-key', KEY);

  beforeAll(async () => {
    const url = testDatabaseUrl();
    process.env.DATABASE_URL = url;
    process.env.ADMIN_API_KEY = KEY;
    execSync('npx prisma migrate deploy', {
      cwd: join(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    configureApp(app, validateEnvironment({}));
    await app.init();
    prisma = app.get(PrismaService);

    jest
      .spyOn(app.get(MailerService), 'sendConfirmationEmail')
      .mockImplementation(({ confirmUrl }) => {
        confirmationLinks.push(confirmUrl);
        return Promise.resolve();
      });

    await prisma.$executeRawUnsafe(`
      DO $$ DECLARE t text; BEGIN
        FOR t IN SELECT tablename FROM pg_tables
          WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
        LOOP EXECUTE format('TRUNCATE TABLE %I RESTART IDENTITY CASCADE', t);
        END LOOP;
      END $$`);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('ingests prices and serves the product', async () => {
    await admin('/products/ingest')
      .send([
        { sku: 'laptops-A', name: 'Laptop A', price: 120, date: '2026-01-01' },
        { sku: 'laptops-A', name: 'Laptop A', price: 100, date: '2026-02-01' },
      ])
      .expect(201);

    const response = await http().get('/products?search=laptop').expect(200);
    const body = response.body as { products: unknown[] };
    expect(body.products).toHaveLength(1);
    expect(body.products[0]).toMatchObject({
      name: 'Laptop A',
      category: 'Laptops',
      price: 100,
      trend: -17,
    });
  });

  it('shows the lowest price among the merchants of a product', async () => {
    const reading = { sku: 'phones-B', name: 'Phone B', category: 'Mobiles' };
    await admin('/products/ingest')
      .send([
        { ...reading, merchant: 'first', price: 500, date: '2026-03-01' },
        {
          ...reading,
          merchant: 'second',
          url: 'https://shop.example/phone-b',
          price: 450,
          date: '2026-03-02',
        },
        { ...reading, merchant: 'first', price: 480, date: '2026-03-03' },
      ])
      .expect(201);

    const response = await http().get('/products?category=mobiles').expect(200);
    expect(response.body).toMatchObject({
      products: [{ name: 'Phone B', category: 'Mobiles', price: 450 }],
    });
    const offers = await prisma.offer.findMany({
      where: { product: { sku: 'phones-B' } },
      orderBy: { merchant: 'asc' },
    });
    expect(offers.map(({ merchant, url }) => [merchant, url])).toEqual([
      ['first', null],
      ['second', 'https://shop.example/phone-b'],
    ]);
  });

  it('adds nothing when a batch is replayed, even concurrently', async () => {
    const reading = { sku: 'misc-C', name: 'Item C', date: '2026-04-01' };
    const send = (price: number) =>
      admin('/products/ingest')
        .send([{ ...reading, price }])
        .expect(201);

    await Promise.all([send(10), send(10), send(10)]);
    await send(11);

    const prices = await prisma.priceHistory.findMany({
      where: { offer: { product: { sku: 'misc-C' } } },
    });
    expect(prices.map(({ price }) => Number(price))).toEqual([11]);
  });

  it('accepts concurrent batches listing products in opposite orders', async () => {
    const batch = Array.from({ length: 40 }, (_, i) => ({
      sku: `lock-${i}`,
      name: `Lock ${i}`,
      price: 10,
      date: '2026-06-01',
    }));
    const send = (items: typeof batch) =>
      admin('/products/ingest').send(items).expect(201);
    await send(batch);

    for (let round = 0; round < 3; round++) {
      await Promise.all([send(batch), send([...batch].reverse())]);
    }
    await prisma.product.updateMany({
      where: { sku: { startsWith: 'lock-' } },
      data: { name: 'Lock' },
    });
  }, 30_000);

  it('gives the unnamed history to the first named merchant', async () => {
    const reading = { sku: 'misc-F', name: 'Item F' };
    await admin('/products/ingest')
      .send([{ ...reading, price: 80, date: '2026-05-01' }])
      .expect(201);
    await admin('/products/ingest')
      .send([
        { ...reading, merchant: 'shop', price: 100, date: '2026-05-02' },
        { ...reading, merchant: 'other', price: 120, date: '2026-05-03' },
      ])
      .expect(201);

    const product = await prisma.product.findUniqueOrThrow({
      where: { sku: 'misc-F' },
      include: { offers: { orderBy: { merchant: 'asc' } } },
    });
    expect(product.offers.map(({ merchant }) => merchant)).toEqual([
      'other',
      'shop',
    ]);
    const response = await http().get(`/products/${product.id}`).expect(200);
    expect(response.body).toMatchObject({ price: 100 });
  });

  it('searches by name or category, page by page', async () => {
    const response = await http()
      .get('/products?search=mobil&limit=1&page=1')
      .expect(200);

    expect(response.body).toMatchObject({
      products: [{ name: 'Phone B' }],
      pagination: { total: 1, totalPages: 1 },
    });
  });

  it('returns the newest points only', async () => {
    const start = Date.UTC(2025, 0, 1);
    await admin('/products/ingest')
      .send(
        Array.from({ length: 70 }, (_, day) => ({
          sku: 'misc-D',
          name: 'Item D',
          price: day + 1,
          date: new Date(start + day * 86_400_000).toISOString(),
        })),
      )
      .expect(201);
    const { id } = await prisma.product.findUniqueOrThrow({
      where: { sku: 'misc-D' },
    });
    const history = async (path: string) => {
      const response = await http().get(path).expect(200);
      const body = response.body as {
        priceHistory?: unknown[];
        products?: Array<{ priceHistory: Array<{ price: number }> }>;
      };
      return body;
    };

    const list = await history('/products?search=Item%20D');
    expect(list.products?.[0].priceHistory).toHaveLength(60);
    expect(list.products?.[0].priceHistory[0].price).toBe(11);
    expect((await history(`/products/${id}`)).priceHistory).toHaveLength(70);
  });

  it('tells general subscribers about the newest drop', async () => {
    await http()
      .post('/alerts')
      .send({ email: 'watcher@example.com', productId: 'general' })
      .expect(201);
    await app.get(OutboxService).deliverDue();
    const token = tokenOf(confirmationLinks.pop()!);
    await http().post('/alerts/confirm').send({ token }).expect(200);

    const reading = { sku: 'misc-E', name: 'Item E' };
    await admin('/products/ingest')
      .send([{ ...reading, price: 20, date: '2026-01-01' }])
      .expect(201);
    const ingestion = await admin('/products/ingest')
      .send([{ ...reading, price: 15 }])
      .expect(201);

    expect(ingestion.body).toMatchObject({ alertsTriggered: 1 });
    const queued = await prisma.outboxEmail.findFirstOrThrow();
    expect(queued.payload).toMatchObject({ productName: 'Item E' });
    await prisma.priceAlert.deleteMany();
    expect(await prisma.outboxEmail.count()).toBe(0);
  });

  it('follows an alert from the request to the unsubscription', async () => {
    const product = await prisma.product.findUniqueOrThrow({
      where: { sku: 'laptops-A' },
    });
    await http()
      .post('/alerts')
      .send({
        email: 'buyer@example.com',
        productId: String(product.id),
        targetPrice: 90,
      })
      .expect(201);
    // The request only queued the e-mail
    expect(confirmationLinks).toHaveLength(0);
    await app.get(OutboxService).deliverDue();
    const token = tokenOf(confirmationLinks[0]);
    await http().post('/alerts/confirm').send({ token }).expect(200);

    await admin(`/products/${product.id}/prices`)
      .send({ price: 80 })
      .expect(201);

    await app.get(OutboxService).deliverDue();
    expect(await prisma.outboxEmail.count()).toBe(0);

    const history = await http()
      .get('/alerts/history')
      .set('x-api-key', KEY)
      .expect(200);
    expect(history.body).toHaveLength(1);

    const { id } = await prisma.priceAlert.findFirstOrThrow();
    const unsubscribe = app.get(AlertTokenService).sign(id, 'unsubscribe');
    await http()
      .post('/alerts/unsubscribe')
      .send({ token: unsubscribe })
      .expect(200);
    expect(await prisma.priceAlert.count()).toBe(0);
    expect(await prisma.notificationLog.count()).toBe(0);
  });
});
