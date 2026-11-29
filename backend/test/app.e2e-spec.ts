import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { validateEnvironment } from './../src/common/config/env.validation';
import { PrismaService } from './../src/prisma/prisma.service';

const KEY = 'e2e-test-key-0123456789';
const ORIGIN = 'http://localhost:3000';

const prisma = {
  $executeRaw: jest.fn(),
  $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
    run(prisma),
  ),
  product: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  outboxEmail: { create: jest.fn(), findMany: jest.fn() },
  priceAlert: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    deleteMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

describe('API security (e2e)', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());
  const alert = {
    email: 'Victim@Example.com',
    productId: '1',
    productName: 'Click http://evil.test',
  };

  beforeAll(async () => {
    process.env.ADMIN_API_KEY = KEY;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    configureApp(app, validateEnvironment({ CORS_ORIGIN: ORIGIN }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.product.findUnique.mockResolvedValue({ name: 'Real name' });
    prisma.priceAlert.findFirst.mockResolvedValue(null);
    prisma.priceAlert.count.mockResolvedValue(0);
    prisma.priceAlert.create.mockResolvedValue({
      id: 1,
      email: 'victim@example.com',
    });
  });

  it('answers the health check', async () => {
    await http().get('/ping').expect(200).expect('pong');
  });

  it('sends hardening headers', async () => {
    const res = await http().get('/ping').expect(200);
    expect(res.headers['content-security-policy']).toContain(
      "default-src 'none'",
    );
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('grants CORS to the listed origin only', async () => {
    const ok = await http().get('/ping').set('Origin', ORIGIN);
    const ko = await http().get('/ping').set('Origin', 'http://evil.test');
    expect(ok.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(ko.headers['access-control-allow-origin']).toBeUndefined();
  });

  it.each([
    '/products?search=a&search=b',
    `/products?search=${'a'.repeat(101)}`,
    '/products?page=99999999999',
    '/products?unknown=1',
    '/products/99999999999',
    '/products/abc',
  ])('answers 400 to %s', async (url) => {
    await http().get(url).expect(400);
  });

  it('protects admin routes and hides the e-mail in errors', async () => {
    const res = await http().get('/alerts?email=a@b.com').expect(401);
    expect(JSON.stringify(res.body)).not.toContain('a@b.com');
    await http()
      .get('/alerts?email=a&email=b')
      .set('x-api-key', KEY)
      .expect(400);
  });

  it('limits the size of an ingestion batch', async () => {
    const items = Array.from({ length: 501 }, () => ({}));
    const res = await http()
      .post('/products/ingest')
      .set('x-api-key', KEY)
      .send(items)
      .expect(400);
    expect(JSON.stringify(res.body)).toContain('At most 500');
  });

  it('rejects HTML form posts', async () => {
    await http()
      .post('/alerts')
      .set('Origin', 'http://evil.test')
      .type('form')
      .send('email=a%40b.com&productId=1')
      .expect(415);
    await http().post('/alerts/check').set('x-api-key', KEY).expect(415);
    expect(prisma.priceAlert.create).not.toHaveBeenCalled();
  });

  it.each(['/products?search=%00', '/products?category=%00'])(
    'does not pass a null byte to the database: %s',
    async (url) => {
      prisma.product.count.mockResolvedValue(0);
      prisma.product.findMany.mockResolvedValue([]);
      await http().get(url).expect(200);
      expect(JSON.stringify(prisma.product.count.mock.calls)).not.toContain(
        'u0000',
      );
    },
  );

  it.each([
    { price: 1e-320 },
    { date: '2026-W01' },
    { date: '20260101' },
    { date: '2026-02-30' },
    { date: '9999-12-31' },
    { currency: 'USD' },
    { url: 'javascript:alert(1)' },
    { url: 'file:///etc/passwd' },
    { merchant: '' },
  ])('rejects the ingested value %o', async (bad) => {
    const item = { sku: 'a', name: 'a', price: 1, ...bad };
    await http()
      .post('/products/ingest')
      .set('x-api-key', KEY)
      .send([item])
      .expect(400);
  });

  it('refuses an unknown Host header (DNS rebinding)', async () => {
    await http().get('/ping').set('Host', 'rebind.evil.test').expect(421);
    await http().get('/ping').set('Host', 'localhost:4000').expect(200);
  });

  it('does not echo addresses or request bodies', async () => {
    const missing = await http().get('/nothing/leak@example.com').expect(404);
    const broken = await http()
      .post('/alerts/check')
      .set('Content-Type', 'application/json')
      .send('{"email": leak@example.com}')
      .expect(400);
    for (const res of [missing, broken]) {
      expect(JSON.stringify(res.body)).not.toContain('leak');
    }
  });

  it('refuses forged confirmation and unsubscribe links', async () => {
    for (const action of ['confirm', 'unsubscribe']) {
      await http()
        .post(`/alerts/${action}`)
        .send({ token: `${action}.1.0.forged-signature` })
        .expect(400);
      await http().post(`/alerts/${action}`).send({}).expect(400);
    }
    expect(prisma.priceAlert.deleteMany).not.toHaveBeenCalled();
    expect(prisma.priceAlert.update).not.toHaveBeenCalled();
  });

  it('refuses quoted e-mail addresses', async () => {
    await http()
      .post('/alerts/check')
      .set('x-api-key', KEY)
      .send({ unknown: 1 })
      .expect(400);
    await http()
      .get('/alerts?email=%22%3Cimg%3E%22%40example.com&page=0')
      .set('x-api-key', KEY)
      .expect(400);
  });

  // Alert creation is limited to 5 requests per minute: keep this test last
  it('hardens public alert creation', async () => {
    const created = await http().post('/alerts').send(alert).expect(201);
    expect(created.body).toEqual({
      ok: true,
      message: 'Check your inbox to confirm your alert.',
    });
    expect(prisma.priceAlert.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'victim@example.com',
        productName: 'Real name',
      }) as unknown,
    });

    prisma.priceAlert.create.mockClear();
    prisma.priceAlert.findFirst.mockResolvedValueOnce({
      id: 1,
      confirmedAt: new Date(),
    });
    const duplicate = await http().post('/alerts').send(alert).expect(201);
    prisma.priceAlert.count.mockResolvedValueOnce(20);
    const overQuota = await http().post('/alerts').send(alert).expect(201);
    expect(duplicate.body).toEqual(created.body);
    expect(overQuota.body).toEqual(created.body);
    expect(prisma.priceAlert.create).not.toHaveBeenCalled();

    prisma.product.findUnique.mockResolvedValueOnce(null);
    await http().post('/alerts').send(alert).expect(404);
    await http()
      .post('/alerts')
      .send({ ...alert, email: 'x' })
      .expect(400);
    await http().post('/alerts').send(alert).expect(429);
  });
});
