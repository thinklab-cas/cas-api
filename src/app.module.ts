import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AuditInterceptor, AuditService } from './common/audit.service';
import { AppConfig } from './common/config';
import { CryptoService } from './common/crypto.service';
import { AllExceptionsFilter } from './common/filters';
import { AdminGuard, CitizenGuard, ProfileCompleteGuard } from './common/guards';
import { PrismaService } from './common/prisma.service';
import { AuditController, HealthController } from './modules/admin-misc.controller';
import { DashboardController, ReportsController } from './modules/reports.controller';
import { AppointmentsController, BroadcastsController, HamletImportController, PledgesAdminController, QuestionsController, RatingsController, TasksController } from './modules/engage.controller';
import { FeaturesController, RolesController } from './modules/features-roles.controller';
import { FeatureGuard, FeatureService } from './common/features.service';
import { AuthController } from './modules/auth.controller';
import { CitizenController } from './modules/citizen.controller';
import { CrudController } from './modules/crud.controller';
import { CitizensAdminController, FeedbackAdminController, FeedbackQuery, FeedbackService } from './modules/feedback.admin.controller';
import { GEOCODER, GeocodeController, GeocodeService, NominatimProvider, NoneProvider, PhotonProvider } from './modules/geocode';
import { NewsAdminController } from './modules/news.controller';
import { OfficersController, OfficersService } from './modules/officers.controller';
import { PublicController } from './modules/public.controller';
import { SettingsController, SettingsService } from './modules/settings.controller';
import { AdminUploadsController, CitizenUploadsController, LocalStorage, UploadsService } from './modules/uploads';
import { UsersController } from './modules/users.controller';
import { ZaloService } from './modules/zalo';

@Module({
  imports: [
    JwtModule.register({ global: true }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 300 }], skipIf: () => process.env.THROTTLE_OFF === '1' }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        serializers: { req: (r: any) => ({ method: r.method, url: String(r.url).split('?')[0] }), res: (r: any) => ({ statusCode: r.statusCode }) },
      },
    }),
  ],
  controllers: [
    AuthController, OfficersController, NewsAdminController, FeedbackAdminController, CitizensAdminController, UsersController, SettingsController,
    GeocodeController, AdminUploadsController, CitizenUploadsController, DashboardController, AuditController, CitizenController, PublicController,
    HealthController, CrudController, ReportsController, TasksController, AppointmentsController, QuestionsController, RatingsController, PledgesAdminController,
    BroadcastsController, HamletImportController, FeaturesController, RolesController,
  ],
  providers: [
    AppConfig, PrismaService, CryptoService, AuditService, FeedbackQuery, FeedbackService, FeatureService, SettingsService, OfficersService, GeocodeService, UploadsService, LocalStorage, ZaloService,
    AdminGuard, CitizenGuard, ProfileCompleteGuard,
    { provide: GEOCODER, inject: [AppConfig], useFactory: (c: AppConfig) => (c.geocoderProvider === 'nominatim' ? new NominatimProvider(c) : c.geocoderProvider === 'none' ? new NoneProvider() : new PhotonProvider(c)) },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: FeatureGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
