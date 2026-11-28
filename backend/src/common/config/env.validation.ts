import { plainToInstance, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export class EnvironmentVariables {
  @IsEnum(Environment)
  @IsOptional()
  NODE_ENV: Environment = Environment.Development;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  PORT: number = 4000;

  @IsString()
  @IsOptional()
  DATABASE_URL: string =
    'postgresql://user:password@localhost:5432/dealpulse?schema=public';

  @IsString()
  @IsOptional()
  CORS_ORIGIN?: string;

  @IsString()
  @MinLength(16)
  @IsOptional()
  ADMIN_API_KEY?: string;

  /** Local development only: opens admin routes when no key is set. */
  @IsIn(['true', 'false'])
  @IsOptional()
  ALLOW_OPEN_ADMIN?: string;

  /** Host names the API answers to (comma separated, without port). */
  @IsString()
  @IsOptional()
  ALLOWED_HOSTS?: string;

  /** Signs the confirmation and unsubscribe links. */
  @IsString()
  @MinLength(32)
  @IsOptional()
  ALERT_TOKEN_SECRET?: string;

  /** Base URL of the frontend, used in those links. */
  @IsString()
  @IsOptional()
  FRONTEND_URL?: string;

  /** Listening address. Defaults to loopback outside production. */
  @IsString()
  @IsOptional()
  HOST?: string;

  /** Number of reverse proxies in front of the API (for client IPs). */
  @IsInt()
  @Min(0)
  @Max(10)
  @IsOptional()
  @Type(() => Number)
  TRUST_PROXY?: number;
}

/** Rules that make production fail closed instead of starting unprotected. */
function productionErrors(env: EnvironmentVariables): string[] {
  if (env.NODE_ENV !== Environment.Production) return [];
  const errors: string[] = [];
  if (env.ALLOW_OPEN_ADMIN === 'true') {
    errors.push('  - ALLOW_OPEN_ADMIN: forbidden in production');
  }
  for (const name of ['ALERT_TOKEN_SECRET', 'FRONTEND_URL'] as const) {
    if (!env[name]) errors.push(`  - ${name}: required in production`);
  }
  if (!env.ADMIN_API_KEY) {
    errors.push('  - ADMIN_API_KEY: required in production');
  }
  if (!env.CORS_ORIGIN || env.CORS_ORIGIN.includes('*')) {
    errors.push(
      '  - CORS_ORIGIN: list the exact frontend origins in production',
    );
  }
  return errors;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  const messages = errors.map((err) => {
    const constraints = Object.values(err.constraints || {}).join(', ');
    return `  - ${err.property}: ${constraints} (check the value of ${err.property})`;
  });
  messages.push(...productionErrors(validatedConfig));

  if (messages.length > 0) {
    throw new Error(
      `\n❌ Configuration validation failed on startup:\n${messages.join('\n')}\nPlease check your .env file.\n`,
    );
  }

  return validatedConfig;
}
