import {
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { stripControlChars } from '../../common/utils/sanitize';
import { MAX_PRICE } from '../../common/constants';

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
  @IsPositive()
  @Max(MAX_PRICE)
  price: number;

  @IsOptional()
  @IsISO8601()
  date?: string;
}
