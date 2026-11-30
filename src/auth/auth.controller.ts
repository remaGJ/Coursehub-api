import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ProfileDto, RegisteredUserDto, SessionDto, HttpErrorDto } from './dto/auth-response.dto.js';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { RequestWithUser } from './types/jwt-payload.type.js';

@ApiTags('Autenticación')
@ApiResponse({ status: 429, description: 'Demasiadas solicitudes. Intenta de nuevo más tarde.', type: HttpErrorDto })
@ApiResponse({ status: 500, description: 'Error interno.', type: HttpErrorDto })
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Registrar una cuenta de estudiante' })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 201, description: 'Cuenta creada.', type: RegisteredUserDto })
  @ApiResponse({ status: 400, description: 'Campos inválidos o adicionales.', type: HttpErrorDto })
  @ApiResponse({ status: 409, description: 'Correo ya registrado.', type: HttpErrorDto })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Obtener un JWT', description: 'Hasta cinco intentos por minuto.' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'Sesión iniciada.', type: SessionDto })
  @ApiResponse({ status: 400, description: 'Campos inválidos o adicionales.', type: HttpErrorDto })
  @ApiResponse({ status: 401, description: 'Credenciales incorrectas.', type: HttpErrorDto })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @ApiOperation({ summary: 'Consultar el perfil del token' })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, description: 'Perfil autenticado.', type: ProfileDto })
  @ApiResponse({ status: 401, description: 'Token ausente, caducado o inválido.', type: HttpErrorDto })
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: RequestWithUser) {
    return request.user;
  }
}
