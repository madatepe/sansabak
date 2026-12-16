import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { WalletService } from './wallet/wallet.service';
import { WalletController } from './wallet/wallet.controller';
import { DrawsService } from './draws/draws.service';
import { DrawsController } from './draws/draws.controller';
import { DrawEngineService } from './draws/draw-engine.service';
import { OpsService } from './ops/ops.service';
import { OpsController } from './ops/ops.controller';
import { SchedulerService } from './scheduler/scheduler.service';
import { AuditService } from './audit/audit.service';
import { GamificationService } from './gamification/gamification.service';
import { HealthController } from './health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), ScheduleModule.forRoot(), PrismaModule, AuthModule],
  controllers: [HealthController, WalletController, DrawsController, OpsController],
  providers: [
    WalletService,
    DrawsService,
    DrawEngineService,
    OpsService,
    SchedulerService,
    AuditService,
    GamificationService,
  ],
})
export class AppModule {}
