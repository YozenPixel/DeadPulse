import { Module } from '@nestjs/common';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { MailerService } from './mailer.service';
import { AlertTokenService } from './alert-token.service';

@Module({
  controllers: [AlertsController],
  providers: [AlertsService, MailerService, AlertTokenService],
  exports: [AlertsService],
})
export class AlertsModule {}
