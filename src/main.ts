import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CoursesModule } from './courses/courses.module.js';
import { AuthModule } from './auth/auth.module.js';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AppModule, ObserveInstrument } from './app.module.js';
import { HttpErrorFilter } from './common/filters/http-error.filter.js';
import { TimingInterceptor } from './common/interceptors/timing.interceptor.js';

async function bootstrap() {
    const app = await NestFactory.create(AppModule, {
        instrument: ObserveInstrument,
    });

    app.enableVersioning({ type: VersioningType.URI });

    app.enableCors({
        origin: ['http://localhost:5173', 'https://coursehub.example.edu'],
        methods: ['GET', 'POST', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    });

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    app.useGlobalFilters(new HttpErrorFilter());
    app.useGlobalInterceptors(new TimingInterceptor());

    const config = app.get(ConfigService);
    if (config.get('NODE_ENV') === 'development') {
        const spec = new DocumentBuilder()
            .setTitle('CourseHub API')
            .setDescription('Cursos v1 y autenticación. Registra una cuenta, inicia sesión y pega accessToken en Authorize para consultar tu perfil.')
            .setVersion('1.0')
            .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
            .build();
        SwaggerModule.setup('docs', app, () =>
            SwaggerModule.createDocument(app, spec, { include: [AuthModule, CoursesModule] }),
        );
    }
    const port = config.getOrThrow<number>('PORT');

    await app.listen(port);
}

await bootstrap();
