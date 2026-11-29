import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_PRICE, MIN_PRICE } from '../../common/constants';
import { stripControlChars } from '../../common/utils/sanitize';

export class RecordPriceDto {
  @IsNumber()
  @Min(MIN_PRICE)
  @Max(MAX_PRICE)
  price: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? stripControlChars(value) : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  merchant?: string;
}
