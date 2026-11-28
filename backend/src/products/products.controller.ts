import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseArrayPipe,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { IngestionService } from './ingestion.service';
import { IngestItemDto } from './dto/ingest-item.dto';
import { RecordPriceDto } from './dto/record-price.dto';
import { ApiKeyGuard } from '../common/guards/api-key.guard';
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
    if (!product) throw new NotFoundException(`Product #${id} not found`);
    return mapProductToDto(product);
  }

  @UseGuards(ApiKeyGuard)
  @Post('ingest')
  async ingestBatch(
    @Body(
      new ParseArrayPipe({
        items: IngestItemDto,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    items: IngestItemDto[],
  ) {
    return this.ingestionService.ingestBatch(items);
  }

  @UseGuards(ApiKeyGuard)
  @Post(':id/prices')
  async recordPrice(
    @Param('id', ParseIntPipe) id: number,
    @Body() { price }: RecordPriceDto,
  ) {
    return this.ingestionService.recordPrice(id, price);
  }
}
