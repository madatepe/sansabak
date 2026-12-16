import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/auth.types';
import { WalletService } from './wallet.service';

@Controller('wallet')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WalletController {
  constructor(private wallet: WalletService) {}

  @Get()
  @Roles(Role.PARTICIPANT, Role.TENANT_ADMIN)
  get(@CurrentUser() user: AuthUser) {
    return this.wallet.snapshot(user);
  }

  @Post('topup')
  @Roles(Role.PARTICIPANT)
  topup(@CurrentUser() user: AuthUser, @Body() body: { amount: number }) {
    return this.wallet.topup(user, body.amount);
  }

  @Post('withdraw')
  @Roles(Role.PARTICIPANT)
  withdraw(@CurrentUser() user: AuthUser, @Body() body: { amount: number }) {
    return this.wallet.withdraw(user, body.amount);
  }
}
