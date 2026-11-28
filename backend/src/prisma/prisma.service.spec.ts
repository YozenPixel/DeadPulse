import { PrismaService } from './prisma.service';

describe('PrismaService privileges', () => {
  const initial = process.env.NODE_ENV;
  const withRole = (rolsuper: boolean) => {
    const service = new PrismaService();
    Object.defineProperty(service, '$queryRaw', {
      value: jest.fn().mockResolvedValue([{ rolsuper }]),
    });
    return service;
  };

  afterEach(() => {
    process.env.NODE_ENV = initial;
  });

  it('refuses a superuser in production', async () => {
    process.env.NODE_ENV = 'production';
    await expect(withRole(true).assertLimitedRole()).rejects.toThrow(
      'superuser',
    );
    await expect(withRole(false).assertLimitedRole()).resolves.toBeUndefined();
  });

  it('only warns in development', async () => {
    process.env.NODE_ENV = 'development';
    await expect(withRole(true).assertLimitedRole()).resolves.toBeUndefined();
  });
});
