import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { stripControlChars } from '../../common/utils/sanitize';
import {
  MAX_PRICE,
  MIN_PRICE,
  SUPPORTED_CURRENCIES,
} from '../../common/constants';
import { IsPriceDate } from './is-price-date';

const clean = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? stripControlChars(value) : value;

export class IngestItemDto {
  @Transform(clean)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  sku: string;

  @Transform(clean)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsNumber()
  @Min(MIN_PRICE)
  @Max(MAX_PRICE)
  price: number;

  @IsOptional()
  @IsPriceDate()
  date?: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category?: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  merchant?: string;

  /** Page the price was read from. */
  @IsOptional()
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_tld: false,
  })
  @MaxLength(2048)
  url?: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  priceSelector?: string;

  @IsOptional()
  @IsIn(SUPPORTED_CURRENCIES)
  currency?: string;
}
