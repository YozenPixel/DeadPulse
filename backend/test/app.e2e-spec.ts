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
  product: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  priceAlert: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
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
    app = moduleRef.createNestApplication<NestExpressApplication>();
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
    prisma.priceAlert.create.mockResolvedValue({ id: 1 });
  });

  it('sends hardening headers', async () => {
    const res = await http().get('/').expect(200);
    expect(res.headers['content-security-policy']).toContain(
      "default-src 'none'",
    );
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('grants CORS to the listed origin only', async () => {
    const ok = await http().get('/').set('Origin', ORIGIN);
    const ko = await http().get('/').set('Origin', 'http://evil.test');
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

  // Alert creation is limited to 5 requests per minute: keep this test last
  it('hardens public alert creation', async () => {
    const created = await http().post('/alerts').send(alert).expect(201);
    expect(created.body).toEqual({
      ok: true,
      message: 'Price alert registered successfully.',
    });
    expect(prisma.priceAlert.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'victim@example.com',
        productName: 'Real name',
      }) as unknown,
    });

    prisma.priceAlert.create.mockClear();
    prisma.priceAlert.findFirst.mockResolvedValueOnce({ id: 1 });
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
