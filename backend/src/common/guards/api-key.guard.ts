import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { Request } from 'express';

/**
 * Protects administrative routes with the `x-api-key` header.
 * Without ADMIN_API_KEY access is refused, unless ALLOW_OPEN_ADMIN=true
 * outside production.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.ADMIN_API_KEY;
    if (!expected) {
      if (
        process.env.ALLOW_OPEN_ADMIN === 'true' &&
        process.env.NODE_ENV !== 'production'
      ) {
        return true;
      }
      throw new UnauthorizedException('ADMIN_API_KEY is not configured');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const provided = Buffer.from(String(request.headers['x-api-key'] ?? ''));
    const wanted = Buffer.from(expected);

    if (
      provided.length !== wanted.length ||
      !timingSafeEqual(provided, wanted)
    ) {
      throw new UnauthorizedException('Invalid or missing API key');
    }
    return true;
  }
}
