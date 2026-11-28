import { IsNumber, Max, Min } from 'class-validator';
import { MAX_PRICE, MIN_PRICE } from '../../common/constants';

export class RecordPriceDto {
  @IsNumber()
  @Min(MIN_PRICE)
  @Max(MAX_PRICE)
  price: number;
}
