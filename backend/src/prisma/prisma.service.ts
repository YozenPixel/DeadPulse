import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
  }

  async onModuleInit() {
    await this.$connect();
    await this.assertLimitedRole();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /** A superuser connection turns any API flaw into a server takeover. */
  async assertLimitedRole() {
    let rows: Array<{ rolsuper: boolean }>;
    try {
      rows = await this.$queryRaw`
        SELECT rolsuper FROM pg_roles WHERE rolname = current_user`;
    } catch {
      return; // Unreachable database: the first query will report it
    }
    if (!rows[0]?.rolsuper) return;

    const message =
      'DATABASE_URL uses a PostgreSQL superuser: create a dedicated role (backend/scripts/create-db-role.sql)';
    if (process.env.NODE_ENV === 'production') throw new Error(message);
    new Logger(PrismaService.name).warn(message);
  }
}
