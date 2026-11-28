import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { stripControlChars } from '../../common/utils/sanitize';
import { MAX_PRICE, MIN_PRICE } from '../../common/constants';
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
}
