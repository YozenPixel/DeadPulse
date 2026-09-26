import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { IngestionService } from './ingestion.service';
import { ProductsController } from './products.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AlertsModule } from '../alerts/alerts.module';

@Module({
  imports: [PrismaModule, AlertsModule],
  controllers: [ProductsController],
  providers: [ProductsService, IngestionService],
  exports: [ProductsService, IngestionService],
})
export class ProductsModule {}
