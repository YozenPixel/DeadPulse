import { Controller, Get } from '@nestjs/common';
import { ProductsService } from './products.service';
import { mapProductToDto } from './products.mapper';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async findAll() {
    const products = await this.productsService.findAll();
    return {
      products: products.map(mapProductToDto),
    };
  }
}
