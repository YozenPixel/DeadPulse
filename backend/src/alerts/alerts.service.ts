import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createAlertDto: CreateAlertDto) {
    const productId =
      createAlertDto.productId === 'general'
        ? null
        : Number.parseInt(createAlertDto.productId, 10);

    const alert = await this.prisma.priceAlert.create({
      data: {
        email: createAlertDto.email,
        productId: Number.isNaN(productId) ? null : productId,
        productName: createAlertDto.productName,
        targetPrice: createAlertDto.targetPrice ?? null,
      },
    });

    return {
      ok: true,
      message: 'Price alert registered successfully.',
      alert: {
        id: alert.id,
        email: alert.email,
        productId: alert.productId
          ? String(alert.productId)
          : createAlertDto.productId,
        productName: alert.productName,
        targetPrice: alert.targetPrice ? Number(alert.targetPrice) : undefined,
        createdAt: alert.createdAt.toISOString(),
      },
    };
  }
}
