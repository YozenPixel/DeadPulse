import 'reflect-metadata';
import { validateEnvironment } from './env.validation';

const production = {
  NODE_ENV: 'production',
  ADMIN_API_KEY: 'k'.repeat(32),
  CORS_ORIGIN: 'https://app.example.com',
};

describe('validateEnvironment', () => {
  it('accepts a complete production configuration', () => {
    expect(() => validateEnvironment(production)).not.toThrow();
  });

  it.each([
    ['ADMIN_API_KEY', undefined],
    ['CORS_ORIGIN', undefined],
    ['CORS_ORIGIN', '*'],
    ['ALLOW_OPEN_ADMIN', 'true'],
  ])('refuses production with %s = %s', (key, value) => {
    expect(() => validateEnvironment({ ...production, [key]: value })).toThrow(
      key,
    );
  });

  it('keeps the key optional in development', () => {
    expect(() => validateEnvironment({})).not.toThrow();
  });
});
