import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/auth.types';
import { DrawsService } from './draws.service';
import { GamificationService } from '../gamification/gamification.service';
import { PrismaService } from '../prisma/prisma.service';

@Controller()
export class DrawsController {
  constructor(
    private draws: DrawsService,
    private game: GamificationService,
    private prisma: PrismaService,
  ) {}

  @Get('public/pulse')
  pulse(@Query('slug') slug?: string) {
    return this.draws.pulse(slug || 'sansabak');
  }

  @Get('public/tenants/:slug')
  async tenant(@Param('slug') slug: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) return null;
    return {
      slug: tenant.slug,
      name: tenant.name,
      brandName: tenant.brandName,
      tagline: tenant.tagline,
      primaryColor: tenant.primaryColor,
      accentColor: tenant.accentColor,
      isPlatform: tenant.isPlatform,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('draws')
  list(@CurrentUser() user: AuthUser) {
    return this.draws.list(user.tenantId, user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('draws/:id')
  detail(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.draws.detail(user.tenantId, id, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PARTICIPANT)
  @Get('draws/:id/quote')
  quote(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('quantity') quantity: string) {
    return this.draws.quote(user, id, Number(quantity || 1));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PARTICIPANT)
  @Post('draws/:id/buy')
  buy(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { quantity: number }) {
    return this.draws.buy(user, id, body.quantity);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/tickets')
  tickets(@CurrentUser() user: AuthUser) {
    return this.draws.myTickets(user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('results')
  results(@CurrentUser() user: AuthUser) {
    return this.draws.results(user.tenantId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('trust')
  trust(@CurrentUser() user: AuthUser) {
    return this.draws.trust(user.tenantId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/progress')
  progress(@CurrentUser() user: AuthUser) {
    return this.game.snapshot(user.tenantId, user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('me/visit')
  visit(@CurrentUser() user: AuthUser) {
    return this.game.visit(user.tenantId, user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('draws/:id/watch')
  watch(@CurrentUser() user: AuthUser) {
    return this.game.watchResult(user.tenantId, user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/notifications')
  async notifications(@CurrentUser() user: AuthUser) {
    return this.prisma.notification.findMany({
      where: { tenantId: user.tenantId, userId: user.userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}
