import { Injectable, Logger } from '@nestjs/common';
import { maskEmail, stripControlChars } from '../common/utils/sanitize';

export interface SendAlertEmailParams {
  email: string;
  productName: string;
  currentPrice: number;
  targetPrice?: number | null;
  currency?: string;
}

export interface EmailDispatchResult {
  success: boolean;
  messageId: string;
  recipient: string;
  subject: string;
  timestamp: string;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  sendPriceAlertEmail(
    params: SendAlertEmailParams,
  ): Promise<EmailDispatchResult> {
    const currency = params.currency ?? 'EUR';
    const formattedPrice = `${params.currentPrice.toFixed(2)} ${currency}`;
    const targetPriceStr = params.targetPrice
      ? ` (Seuil fixé : ${Number(params.targetPrice).toFixed(2)} ${currency})`
      : '';

    const productName = stripControlChars(params.productName);
    const subject = `[DealPulse] Baisse de prix détectée : ${productName} à ${formattedPrice} !`;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const messageContent = [
      `Bonjour,`,
      ``,
      `Bonne nouvelle ! Le prix de l'article "${productName}" que vous surveillez est désormais de ${formattedPrice}${targetPriceStr}.`,
      ``,
      `Consultez DealPulse dès maintenant pour profiter de cette offre avant rupture de stock ou remontée des prix.`,
      ``,
      `-- L'équipe DealPulse`,
    ].join('\n');

    // Structured notification log for dev; no address or body in the logs
    this.logger.log({
      type: 'NOTIFICATION_DISPATCH',
      messageId,
      recipient: maskEmail(params.email),
      subject,
      contentLength: messageContent.length,
    });

    return Promise.resolve({
      success: true,
      messageId,
      recipient: params.email,
      subject,
      timestamp: new Date().toISOString(),
    });
  }
}
