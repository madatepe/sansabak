import { BadRequestException, ForbiddenException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { CircleMemberStatus, CircleStatus, LedgerKind, Role } from '@prisma/client';
import { createHash, randomBytes, randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth.types';
import { money } from '../common/money';

const MONTH_MS = 30 * 86400000;

@Injectable()
export class CirclesService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async onModuleInit() {
    const tenants = await this.prisma.tenant.findMany({ select: { id: true } });
    for (const tenant of tenants) {
      const count = await this.prisma.goldCircle.count({ where: { tenantId: tenant.id } });
      if (count > 0) continue;
      await this.prisma.goldCircle.create({
        data: {
          tenantId: tenant.id,
          publicNo: 1,
          name: 'Oyun konsolu altın günü',
          prizeName: 'Oyun konsolu',
          kind: 'console',
          marketValue: 50000,
          seatCount: 12,
          monthlyAmount: 5000,
          drawEveryDays: 14,
          status: CircleStatus.OPEN,
        },
      });
    }
  }

  private sha(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }

  private serialize(circle: any, userId?: string) {
    const members = circle.members || [];
    const mine = userId ? members.find((m: any) => m.userId === userId) : null;
    const waiting = members.filter((m: any) => !m.wonAt).length;
    return {
      id: circle.id,
      publicNo: circle.publicNo,
      name: circle.name,
      prizeName: circle.prizeName,
      kind: circle.kind,
      marketValue: money(circle.marketValue),
      seatCount: circle.seatCount,
      monthlyAmount: money(circle.monthlyAmount),
      drawEveryDays: circle.drawEveryDays,
      status: circle.status,
      filledCount: circle.filledCount,
      remainingSeats: Math.max(0, circle.seatCount - circle.filledCount),
      round: circle.round,
      nextDrawAt: circle.nextDrawAt,
      nextChargeAt: circle.nextChargeAt,
      waitingWinners: waiting,
      joined: !!mine,
      mySeat: mine?.seatNo ?? null,
      myStatus: mine?.status ?? null,
      won: !!mine?.wonAt,
      members: members
        .slice()
        .sort((a: any, b: any) => a.seatNo - b.seatNo)
        .map((m: any) => ({
          seatNo: m.seatNo,
          publicCode: m.publicCode,
          status: m.status,
          wonRound: m.wonRound,
          mine: m.userId === userId,
        })),
      rounds: (circle.rounds || [])
        .slice()
        .sort((a: any, b: any) => a.roundNo - b.roundNo)
        .map((r: any) => ({
          roundNo: r.roundNo,
          winnerPublic: r.winnerPublic,
          seedHash: r.seedHash,
          drawnAt: r.drawnAt,
          delivered: r.delivered,
          mine: r.winnerUserId === userId,
        })),
    };
  }

  async list(user: AuthUser) {
    await this.tick();
    const circles = await this.prisma.goldCircle.findMany({
      where: { tenantId: user.tenantId },
      include: { members: true, rounds: true },
      orderBy: { publicNo: 'asc' },
    });
    return circles.map((circle) => this.serialize(circle, user.userId));
  }

  async detail(user: AuthUser, id: string) {
    await this.tick();
    const circle = await this.prisma.goldCircle.findFirst({
      where: { id, tenantId: user.tenantId },
      include: { members: true, rounds: true },
    });
    if (!circle) throw new NotFoundException('Altın günü bulunamadı.');
    return this.serialize(circle, user.userId);
  }

  async join(user: AuthUser, id: string) {
    if (user.role !== Role.PARTICIPANT) throw new ForbiddenException('Yalnızca katılımcı altın gününe katılabilir.');
    await this.tick();
    const amountCircle = await this.prisma.goldCircle.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!amountCircle) throw new NotFoundException('Altın günü bulunamadı.');

    await this.prisma.$transaction(async (tx) => {
      const circle = await tx.goldCircle.findFirst({ where: { id, tenantId: user.tenantId } });
      if (!circle || circle.status !== CircleStatus.OPEN) throw new BadRequestException('Bu altın günü yeni katılıma kapalı.');
      if (circle.filledCount >= circle.seatCount) throw new BadRequestException('Kontenjan doldu.');
      const existing = await tx.goldMember.findUnique({ where: { circleId_userId: { circleId: circle.id, userId: user.userId } } });
      if (existing) throw new BadRequestException('Bu altın gününe zaten katıldın.');

      const price = money(circle.monthlyAmount);
      const wallet = await tx.wallet.findUnique({
        where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
      });
      if (!wallet) throw new BadRequestException('Ana bakiye yetersiz.');
      const paid = await tx.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: price } },
        data: { balance: { decrement: price } },
      });
      if (paid.count !== 1) throw new BadRequestException('Ana bakiye yetersiz.');

      const claimed = await tx.goldCircle.updateMany({
        where: { id: circle.id, status: CircleStatus.OPEN, filledCount: circle.filledCount },
        data: { filledCount: { increment: 1 } },
      });
      if (claimed.count !== 1) throw new BadRequestException('Koltuk az önce doldu. Tekrar dene.');

      const now = new Date();
      const seatNo = circle.filledCount + 1;
      await tx.ledgerEntry.create({
        data: {
          tenantId: user.tenantId,
          userId: user.userId,
          kind: LedgerKind.CIRCLE_DUE,
          amount: -price,
          label: `#${circle.publicNo} altın günü ilk aidat`,
        },
      });
      await tx.goldMember.create({
        data: {
          tenantId: user.tenantId,
          circleId: circle.id,
          userId: user.userId,
          publicCode: user.publicCode,
          seatNo,
          paidThrough: new Date(now.getTime() + MONTH_MS),
        },
      });
      if (seatNo >= circle.seatCount) {
        await tx.goldCircle.update({
          where: { id: circle.id },
          data: {
            status: CircleStatus.ACTIVE,
            nextDrawAt: new Date(now.getTime() + circle.drawEveryDays * 86400000),
            nextChargeAt: new Date(now.getTime() + MONTH_MS),
          },
        });
      }
    });

    await this.audit.log(user.tenantId, user.name, 'Altın günü', 'Altın gününe katıldı.');
    return this.detail(user, id);
  }

  async create(user: AuthUser, body: { name: string; prizeName: string; marketValue: number; seatCount: number; monthlyAmount: number }) {
    if (user.role !== Role.PLATFORM_ADMIN && user.role !== Role.TENANT_ADMIN) {
      throw new ForbiddenException('Altın günü açma yetkin yok.');
    }
    const seatCount = Math.floor(Number(body.seatCount));
    const monthlyAmount = Number(body.monthlyAmount);
    const marketValue = Number(body.marketValue);
    if (!body.name?.trim() || !body.prizeName?.trim()) throw new BadRequestException('Ad ve ödül gerekli.');
    if (!Number.isInteger(seatCount) || seatCount < 2) throw new BadRequestException('En az 2 kişilik kontenjan girin.');
    if (!(monthlyAmount > 0) || !(marketValue > 0)) throw new BadRequestException('Tutarlar geçersiz.');
    const last = await this.prisma.goldCircle.findFirst({ where: { tenantId: user.tenantId }, orderBy: { publicNo: 'desc' } });
    const circle = await this.prisma.goldCircle.create({
      data: {
        tenantId: user.tenantId,
        publicNo: (last?.publicNo || 0) + 1,
        name: body.name.trim(),
        prizeName: body.prizeName.trim(),
        marketValue,
        seatCount,
        monthlyAmount,
        drawEveryDays: 14,
      },
    });
    await this.audit.log(user.tenantId, user.name, 'Altın günü', `#${circle.publicNo} açıldı.`);
    return this.detail(user, circle.id);
  }

  async drawNow(user: AuthUser, id: string) {
    if (user.role !== Role.PLATFORM_ADMIN) throw new ForbiddenException('Turu yalnızca yönetim çekebilir.');
    const circle = await this.prisma.goldCircle.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!circle) throw new NotFoundException('Altın günü bulunamadı.');
    if (circle.status !== CircleStatus.ACTIVE) throw new BadRequestException('Tur için günün dolu ve aktif olması gerekir.');
    const winner = await this.drawRound(circle.id, new Date(), true);
    if (!winner) throw new BadRequestException('Kura çekilemedi. Aidatı güncel ve henüz kazanmamış katılımcı gerekir.');
    return this.detail(user, id);
  }

  private async chargeDue(circleId: string, now: Date) {
    const circle = await this.prisma.goldCircle.findUnique({ where: { id: circleId }, include: { members: true } });
    if (!circle || circle.status !== CircleStatus.ACTIVE || !circle.nextChargeAt || circle.nextChargeAt > now) return;
    const price = money(circle.monthlyAmount);
    for (const member of circle.members) {
      if (member.paidThrough > now) continue;
      await this.prisma.$transaction(async (tx) => {
        const wallet = await tx.wallet.findUnique({
          where: { tenantId_userId: { tenantId: member.tenantId, userId: member.userId } },
        });
        const paid = wallet
          ? await tx.wallet.updateMany({
              where: { id: wallet.id, balance: { gte: price } },
              data: { balance: { decrement: price } },
            })
          : { count: 0 };
        if (paid.count !== 1) {
          if (!member.wonAt) {
            await tx.goldMember.update({ where: { id: member.id }, data: { status: CircleMemberStatus.PAST_DUE } });
          }
          return;
        }
        await tx.ledgerEntry.create({
          data: {
            tenantId: member.tenantId,
            userId: member.userId,
            kind: LedgerKind.CIRCLE_DUE,
            amount: -price,
            label: `#${circle.publicNo} altın günü aidatı`,
          },
        });
        await tx.goldMember.update({
          where: { id: member.id },
          data: {
            paidThrough: new Date(now.getTime() + MONTH_MS),
            status: member.wonAt ? CircleMemberStatus.WON : CircleMemberStatus.ACTIVE,
          },
        });
      });
    }
    const unpaid = await this.prisma.goldMember.count({
      where: { circleId, paidThrough: { lte: now } },
    });
    if (unpaid === 0) {
      await this.prisma.goldCircle.update({
        where: { id: circleId },
        data: { nextChargeAt: new Date(now.getTime() + MONTH_MS) },
      });
    }
  }

  async drawRound(circleId: string, now = new Date(), force = false) {
    const circle = await this.prisma.goldCircle.findUnique({
      where: { id: circleId },
      include: { members: true, rounds: true },
    });
    if (!circle || circle.status !== CircleStatus.ACTIVE) return null;
    if (!force && circle.nextDrawAt && circle.nextDrawAt > now) return null;

    const eligible = circle.members.filter((m) => !m.wonAt && m.status !== CircleMemberStatus.PAST_DUE && m.paidThrough > now);
    if (eligible.length === 0) return null;

    const seed = randomBytes(32);
    const seedHex = seed.toString('hex');
    const winner = eligible[randomInt(eligible.length)];
    const roundNo = circle.round + 1;
    const remainingAfter = eligible.length - 1;

    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.goldCircle.findUnique({ where: { id: circleId } });
      if (!locked || locked.status !== CircleStatus.ACTIVE || locked.round !== circle.round) return;
      await tx.goldMember.update({
        where: { id: winner.id },
        data: { status: CircleMemberStatus.WON, wonAt: now, wonRound: roundNo },
      });
      await tx.goldRound.create({
        data: {
          tenantId: circle.tenantId,
          circleId: circle.id,
          roundNo,
          winnerUserId: winner.userId,
          winnerPublic: winner.publicCode,
          seedHex,
          seedHash: this.sha(seedHex),
          drawnAt: now,
        },
      });
      await tx.goldCircle.update({
        where: { id: circle.id },
        data: {
          round: roundNo,
          status: remainingAfter === 0 ? CircleStatus.DONE : CircleStatus.ACTIVE,
          nextDrawAt: remainingAfter === 0 ? null : new Date(now.getTime() + circle.drawEveryDays * 86400000),
        },
      });
      for (const member of circle.members) {
        await tx.notification.create({
          data: {
            tenantId: circle.tenantId,
            userId: member.userId,
            title: member.userId === winner.userId ? 'Altın gününü kazandın' : 'Altın günü kurası çekildi',
            body:
              member.userId === winner.userId
                ? `${circle.prizeName} bu turda senin. Bu ödülü bir kez alırsın.`
                : `${circle.name} turunda ${winner.publicCode} kazandı. Sıradaki kura henüz kazanmayanlar arasında.`,
          },
        });
      }
    });

    await this.audit.log(circle.tenantId, 'Sistem', 'Altın günü', `#${circle.publicNo} tur ${roundNo}: ${winner.publicCode}`);
    return winner;
  }

  async tick(now = new Date()) {
    const active = await this.prisma.goldCircle.findMany({ where: { status: CircleStatus.ACTIVE } });
    for (const circle of active) {
      await this.chargeDue(circle.id, now);
      if (circle.nextDrawAt && circle.nextDrawAt <= now) await this.drawRound(circle.id, now);
    }
  }
}
