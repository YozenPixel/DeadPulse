import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeyGuard } from './api-key.guard';

const context = (key?: string) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ headers: { 'x-api-key': key } }),
    }),
  }) as unknown as ExecutionContext;

describe('ApiKeyGuard', () => {
  const guard = new ApiKeyGuard();
  const initial = { ...process.env };

  beforeEach(() => {
    delete process.env.ADMIN_API_KEY;
    delete process.env.ALLOW_OPEN_ADMIN;
  });

  afterAll(() => {
    process.env = initial;
  });

  it('refuses access when no key is configured', () => {
    expect(() => guard.canActivate(context())).toThrow(UnauthorizedException);
  });

  it('opens only on explicit opt-in outside production', () => {
    process.env.ALLOW_OPEN_ADMIN = 'true';
    expect(guard.canActivate(context())).toBe(true);
    process.env.NODE_ENV = 'production';
    expect(() => guard.canActivate(context())).toThrow(UnauthorizedException);
  });

  it('accepts the configured key only', () => {
    process.env.ADMIN_API_KEY = 'k'.repeat(32);
    expect(guard.canActivate(context('k'.repeat(32)))).toBe(true);
    expect(() => guard.canActivate(context('x'.repeat(32)))).toThrow(
      UnauthorizedException,
    );
  });
});
