import { plainToInstance, Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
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

  /** Listening address. Defaults to loopback outside production. */
  @IsString()
  @IsOptional()
  HOST?: string;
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

  if (errors.length > 0) {
    const formattedErrors = errors
      .map((err) => {
        const constraints = Object.values(err.constraints || {}).join(', ');
        return `  - ${err.property}: ${constraints} (check the value of ${err.property})`;
      })
      .join('\n');

    throw new Error(
      `\n❌ Configuration validation failed on startup:\n${formattedErrors}\nPlease check your .env file.\n`,
    );
  }

  return validatedConfig;
}
