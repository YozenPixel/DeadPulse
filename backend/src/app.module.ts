import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';
import { AlertsModule } from './alerts/alerts.module';

@Module({
  imports: [PrismaModule, ProductsModule, UsersModule, AlertsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
