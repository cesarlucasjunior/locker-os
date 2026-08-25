import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { CommonModule } from './common/common.module';
import { TenantModule } from './tenant/tenant.module';
import { AuthModule } from './auth/auth.module';
import { CondominiumModule } from './condominium/condominium.module';
import { ResidentModule } from './resident/resident.module';
import { LockerModule } from './locker/locker.module';
import { AuditModule } from './audit/audit.module';
import { PickupModule } from './pickup/pickup.module';
import { DeliveryModule } from './delivery/delivery.module';
import { NotificationModule } from './notification/notification.module';
import { LeadModule } from './lead/lead.module';
import { UserModule } from './user/user.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    // Default genérico pra endpoints comuns (CRUD do dashboard) — não é o
    // controle de segurança real, só um freio contra uso descontrolado.
    // Rotas sensíveis (auth, pickup) têm seus próprios @Throttle() mais
    // restritos, que são a proteção que importa de verdade contra brute
    // force/enumeração.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
    CommonModule,
    TenantModule,
    AuthModule,
    AuditModule,
    CondominiumModule,
    ResidentModule,
    LockerModule,
    PickupModule,
    DeliveryModule,
    NotificationModule,
    LeadModule,
    UserModule,
    DashboardModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
