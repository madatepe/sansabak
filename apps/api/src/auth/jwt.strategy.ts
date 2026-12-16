import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/auth.types';

type JwtPayload = {
  sub: string;
  tenantId: string;
  membershipId: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET || 'sansabak-dev-secret-change-me',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const membership = await this.prisma.membership.findUnique({
      where: { id: payload.membershipId },
      include: { user: true, tenant: true },
    });
    if (!membership || membership.userId !== payload.sub || membership.tenantId !== payload.tenantId) {
      throw new UnauthorizedException('Oturum geçersiz.');
    }
    return {
      userId: membership.userId,
      tenantId: membership.tenantId,
      membershipId: membership.id,
      role: membership.role,
      supplierId: membership.supplierId,
      email: membership.user.email,
      name: membership.user.name,
      publicCode: membership.user.publicCode,
      tenantSlug: membership.tenant.slug,
    };
  }
}
