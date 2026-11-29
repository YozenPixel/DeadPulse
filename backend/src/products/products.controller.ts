import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseArrayPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { ProductListResponse } from '@dealpulse/contracts';
import { ProductsService } from './products.service';
import { IngestionService } from './ingestion.service';
import { IngestItemDto } from './dto/ingest-item.dto';
import { RecordPriceDto } from './dto/record-price.dto';
import { ApiKeyGuard } from '../common/guards/api-key.guard';
import { mapProductToDto } from './products.mapper';
import { FindProductsQuery } from './dto/find-products.query';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { MaxItemsPipe } from '../common/pipes/max-items.pipe';
import {
  MAX_INGEST_ITEMS,
  MAX_LIST_PRICE_POINTS,
  MAX_PRICE_POINTS,
} from '../common/constants';

@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly ingestionService: IngestionService,
  ) {}

  @Get()
  async findAll(
    @Query() query: FindProductsQuery,
  ): Promise<ProductListResponse> {
    const result = await this.productsService.findAll(query);

    return {
      products: result.data.map((product) =>
        mapProductToDto(product, MAX_LIST_PRICE_POINTS),
      ),
      pagination: result.pagination,
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIdPipe) id: number) {
    const product = await this.productsService.findOne(id);
    if (!product) throw new NotFoundException(`Product #${id} not found`);
    return mapProductToDto(product, MAX_PRICE_POINTS);
  }

  @UseGuards(ApiKeyGuard)
  @Post('ingest')
  async ingestBatch(
    @Body(
      new MaxItemsPipe(MAX_INGEST_ITEMS),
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
    @Param('id', ParseIdPipe) id: number,
    @Body() { price, merchant }: RecordPriceDto,
  ) {
    return this.ingestionService.recordPrice(id, price, merchant);
  }
}
