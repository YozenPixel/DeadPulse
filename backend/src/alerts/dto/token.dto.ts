import { IsString, Matches } from 'class-validator';

export class TokenDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_.-]{10,200}$/, { message: 'Invalid link' })
  token: string;
}
