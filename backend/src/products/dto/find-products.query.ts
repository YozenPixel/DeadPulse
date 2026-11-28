import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { stripControlChars } from '../../common/utils/sanitize';

// PostgreSQL rejects null bytes: they must never reach a query
const clean = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? stripControlChars(value) : value;

export class FindProductsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @MaxLength(50)
  category?: string;
}
