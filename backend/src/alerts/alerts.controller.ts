import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post()
  async create(@Body() createAlertDto: CreateAlertDto) {
    return this.alertsService.create(createAlertDto);
  }

  @Get()
  async findAll(@Query('email') email?: string) {
    return this.alertsService.findAll(email);
  }

  @Post('check')
  async triggerCheck(@Body('productId') productId?: number) {
    return this.alertsService.checkAlerts(productId);
  }

  @Get('history')
  async getHistory(@Query('email') email?: string) {
    return this.alertsService.getNotificationHistory(email);
  }
}
