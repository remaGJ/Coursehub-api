import {
  BadRequestException, Body, Controller, HttpCode, NotFoundException, Post, UseGuards,
} from '@nestjs/common';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { buildSchema, execute, GraphQLError, Kind, parse, validate } from 'graphql';
import { CoursesService } from '../courses/courses.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

const schema = buildSchema(`
  type Course { id: Int!, title: String!, level: String! }
  type Query { course(id: Int!): Course }
`);

class CourseQueryBody {
  @IsString()
  @MaxLength(2048)
  query: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  operationName?: string;
}

@Controller('graphql')
@UseGuards(JwtAuthGuard)
export class CourseGraphqlController {
  constructor(private readonly courses: CoursesService) {}

  @Post()
  @HttpCode(200)
  async query(@Body() body: CourseQueryBody) {
    let document;
    try {
      document = parse(body.query, { maxTokens: 150 });
    } catch (error) {
      if (error instanceof GraphQLError) throw new BadRequestException(error.message);
      throw error;
    }

    const [operation] = document.definitions;
    if (document.definitions.length !== 1 || operation.kind !== Kind.OPERATION_DEFINITION ||
        operation.operation !== 'query' || operation.selectionSet.selections.length !== 1) {
      throw new BadRequestException('Se admite una consulta de un curso por solicitud.');
    }
    const [field] = operation.selectionSet.selections;
    if (field.kind !== Kind.FIELD || field.name.value !== 'course') {
      throw new BadRequestException('La consulta disponible es course(id: Int!).');
    }
    const errors = validate(schema, document);
    if (errors.length) throw new BadRequestException(errors.map(error => error.message));

    return execute({
      schema, document, variableValues: body.variables, operationName: body.operationName,
      rootValue: {
        course: async ({ id }: { id: number }) => {
          try {
            return await this.courses.findOne(id);
          } catch (error) {
            if (error instanceof NotFoundException) return null;
            throw new GraphQLError('Error al consultar el curso.');
          }
        },
      },
    });
  }
}
