import { IsInt, IsOptional, IsPositive } from 'class-validator';

export class CheckAlertsDto {
  @IsOptional()
  @IsInt()
  @IsPositive()
  productId?: number;
}
