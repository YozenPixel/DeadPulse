import { ValidationPipe } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import {
  Environment,
  EnvironmentVariables,
} from './common/config/env.validation';

const DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function requireJson(req: Request, res: Response, next: NextFunction) {
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (SAFE_METHODS.has(req.method) || type === 'application/json') {
    return next();
  }

  res.status(415).json({
    statusCode: 415,
    message: 'Content-Type must be application/json',
    error: 'Unsupported Media Type',
  });
}

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** `undefined` means any Host header is accepted. */
function allowedHosts(env: EnvironmentVariables): string[] | undefined {
  if (env.ALLOWED_HOSTS) {
    return env.ALLOWED_HOSTS.split(',').map((h) => h.trim().toLowerCase());
  }
  const local =
    !env.HOST || ['localhost', '127.0.0.1', '::1'].includes(env.HOST);
  return env.NODE_ENV !== Environment.Production && local
    ? LOOPBACK_HOSTS
    : undefined;
}

/** Blocks DNS rebinding: a foreign domain resolving to this server. */
function requireHost(hosts: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Drop the port; IPv6 names keep their brackets
    const name = req.headers.host?.toLowerCase().replace(/:\d+$/, '');
    if (name && hosts.includes(name)) return next();

    res.status(421).json({
      statusCode: 421,
      message: 'Unknown Host header',
      error: 'Misdirected Request',
    });
  };
}

/** Parser errors quote the body, which may hold personal data: replace them. */
function rejectBadBody(
  error: { status?: number },
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  const status = error.status;
  if (!status || status >= 500) return next(error);

  res.status(status).json({
    statusCode: status,
    message: status === 413 ? 'Request body too large' : 'Invalid request body',
    error: 'Bad Request',
  });
}

/** HTTP hardening, applied identically by the server and the e2e tests. */
export function configureApp(
  app: NestExpressApplication,
  env: EnvironmentVariables,
) {
  // Without this, every client behind a proxy shares one rate limit
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);

  const hosts = allowedHosts(env);
  if (hosts) app.use(requireHost(hosts));

  // The API only serves JSON: nothing may be loaded or framed
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
    }),
  );

  const allowedOrigins = env.CORS_ORIGIN
    ? env.CORS_ORIGIN.split(',').map((o) => o.trim())
    : DEV_ORIGINS;

  // No cookies are used, so credentials stay disabled
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'x-api-key'],
    credentials: false,
  });

  // A cross-site HTML form cannot send JSON, and a cross-site script that does
  // is stopped by the CORS preflight
  app.use(requireJson);
  app.useBodyParser('json', { limit: '100kb' });
  app.use(rejectBadBody);

  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  // Strict request validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
