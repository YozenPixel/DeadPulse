import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { IngestionService, IngestItemDto } from './ingestion.service';
import { mapProductToDto } from './products.mapper';

@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly ingestionService: IngestionService,
  ) {}

  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('category') category?: string,
  ) {
    const result = await this.productsService.findAll({
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      search,
      category,
    });

    return {
      products: result.data.map(mapProductToDto),
      pagination: result.pagination,
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const product = await this.productsService.findOne(id);
    if (!product) return null;
    return mapProductToDto(product);
  }

  @Post('ingest')
  async ingestBatch(@Body() items: IngestItemDto[]) {
    return this.ingestionService.ingestBatch(Array.isArray(items) ? items : [items]);
  }

  @Post(':id/prices')
  async recordPrice(
    @Param('id', ParseIntPipe) id: number,
    @Body('price') price: number,
  ) {
    return this.ingestionService.recordPrice(id, price);
  }
}
