import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DrawStatus, DurationType, PaymentStatus, Role, SubmissionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth.types';
import { money } from '../common/money';

const DURATIONS: Record<string, { type: DurationType; ms: number }> = {
  MINUTES_15: { type: 'MINUTES_15', ms: 15 * 60000 },
  HOURLY: { type: 'HOURLY', ms: 3600000 },
  DAILY: { type: 'DAILY', ms: 86400000 },
  WEEKLY: { type: 'WEEKLY', ms: 7 * 86400000 },
};

@Injectable()
export class OpsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  private assertAdmin(user: AuthUser) {
    if (user.role !== Role.PLATFORM_ADMIN && user.role !== Role.TENANT_ADMIN) {
      throw new ForbiddenException();
    }
  }

  async dashboard(user: AuthUser) {
    const [draws, submissions, deliveries, logs] = await Promise.all([
      this.prisma.draw.findMany({ where: { tenantId: user.tenantId }, include: { supplier: true, delivery: true } }),
      this.prisma.productSubmission.count({
        where: { tenantId: user.tenantId, status: { in: ['PENDING', 'REVIEW'] } },
      }),
      this.prisma.delivery.count({ where: { tenantId: user.tenantId, delivered: false } }),
      this.prisma.auditLog.findMany({ where: { tenantId: user.tenantId }, orderBy: { createdAt: 'desc' }, take: 8 }),
    ]);
    return {
      active: draws.filter((d) => d.status === 'ACTIVE').length,
      upcoming: draws.filter((d) => d.status === 'UPCOMING').length,
      pendingSubmissions: submissions,
      pendingDeliveries: deliveries,
      draws: draws.map((d) => ({
        id: d.id,
        publicNo: d.publicNo,
        name: d.name,
        status: d.status,
        soldCount: d.soldCount,
        ticketCount: d.ticketCount,
        supplierName: d.supplier.name,
        endsAt: d.endsAt,
      })),
      logs,
    };
  }

  submissions(user: AuthUser) {
    return this.prisma.productSubmission.findMany({
      where: { tenantId: user.tenantId },
      include: { supplier: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async review(user: AuthUser, id: string, status: SubmissionStatus) {
    this.assertAdmin(user);
    const row = await this.prisma.productSubmission.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!row) throw new NotFoundException();
    const updated = await this.prisma.productSubmission.update({ where: { id }, data: { status } });
    await this.audit.log(user.tenantId, user.name, 'Ürün', `${row.name} teklifi: ${status}`);
    return updated;
  }

  async plan(user: AuthUser, id: string, body: { ticketPrice: number; ticketCount: number; expense: number; durationType: string }) {
    this.assertAdmin(user);
    const sub = await this.prisma.productSubmission.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { supplier: true },
    });
    if (!sub || sub.status !== 'APPROVED' || sub.stock < 1) throw new BadRequestException('Onaylı stok gerekli.');
    const duration = DURATIONS[body.durationType] || DURATIONS.DAILY;
    const price = Number(body.ticketPrice);
    const count = Math.floor(Number(body.ticketCount));
    if (!(price > 0) || !(count > 0)) throw new BadRequestException('Fiyat ve adet gerekli.');
    const last = await this.prisma.draw.findFirst({
      where: { tenantId: user.tenantId },
      orderBy: { publicNo: 'desc' },
    });
    const startsAt = new Date(Date.now() + 86400000);
    const endsAt = new Date(startsAt.getTime() + duration.ms);
    const draw = await this.prisma.draw.create({
      data: {
        tenantId: user.tenantId,
        publicNo: (last?.publicNo || 100) + 1,
        supplierId: sub.supplierId,
        name: sub.name,
        category: sub.category,
        kind: sub.kind,
        marketValue: sub.marketValue,
        cost: sub.cost,
        expense: Number(body.expense) || 0,
        ticketPrice: price,
        ticketCount: count,
        status: DrawStatus.UPCOMING,
        durationType: duration.type,
        startsAt,
        endsAt,
        originalEndsAt: endsAt,
      },
    });
    await this.prisma.productSubmission.update({ where: { id: sub.id }, data: { stock: { decrement: 1 } } });
    await this.audit.log(user.tenantId, user.name, 'Operasyon', `#${draw.publicNo} takvime eklendi.`);
    return draw;
  }

  async createTenantDraw(user: AuthUser, body: any) {
    if (user.role !== Role.TENANT_ADMIN) throw new ForbiddenException();
    const supplier = await this.prisma.supplier.findFirst({ where: { tenantId: user.tenantId } });
    if (!supplier) throw new BadRequestException('Kiracı tedarikçi kaydı yok.');
    const duration = DURATIONS[body.durationType] || DURATIONS.DAILY;
    const last = await this.prisma.draw.findFirst({ where: { tenantId: user.tenantId }, orderBy: { publicNo: 'desc' } });
    const startsAt = body.startsAt ? new Date(body.startsAt) : new Date();
    const endsAt = new Date(startsAt.getTime() + duration.ms);
    const status = startsAt <= new Date() ? DrawStatus.ACTIVE : DrawStatus.UPCOMING;
    const draw = await this.prisma.draw.create({
      data: {
        tenantId: user.tenantId,
        publicNo: (last?.publicNo || 100) + 1,
        supplierId: supplier.id,
        name: String(body.name || '').trim(),
        category: body.category || 'Genel',
        kind: body.kind || 'speaker',
        marketValue: Number(body.marketValue) || 0,
        cost: Number(body.cost) || 0,
        expense: Number(body.expense) || 0,
        ticketPrice: Number(body.ticketPrice),
        ticketCount: Math.floor(Number(body.ticketCount)),
        status,
        durationType: duration.type,
        startsAt,
        endsAt,
        originalEndsAt: endsAt,
      },
    });
    if (!draw.name || !(Number(body.ticketPrice) > 0) || !(draw.ticketCount > 0)) {
      await this.prisma.draw.delete({ where: { id: draw.id } });
      throw new BadRequestException('Çekiliş bilgileri eksik.');
    }
    await this.audit.log(user.tenantId, user.name, 'Kiracı', `#${draw.publicNo} çekilişi oluşturuldu.`);
    return draw;
  }

  partners(user: AuthUser) {
    return this.prisma.supplier.findMany({
      where: { tenantId: user.tenantId },
      include: { submissions: true, draws: true },
    });
  }

  async people(user: AuthUser) {
    const memberships = await this.prisma.membership.findMany({
      where: { tenantId: user.tenantId },
      include: { user: true },
    });
    const wallets = await this.prisma.wallet.findMany({ where: { tenantId: user.tenantId } });
    return memberships.map((m) => ({
      publicCode: m.user.publicCode,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      balance: money(wallets.find((w) => w.userId === m.userId)?.balance),
    }));
  }

  deliveries(user: AuthUser) {
    return this.prisma.delivery.findMany({
      where: { tenantId: user.tenantId },
      include: { draw: { include: { supplier: true } } },
    });
  }

  async markDelivered(user: AuthUser, drawId: string) {
    this.assertAdmin(user);
    const delivery = await this.prisma.delivery.findFirst({ where: { drawId, tenantId: user.tenantId } });
    if (!delivery) throw new NotFoundException();
    await this.prisma.delivery.update({
      where: { id: delivery.id },
      data: { delivered: true, deliveredAt: new Date() },
    });
    await this.audit.log(user.tenantId, user.name, 'Lojistik', `Teslimat tamamlandı.`);
    return { ok: true };
  }

  logs(user: AuthUser) {
    return this.prisma.auditLog.findMany({
      where: { tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async financeSummary(user: AuthUser) {
    const draws = await this.prisma.draw.findMany({ where: { tenantId: user.tenantId } });
    const done = draws.filter((d) => d.status === 'DONE');
    const cancelled = draws.filter((d) => d.status === 'CANCELLED');
    const gross = done.reduce((s, d) => s + d.soldCount * money(d.ticketPrice), 0);
    const cost = done.reduce((s, d) => s + money(d.cost), 0);
    const expense = done.reduce((s, d) => s + money(d.expense), 0);
    const wallets = await this.prisma.wallet.findMany({ where: { tenantId: user.tenantId } });
    const grants = await this.prisma.consolationGrant.findMany({ where: { tenantId: user.tenantId } });
    return {
      gross,
      cost,
      expense,
      modelDiff: gross - cost - expense,
      cancelledGross: cancelled.reduce((s, d) => s + d.soldCount * money(d.ticketPrice), 0),
      walletLiability: wallets.reduce((s, w) => s + money(w.balance), 0),
      consolationGrants: grants.length,
      consolationTickets: grants.reduce((s, g) => s + g.ticketsGranted, 0),
      note: 'Kısmi nakit iade yoktur. Model fark vergi ve izin öncesidir; kullanıcı bakiyesi şirket kârı değildir.',
    };
  }

  async payments(user: AuthUser) {
    const withdrawals = await this.prisma.withdrawal.findMany({
      where: { tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: withdrawals.map((w) => w.userId) } },
    });
    const payouts = await this.prisma.supplierPayout.findMany({
      where: { tenantId: user.tenantId },
      include: { draw: { include: { supplier: true, delivery: true } } },
    });
    return {
      withdrawals: withdrawals.map((w) => ({
        ...w,
        amount: money(w.amount),
        userName: users.find((u) => u.id === w.userId)?.name,
        publicCode: users.find((u) => u.id === w.userId)?.publicCode,
      })),
      payouts: payouts.map((p) => ({
        id: p.id,
        amount: money(p.amount),
        status: p.status,
        product: p.draw.name,
        supplierName: p.draw.supplier.name,
        delivered: p.draw.delivery?.delivered ?? false,
      })),
    };
  }

  async prepareWithdraw(user: AuthUser, id: string) {
    if (user.role !== Role.FINANCE) throw new ForbiddenException();
    const row = await this.prisma.withdrawal.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!row || row.status !== PaymentStatus.PENDING) throw new BadRequestException();
    await this.prisma.withdrawal.update({ where: { id }, data: { status: PaymentStatus.PREPARED } });
    await this.audit.log(user.tenantId, user.name, 'Finans', 'Çekim talebi hazırlandı.');
    return { ok: true };
  }

  async approveWithdraw(user: AuthUser, id: string) {
    if (user.role !== Role.FINANCE_APPROVER) throw new ForbiddenException();
    const row = await this.prisma.withdrawal.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!row || row.status !== PaymentStatus.PREPARED) throw new BadRequestException('Önce finans hazırlamalı.');
    await this.prisma.withdrawal.update({ where: { id }, data: { status: PaymentStatus.PAID } });
    await this.prisma.ledgerEntry.create({
      data: {
        tenantId: user.tenantId,
        userId: row.userId,
        kind: 'WITHDRAW_PAID',
        amount: 0,
        label: 'Sanal çekim ikinci onayla tamamlandı',
      },
    });
    await this.audit.log(user.tenantId, user.name, 'Finans onay', 'Çekim ikinci onayla kapandı.');
    return { ok: true };
  }

  async preparePayout(user: AuthUser, id: string) {
    if (user.role !== Role.FINANCE) throw new ForbiddenException();
    const row = await this.prisma.supplierPayout.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { draw: { include: { delivery: true } } },
    });
    if (!row || row.status !== PaymentStatus.PENDING || !row.draw.delivery?.delivered) {
      throw new BadRequestException('Teslimat tamamlanmadan ödeme hazırlanamaz.');
    }
    await this.prisma.supplierPayout.update({ where: { id }, data: { status: PaymentStatus.PREPARED } });
    await this.audit.log(user.tenantId, user.name, 'Finans', 'Tedarikçi ödemesi hazırlandı.');
    return { ok: true };
  }

  async approvePayout(user: AuthUser, id: string) {
    if (user.role !== Role.FINANCE_APPROVER) throw new ForbiddenException();
    const row = await this.prisma.supplierPayout.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!row || row.status !== PaymentStatus.PREPARED) throw new BadRequestException();
    await this.prisma.supplierPayout.update({ where: { id }, data: { status: PaymentStatus.PAID } });
    await this.audit.log(user.tenantId, user.name, 'Finans onay', 'Tedarikçi ödemesi onaylandı.');
    return { ok: true };
  }

  ledger(user: AuthUser) {
    return this.prisma.ledgerEntry.findMany({
      where: { tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' },
      take: 120,
    });
  }

  async supplierHome(user: AuthUser) {
    if (!user.supplierId) throw new ForbiddenException();
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: user.supplierId, tenantId: user.tenantId },
    });
    const submissions = await this.prisma.productSubmission.findMany({
      where: { tenantId: user.tenantId, supplierId: user.supplierId },
    });
    const draws = await this.prisma.draw.findMany({
      where: { tenantId: user.tenantId, supplierId: user.supplierId },
      include: { delivery: true, payout: true },
    });
    return { supplier, submissions, draws };
  }

  async submitProduct(user: AuthUser, body: any) {
    if (user.role !== Role.SUPPLIER || !user.supplierId) throw new ForbiddenException();
    const name = String(body.name || '').trim();
    if (!name) throw new BadRequestException('Ürün adı gerekli.');
    const row = await this.prisma.productSubmission.create({
      data: {
        tenantId: user.tenantId,
        supplierId: user.supplierId,
        name,
        category: body.category || 'Elektronik',
        kind: body.kind || 'speaker',
        marketValue: Number(body.marketValue) || 0,
        cost: Number(body.cost) || 0,
        stock: Math.max(1, Math.floor(Number(body.stock) || 1)),
        note: body.note || '',
      },
    });
    await this.audit.log(user.tenantId, user.name, 'Tedarikçi', `${name} teklifi gönderildi.`);
    return row;
  }

  async tenantSettings(user: AuthUser) {
    return this.prisma.tenant.findUnique({ where: { id: user.tenantId } });
  }

  async updateTenant(user: AuthUser, body: any) {
    this.assertAdmin(user);
    const data: any = {};
    if (body.brandName) data.brandName = body.brandName;
    if (body.tagline) data.tagline = body.tagline;
    if (body.primaryColor) data.primaryColor = body.primaryColor;
    if (body.accentColor) data.accentColor = body.accentColor;
    if (body.consolationRate !== undefined) data.consolationRate = Number(body.consolationRate);
    if (body.consolationTickets !== undefined) data.consolationTickets = Math.max(1, Number(body.consolationTickets));
    if (body.creditExpiryDays !== undefined) data.creditExpiryDays = Math.max(1, Number(body.creditExpiryDays));
    const tenant = await this.prisma.tenant.update({ where: { id: user.tenantId }, data });
    await this.audit.log(user.tenantId, user.name, 'Yönetim', 'Kiracı ayarları güncellendi.');
    return tenant;
  }

  async listTenants(user: AuthUser) {
    if (user.role !== Role.PLATFORM_ADMIN) throw new ForbiddenException();
    return this.prisma.tenant.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async demoFill(user: AuthUser, drawId: string) {
    this.assertAdmin(user);
    const draw = await this.prisma.draw.findFirst({ where: { id: drawId, tenantId: user.tenantId } });
    if (!draw || draw.status !== 'ACTIVE') throw new BadRequestException('Aktif çekiliş gerekli.');
    const remain = draw.ticketCount - draw.soldCount;
    if (remain <= 0) return { ok: true };
    const poolCode = 'KTL-HAVUZ';
    for (let i = 0; i < remain; i++) {
      await this.prisma.ticket.create({
        data: {
          tenantId: user.tenantId,
          drawId: draw.id,
          userId: null,
          publicCode: poolCode,
          number: draw.soldCount + 1 + i,
          paidCash: draw.ticketPrice,
        },
      });
    }
    await this.prisma.draw.update({ where: { id: draw.id }, data: { soldCount: draw.ticketCount } });
    await this.audit.log(user.tenantId, user.name, 'Demo', `#${draw.publicNo} kalan biletler demo havuzuyla dolduruldu.`);
    return { filled: remain };
  }
}
