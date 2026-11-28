import { IsEmail, IsOptional, MaxLength } from 'class-validator';

export class EmailQuery {
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}
