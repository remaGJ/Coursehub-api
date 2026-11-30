import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module.js';
import { CourseGraphqlController } from './course-graphql.controller.js';

@Module({
  imports: [CoursesModule],
  controllers: [CourseGraphqlController],
})
export class CourseGraphqlModule {}
