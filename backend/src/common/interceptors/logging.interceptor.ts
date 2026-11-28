import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { redactEmails } from '../utils/sanitize';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    const { method } = req;
    const url = redactEmails(req.url);
    const now = Date.now();

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - now;
        const statusCode = res.statusCode;

        if (duration > 500) {
          this.logger.warn(
            `[SLOW QUERY] ${method} ${url} ${statusCode} +${duration}ms`,
          );
        } else {
          this.logger.log(`${method} ${url} ${statusCode} +${duration}ms`);
        }
      }),
    );
  }
}
