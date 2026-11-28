import { BadRequestException, PipeTransform } from '@nestjs/common';

/** Rejects oversized arrays before each item is validated. */
export class MaxItemsPipe implements PipeTransform {
  constructor(private readonly max: number) {}

  transform(value: unknown) {
    if (Array.isArray(value) && value.length > this.max) {
      throw new BadRequestException(`At most ${this.max} items per request`);
    }
    return value;
  }
}
