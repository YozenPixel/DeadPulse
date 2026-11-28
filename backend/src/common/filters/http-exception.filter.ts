import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { redactEmails, redactUrl } from '../utils/sanitize';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Express middleware errors (e.g. malformed JSON) carry a 4xx statusCode
    const rawStatus = (exception as { statusCode?: unknown } | null)
      ?.statusCode;
    const clientStatus =
      typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 500
        ? rawStatus
        : undefined;

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : (clientStatus ?? HttpStatus.INTERNAL_SERVER_ERROR);

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null
    ) {
      const respObj = exceptionResponse as {
        message?: string | string[];
        error?: string;
      };
      message = respObj.message || message;
      error = respObj.error || error;
    } else if (clientStatus && exception instanceof Error) {
      // Parser messages quote the body, which may hold personal data
      message =
        clientStatus === 413
          ? 'Request body too large'
          : 'Invalid request body';
      error = 'Bad Request';
    }

    if (typeof message === 'string') message = redactEmails(message);
    const safeUrl = redactUrl(request.url);

    const errorPayload = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: safeUrl,
      method: request.method,
      message,
      error,
    };

    if (status >= 500) {
      // Internal details are logged, never returned to the client
      const detail =
        exception instanceof Error ? exception.message : String(message);
      this.logger.error(
        `[${request.method}] ${safeUrl} - Status ${status} - Error: ${redactEmails(detail)}`,
        exception instanceof Error
          ? redactEmails(exception.stack ?? '')
          : undefined,
      );
    } else {
      this.logger.warn(
        `[${request.method}] ${safeUrl} - Status ${status} - Message: ${JSON.stringify(message)}`,
      );
    }

    response.status(status).json(errorPayload);
  }
}
