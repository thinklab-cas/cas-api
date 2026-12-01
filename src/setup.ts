import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppConfig } from './common/config';

/** Cấu hình dùng chung cho main.ts và test e2e. */
export function setupApp(app: NestExpressApplication, opts: { swagger?: boolean } = {}) {
  const cfg = app.get(AppConfig);
  app.setGlobalPrefix('api');
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.enableCors({
    origin: (origin, cb) => cb(null, !origin || cfg.corsOrigins.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: false,
  });
  app.useStaticAssets(cfg.uploadDir, { prefix: '/uploads', index: false, setHeaders: (res) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } });
  app.useStaticAssets(cfg.assetsDir, { prefix: '/assets', index: false, setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') });
  if (opts.swagger) {
    const doc = SwaggerModule.createDocument(app as INestApplication, new DocumentBuilder().setTitle('Công an số API').setVersion('1.0').addBearerAuth().build());
    SwaggerModule.setup('api/docs', app as INestApplication, doc);
  }
  return app;
}
export { Logger };
