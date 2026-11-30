import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsIn,
    IsNotEmpty,
    IsOptional,
    IsString,
} from 'class-validator';

export class UpdateCourseDto {
  @IsOptional()
  @ApiPropertyOptional({ type: String, minLength: 1, example: 'Introducción a NestJS' })
  @IsString()
  @IsNotEmpty()
  title?: string;

  @IsOptional()
  @ApiPropertyOptional({ enum: ['beginner', 'intermediate', 'advanced'] })
  @IsIn(['beginner', 'intermediate', 'advanced'])
  level?: string;
}
