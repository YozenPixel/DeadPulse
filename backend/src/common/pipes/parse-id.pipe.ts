import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** Accepts only a positive integer that fits the database column. */
@Injectable()
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    // The global ValidationPipe may already have converted the value to a number
    const text = String(value);
    if (!/^[1-9]\d{0,8}$/.test(text)) {
      throw new BadRequestException('id must be a positive integer');
    }
    return Number(text);
  }
}
