import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { IngestionService } from './ingestion.service';
import { ProductsController } from './products.controller';
import { AlertsModule } from '../alerts/alerts.module';

@Module({
  imports: [AlertsModule],
  controllers: [ProductsController],
  providers: [ProductsService, IngestionService],
})
export class ProductsModule {}
