import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @Transform(({ value }) => String(value).trim().toLowerCase())
  @ApiProperty({ type: String, format: 'email', example: 'estudiante@example.org' })
  @IsEmail()
  email: string;

  @ApiProperty({ type: String, format: 'password', minLength: 8, maxLength: 72, example: 'CursoDemo2026', writeOnly: true })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
