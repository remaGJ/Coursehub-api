import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../users/user-role.enum.js';

export class ProfileDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id: number;

  @ApiProperty({ type: String, format: 'email', example: 'estudiante@example.org' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.STUDENT })
  role: UserRole;
}

export class RegisteredUserDto extends ProfileDto {
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;
}

export class SessionDto {
  @ApiProperty({ type: String, description: 'JWT para el encabezado Authorization.' })
  accessToken: string;

  @ApiProperty({ type: RegisteredUserDto })
  user: RegisteredUserDto;
}

export class HttpErrorDto {
  @ApiProperty({ type: 'integer', example: 401 })
  statusCode: number;

  @ApiProperty({ type: String, example: '/auth/me' })
  path: string;

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp: string;

  @ApiProperty({
    oneOf: [
      { type: 'string' },
      {
        type: 'object',
        required: ['message', 'statusCode'],
        properties: {
          message: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          statusCode: { type: 'integer' },
          error: { type: 'string' },
        },
      },
    ],
  })
  message: unknown;
}
