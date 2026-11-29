import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { OriginCheckMiddleware } from './common/origin.middleware';
import { ConfigModule } from './config/config.module';
import { loadEnv } from './config/env';
import { HealthController } from './health.controller';
import { MailModule } from './mail/mail.service';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PricingModule } from './pricing/pricing.module';
import { PrintRoutingModule } from './print-routing/print-routing.module';
import { PrismaModule } from './prisma/prisma.service';
import { StorageModule } from './storage/storage.service';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    StorageModule,
    MailModule,
    // Globalny limit: 100 żądań / min / IP; wrażliwe endpointy mają własne, ostrzejsze limity
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 100 }]),
    AuthModule,
    PricingModule,
    CatalogModule,
    PrintRoutingModule,
    PaymentsModule,
    OrdersModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    const env = loadEnv();
    const originCheck = new OriginCheckMiddleware([env.WEB_URL, env.API_URL]);
    consumer.apply(originCheck.use.bind(originCheck)).forRoutes('*');
  }
}
