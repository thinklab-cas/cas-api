import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { AppConfig } from './common/config';
import { Logger, setupApp } from './setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  setupApp(app, { swagger: true });
  app.enableShutdownHooks();
  const cfg = app.get(AppConfig);
  await app.listen(cfg.port, '0.0.0.0');
}
bootstrap();
