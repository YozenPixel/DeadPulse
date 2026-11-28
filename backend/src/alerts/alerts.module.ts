import { Module } from '@nestjs/common';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { MailerService } from './mailer.service';
import { AlertTokenService } from './alert-token.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AlertsController],
  providers: [AlertsService, MailerService, AlertTokenService],
  exports: [AlertsService, MailerService],
})
export class AlertsModule {}
