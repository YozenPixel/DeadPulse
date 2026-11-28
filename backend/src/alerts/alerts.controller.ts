import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { CheckAlertsDto } from './dto/check-alerts.dto';
import { EmailQuery } from './dto/email.query';
import { ApiKeyGuard } from '../common/guards/api-key.guard';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post()
  async create(@Body() createAlertDto: CreateAlertDto) {
    return this.alertsService.create(createAlertDto);
  }

  @UseGuards(ApiKeyGuard)
  @Get()
  async findAll(@Query() { email }: EmailQuery) {
    return this.alertsService.findAll(email);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseGuards(ApiKeyGuard)
  @Post('check')
  async triggerCheck(@Body() { productId }: CheckAlertsDto) {
    return this.alertsService.checkAlerts(productId ? [productId] : undefined);
  }

  @UseGuards(ApiKeyGuard)
  @Get('history')
  async getHistory(@Query() { email }: EmailQuery) {
    return this.alertsService.getNotificationHistory(email);
  }
}
