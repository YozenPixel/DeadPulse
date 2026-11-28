import { IsNumber, IsPositive } from 'class-validator';

export class RecordPriceDto {
  @IsNumber()
  @IsPositive()
  price: number;
}
