import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureHttp } from './configure-http.js';

const app = await NestFactory.create(AppModule, { instrument: ObserveInstrument });
configureHttp(app);
await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'));
