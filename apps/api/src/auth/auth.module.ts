import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'sansabak-dev-secret-change-me',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  providers: [AuthService, JwtStrategy, AuditService, GamificationService],
  controllers: [AuthController],
  exports: [AuthService, GamificationService, AuditService],
})
export class AuthModule {}
