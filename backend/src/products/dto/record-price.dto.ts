import { IsNumber, IsPositive, Max } from 'class-validator';
import { MAX_PRICE } from '../../common/constants';

export class RecordPriceDto {
  @IsNumber()
  @IsPositive()
  @Max(MAX_PRICE)
  price: number;
}
