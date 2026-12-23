import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/auth.types';
import { PlansService } from './plans.service';

@Controller('plans')
@UseGuards(JwtAuthGuard)
export class PlansController {
  constructor(private plans: PlansService) {}

  @Get()
  catalog(@CurrentUser() user: AuthUser) {
    return this.plans.catalog(user);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.PARTICIPANT)
  @Post('subscribe')
  subscribe(@CurrentUser() user: AuthUser, @Body() body: { planId: string }) {
    return this.plans.subscribe(user, body.planId);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.PARTICIPANT)
  @Post('cancel')
  cancel(@CurrentUser() user: AuthUser) {
    return this.plans.cancel(user);
  }
}
