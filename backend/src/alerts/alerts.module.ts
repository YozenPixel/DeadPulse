import { Module } from '@nestjs/common';
import { AlertsController } from './alerts.controller';
import { AlertEvaluationService } from './alert-evaluation.service';
import { AlertHistoryService } from './alert-history.service';
import { AlertSubscriptionService } from './alert-subscription.service';
import { MailerService } from './mailer.service';
import { AlertTokenService } from './alert-token.service';

@Module({
  controllers: [AlertsController],
  providers: [
    AlertSubscriptionService,
    AlertEvaluationService,
    AlertHistoryService,
    MailerService,
    AlertTokenService,
  ],
  exports: [AlertEvaluationService],
})
export class AlertsModule {}
