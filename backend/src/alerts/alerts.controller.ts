import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { CheckAlertsDto } from './dto/check-alerts.dto';
import { EmailQuery } from './dto/email.query';
import { TokenDto } from './dto/token.dto';
import { ApiKeyGuard } from '../common/guards/api-key.guard';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post()
  async create(@Body() createAlertDto: CreateAlertDto) {
    return this.alertsService.create(createAlertDto);
  }

  // The signed token is the proof of ownership: no API key
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(200)
  @Post('confirm')
  async confirm(@Body() { token }: TokenDto) {
    return this.alertsService.confirm(token);
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(200)
  @Post('unsubscribe')
  async unsubscribe(@Body() { token }: TokenDto) {
    return this.alertsService.unsubscribe(token);
  }

  @UseGuards(ApiKeyGuard)
  @Get()
  async findAll(@Query() { email, page }: EmailQuery) {
    return this.alertsService.findAll(email, page);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseGuards(ApiKeyGuard)
  @Post('check')
  async triggerCheck(@Body() { productId }: CheckAlertsDto) {
    return this.alertsService.checkAlerts(productId ? [productId] : undefined);
  }

  @UseGuards(ApiKeyGuard)
  @Get('history')
  async getHistory(@Query() { email, page }: EmailQuery) {
    return this.alertsService.getNotificationHistory(email, page);
  }
}
