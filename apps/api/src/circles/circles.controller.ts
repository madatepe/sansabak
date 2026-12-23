import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/auth.types';
import { CirclesService } from './circles.service';

@Controller('circles')
@UseGuards(JwtAuthGuard)
export class CirclesController {
  constructor(private circles: CirclesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.circles.list(user);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.circles.detail(user, id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.PARTICIPANT)
  @Post(':id/join')
  join(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.circles.join(user, id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: { name: string; prizeName: string; marketValue: number; seatCount: number; monthlyAmount: number },
  ) {
    return this.circles.create(user, body);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.PLATFORM_ADMIN)
  @Post(':id/draw')
  draw(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.circles.drawNow(user, id);
  }
}
