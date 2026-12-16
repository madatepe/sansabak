import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import { AuthUser } from '../common/auth.types';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private audit: AuditService,
    private game: GamificationService,
  ) {}

  private async nextPublicCode() {
    const count = await this.prisma.user.count();
    return `KTL-${String(1001 + count).padStart(4, '0')}`;
  }

  private tokenFor(membershipId: string, userId: string, tenantId: string) {
    return this.jwt.sign({ sub: userId, tenantId, membershipId });
  }

  async login(email: string, password: string, tenantSlug = 'sansabak') {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) throw new UnauthorizedException('Kiracı bulunamadı.');
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    }
    const membership = await this.prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } },
    });
    if (!membership) throw new UnauthorizedException('Bu alanda üyeliğiniz yok.');
    await this.game.ensureProgress(tenant.id, user.id);
    return {
      token: this.tokenFor(membership.id, user.id, tenant.id),
      user: await this.profileFrom(membership.id),
    };
  }

  async register(input: { email: string; password: string; name: string; tenantSlug?: string }) {
    const email = input.email.toLowerCase().trim();
    if (!email || !input.password || input.password.length < 6 || !input.name.trim()) {
      throw new BadRequestException('Ad, e-posta ve en az 6 karakter şifre gerekli.');
    }
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: input.tenantSlug || 'sansabak' },
    });
    if (!tenant) throw new BadRequestException('Kiracı bulunamadı.');
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new BadRequestException('Bu e-posta zaten kayıtlı.');

    const user = await this.prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash: await bcrypt.hash(input.password, 10),
        publicCode: await this.nextPublicCode(),
      },
    });
    const membership = await this.prisma.membership.create({
      data: { tenantId: tenant.id, userId: user.id, role: Role.PARTICIPANT },
    });
    await this.prisma.wallet.create({
      data: { tenantId: tenant.id, userId: user.id, balance: 0, bonus: 0 },
    });
    await this.game.ensureProgress(tenant.id, user.id);
    await this.audit.log(tenant.id, user.name, 'Üyelik', `${user.publicCode} kaydoldu.`);
    return {
      token: this.tokenFor(membership.id, user.id, tenant.id),
      user: await this.profileFrom(membership.id),
    };
  }

  async profileFrom(membershipId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
      include: { user: true, tenant: true, supplier: true },
    });
    if (!membership) throw new UnauthorizedException();
    return {
      id: membership.userId,
      email: membership.user.email,
      name: membership.user.name,
      publicCode: membership.user.publicCode,
      role: membership.role,
      supplierId: membership.supplierId,
      supplierName: membership.supplier?.name ?? null,
      tenant: {
        id: membership.tenant.id,
        slug: membership.tenant.slug,
        name: membership.tenant.name,
        brandName: membership.tenant.brandName,
        tagline: membership.tenant.tagline,
        primaryColor: membership.tenant.primaryColor,
        accentColor: membership.tenant.accentColor,
        isPlatform: membership.tenant.isPlatform,
      },
    };
  }

  async me(user: AuthUser) {
    return this.profileFrom(user.membershipId);
  }

  demoAccounts() {
    return this.prisma.membership.findMany({
      include: { user: true, tenant: true },
      orderBy: { role: 'asc' },
    }).then((rows) =>
      rows
        .filter((r) => r.user.email.endsWith('.demo'))
        .map((r) => ({
          email: r.user.email,
          name: r.user.name,
          role: r.role,
          tenantSlug: r.tenant.slug,
          brandName: r.tenant.brandName,
          password: 'Demo123!',
        })),
    );
  }
}
