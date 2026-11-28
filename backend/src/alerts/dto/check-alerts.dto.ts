import { IsInt, IsOptional, IsPositive, Max } from 'class-validator';
import { MAX_ID } from '../../common/constants';

export class CheckAlertsDto {
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_ID)
  productId?: number;
}
