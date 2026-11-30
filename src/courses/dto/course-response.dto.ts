import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DeletedCourseDto {
  @ApiProperty({ type: String })
  title: string;

  @ApiProperty({ type: String })
  level: string;

  @ApiProperty({ type: 'integer', nullable: true })
  createdByUserId: number | null;

  @ApiPropertyOptional({ type: 'integer' })
  id?: number;
}

export class CourseResponseDto extends DeletedCourseDto {
  @ApiProperty({ type: 'integer' })
  declare id: number;
}

export class PaginationDto {
  @ApiProperty({ type: 'integer' })
  total: number;

  @ApiProperty({ type: 'integer' })
  page: number;

  @ApiProperty({ type: 'integer' })
  limit: number;

  @ApiProperty({ type: 'integer' })
  totalPages: number;
}

export class CoursePageDto {
  @ApiProperty({ type: [CourseResponseDto] })
  items: CourseResponseDto[];

  @ApiProperty({ type: PaginationDto })
  meta: PaginationDto;
}
