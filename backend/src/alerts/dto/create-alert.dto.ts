import {
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import type { CreateAlertPayload } from '@dealpulse/contracts';
import { MAX_PRICE, MIN_PRICE } from '../../common/constants';

export class CreateAlertDto implements CreateAlertPayload {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  // No quoted local part: it may carry spaces or HTML into later messages
  @Matches(/^[A-Za-z0-9.!#$%&'*+/=?^_{|}~-]+@/, {
    message: 'email must be a plain address',
  })
  @MaxLength(254)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^(general|[1-9]\d{0,8})$/, {
    message: 'productId must be "general" or a positive integer',
  })
  productId: string;

  /** Accepted for compatibility; the server uses its own product name. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  productName?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null || value === undefined
      ? undefined
      : Number(value),
  )
  @IsNumber()
  @Min(MIN_PRICE)
  @Max(MAX_PRICE)
  targetPrice?: number;
}
