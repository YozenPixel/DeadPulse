import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Health check: proves the server answers. It does not query the database. */
  @Get('ping')
  ping(): string {
    return 'pong';
  }
}
