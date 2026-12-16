import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards';
import { CurrentUser } from '../common/decorators';
import { AuthUser } from '../common/auth.types';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('login')
  login(@Body() body: { email: string; password: string; tenantSlug?: string }) {
    return this.auth.login(body.email, body.password, body.tenantSlug || 'sansabak');
  }

  @Post('register')
  register(@Body() body: { email: string; password: string; name: string; tenantSlug?: string }) {
    return this.auth.register(body);
  }

  @Get('demo-accounts')
  demoAccounts() {
    return this.auth.demoAccounts();
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }
}
