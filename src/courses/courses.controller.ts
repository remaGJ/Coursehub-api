import { ApiTags, ApiResponse, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { HttpErrorDto } from '../auth/dto/auth-response.dto.js';
import { DeletedCourseDto, CourseResponseDto, CoursePageDto } from './dto/course-response.dto.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CoursesService } from './courses.service.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { CoursesQueryDto } from './dto/courses-query.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';
import { UpdateCourseUseCase } from './use-cases/update-course.use-case.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/user-role.enum.js';
import type { RequestWithUser } from '../auth/types/jwt-payload.type.js';

@ApiTags('Cursos v1')
@ApiResponse({ status: 400, description: 'Parámetros o campos inválidos.', type: HttpErrorDto })
@ApiResponse({ status: 429, description: 'Demasiadas solicitudes.', type: HttpErrorDto })
@ApiResponse({ status: 500, description: 'Error interno.', type: HttpErrorDto })
@Controller({ path: 'courses', version: '1' })
export class CoursesController {
  constructor(
    private readonly coursesService: CoursesService,
    private readonly updateCourseUseCase: UpdateCourseUseCase,
  ) {}

  @ApiOperation({ summary: 'Listar cursos paginados' })
  @ApiResponse({ status: 200, description: 'Listar cursos paginados.', type: CoursePageDto })
  @Get()
  findAll(@Query() query: CoursesQueryDto) {
    return this.coursesService.findAll(query);
  }

  @ApiOperation({ summary: 'Consultar un curso' })
  @ApiResponse({ status: 200, description: 'Consultar un curso.', type: CourseResponseDto })
  @ApiResponse({ status: 404, description: 'Curso inexistente.', type: HttpErrorDto })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.coursesService.findOne(id);
  }

  @ApiOperation({ summary: 'Crear un curso como docente o administrador' })
  @ApiResponse({ status: 201, description: 'Crear un curso como docente o administrador.', type: CourseResponseDto })
  @ApiBearerAuth()
  @ApiResponse({ status: 401, description: 'Se requiere un JWT válido.', type: HttpErrorDto })
  @ApiResponse({ status: 403, description: 'Permisos insuficientes.', type: HttpErrorDto })
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  create(
    @Body() createCourseDto: CreateCourseDto,
    @Req() request: RequestWithUser,
  ) {
    return this.coursesService.create(createCourseDto, request?.user);
  }

  @ApiOperation({ summary: 'Actualizar un curso como propietario o administrador' })
  @ApiResponse({ status: 200, description: 'Actualizar un curso como propietario o administrador.', type: CourseResponseDto })
  @ApiBearerAuth()
  @ApiResponse({ status: 401, description: 'Se requiere un JWT válido.', type: HttpErrorDto })
  @ApiResponse({ status: 403, description: 'Permisos insuficientes.', type: HttpErrorDto })
  @ApiResponse({ status: 404, description: 'Curso inexistente.', type: HttpErrorDto })
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateCourseDto,
    @Req() request: RequestWithUser,
  ) {
    return this.updateCourseUseCase.execute(id, body, request?.user);
  }

  @ApiOperation({ summary: 'Eliminar un curso como administrador' })
  @ApiResponse({ status: 200, description: 'Eliminar un curso como administrador.', type: DeletedCourseDto })
  @ApiBearerAuth()
  @ApiResponse({ status: 401, description: 'Se requiere un JWT válido.', type: HttpErrorDto })
  @ApiResponse({ status: 403, description: 'Permisos insuficientes.', type: HttpErrorDto })
  @ApiResponse({ status: 404, description: 'Curso inexistente.', type: HttpErrorDto })
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.coursesService.remove(id);
  }
}
