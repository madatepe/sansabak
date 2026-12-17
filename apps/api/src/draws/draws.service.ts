import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DrawStatus, LedgerKind, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import { WalletService } from '../wallet/wallet.service';
import { DrawEngineService } from './draw-engine.service';
import { AuthUser } from '../common/auth.types';
import { money, roundMoney } from '../common/money';

const DURATION_LABEL: Record<string, string> = {
  MINUTES_15: '15 dakika',
  HOURLY: 'Saatlik',
  DAILY: 'Günlük',
  WEEKLY: 'Haftalık',
};

@Injectable()
export class DrawsService {
  constructor(
    private prisma: PrismaService,
    private wallet: WalletService,
    private engine: DrawEngineService,
    private audit: AuditService,
    private game: GamificationService,
  ) {}

  serializeDraw(draw: any, userId?: string) {
    const remain = Math.max(0, draw.ticketCount - draw.soldCount);
    const myTickets = userId ? (draw.tickets || []).filter((t: any) => t.userId === userId) : [];
    return {
      id: draw.id,
      publicNo: draw.publicNo,
      name: draw.name,
      category: draw.category,
      kind: draw.kind,
      supplierName: draw.supplier?.name,
      supplierId: draw.supplierId,
      marketValue: money(draw.marketValue),
      ticketPrice: money(draw.ticketPrice),
      ticketCount: draw.ticketCount,
      soldCount: draw.soldCount,
      remaining: remain,
      soldPct: Math.min(100, Math.round((draw.soldCount / draw.ticketCount) * 1000) / 10),
      status: draw.status,
      durationType: draw.durationType,
      durationLabel: DURATION_LABEL[draw.durationType] || draw.durationType,
      startsAt: draw.startsAt,
      endsAt: draw.endsAt,
      extended: draw.extended,
      winnerTicketNo: draw.winnerTicketNo,
      winnerPublic: draw.winnerPublic,
      delivered: draw.delivery?.delivered ?? false,
      myTicketCount: myTickets.length,
      myTicketNumbers: myTickets.map((t: any) => t.number).sort((a: number, b: number) => a - b),
      oddsLabel: `1 / ${draw.ticketCount}`,
    };
  }

  async list(tenantId: string, userId?: string) {
    await this.engine.tick();
    const draws = await this.prisma.draw.findMany({
      where: { tenantId },
      include: { supplier: true, delivery: true, tickets: userId ? { where: { userId } } : false },
      orderBy: [{ status: 'asc' }, { publicNo: 'asc' }],
    });
    return draws.map((d) => this.serializeDraw(d, userId));
  }

  async detail(tenantId: string, id: string, user?: AuthUser) {
    await this.engine.tick();
    const draw = await this.prisma.draw.findFirst({
      where: { id, tenantId },
      include: {
        supplier: true,
        delivery: true,
        result: true,
        tickets: user ? { where: { userId: user.userId } } : false,
        grants: user ? { where: { userId: user.userId } } : false,
      },
    });
    if (!draw) throw new NotFoundException('Çekiliş bulunamadı.');
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    let quoteCredits = 0;
    if (user) {
      await this.wallet.expireCredits(tenantId, user.userId);
      const credits = await this.prisma.ticketCredit.findMany({
        where: {
          tenantId,
          userId: user.userId,
          remaining: { gt: 0 },
          expiresAt: { gt: new Date() },
        },
      });
      quoteCredits = this.wallet
        .eligibleCredits(credits, money(draw.ticketPrice))
        .reduce((s, c) => s + c.remaining, 0);
    }
    return {
      ...this.serializeDraw(draw, user?.userId),
      rules: {
        consolationRate: money(tenant?.consolationRate),
        consolationTickets: tenant?.consolationTickets ?? 1,
        creditExpiryDays: tenant?.creditExpiryDays ?? 90,
        partialCashRefund: false,
        cancelRefund: true,
      },
      eligibleCredits: quoteCredits,
      result: draw.result
        ? {
            winningTicketNo: draw.result.winningTicketNo,
            winnerPublic: draw.result.winnerPublic,
            seedHash: draw.result.seedHash,
            ticketListHash: draw.result.ticketListHash,
            consolationHash: draw.result.consolationHash,
            createdAt: draw.result.createdAt,
            note: 'Bu kayıt kriptografik özet içerir; bağımsız dış doğrulama henüz entegre değildir.',
          }
        : null,
      myGrant: draw.grants?.[0]
        ? { ticketsGranted: draw.grants[0].ticketsGranted, maxTicketPrice: money(draw.grants[0].maxTicketPrice) }
        : null,
      won: user ? draw.winnerUserId === user.userId : false,
    };
  }

  async quote(user: AuthUser, drawId: string, quantityRaw: number) {
    const quantity = Math.floor(Number(quantityRaw));
    const draw = await this.prisma.draw.findFirst({ where: { id: drawId, tenantId: user.tenantId } });
    if (!draw) throw new NotFoundException('Çekiliş bulunamadı.');
    if (!Number.isInteger(quantity) || quantity < 1) throw new BadRequestException('Geçerli adet girin.');
    await this.wallet.expireCredits(user.tenantId, user.userId);
    const credits = await this.prisma.ticketCredit.findMany({
      where: { tenantId: user.tenantId, userId: user.userId, remaining: { gt: 0 }, expiresAt: { gt: new Date() } },
      orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
    });
    const eligible = this.wallet.eligibleCredits(credits, money(draw.ticketPrice)).reduce((s, c) => s + c.remaining, 0);
    const creditUse = Math.min(quantity, eligible);
    const cashTickets = quantity - creditUse;
    const cashTotal = roundMoney(cashTickets * money(draw.ticketPrice));
    const wallet = await this.prisma.wallet.findUnique({
      where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
    });
    return {
      quantity,
      creditUse,
      cashTickets,
      cashTotal,
      ticketPrice: money(draw.ticketPrice),
      odds: `${quantity} / ${draw.ticketCount}`,
      remaining: draw.ticketCount - draw.soldCount,
      balance: money(wallet?.balance),
      canAfford: cashTotal <= money(wallet?.balance) + 1e-9,
      loseNote: 'Şansın bu turda da açık. Katıldığın her çekiliş yeni bir fırsat.',
    };
  }

  async buy(user: AuthUser, drawId: string, quantityRaw: number) {
    if (user.role !== Role.PARTICIPANT) throw new ForbiddenException('Yalnızca katılımcı bilet alabilir.');
    const quantity = Math.floor(Number(quantityRaw));
    if (!Number.isInteger(quantity) || quantity < 1) throw new BadRequestException('Geçerli adet girin.');

    await this.engine.tick();
    await this.wallet.expireCredits(user.tenantId, user.userId);

    const result = await this.prisma.$transaction(async (tx) => {
      const draw = await tx.draw.findFirst({ where: { id: drawId, tenantId: user.tenantId } });
      if (!draw || draw.status !== DrawStatus.ACTIVE) throw new BadRequestException('Çekiliş katılıma açık değil.');
      const remain = draw.ticketCount - draw.soldCount;
      if (quantity > remain) throw new BadRequestException('Yeterli bilet kalmadı.');

      const price = money(draw.ticketPrice);
      const credits = await tx.ticketCredit.findMany({
        where: {
          tenantId: user.tenantId,
          userId: user.userId,
          remaining: { gt: 0 },
          expiresAt: { gt: new Date() },
        },
        orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
      });
      const eligible = credits.filter((c) => money(c.maxTicketPrice) + 1e-9 >= price);
      let needCredits = Math.min(quantity, eligible.reduce((s, c) => s + c.remaining, 0));
      const cashTickets = quantity - needCredits;
      const cashTotal = roundMoney(cashTickets * price);

      const wallet = await tx.wallet.findUnique({
        where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
      });
      if (!wallet || money(wallet.balance) + 1e-9 < cashTotal) {
        throw new BadRequestException('Ana bakiye yetersiz.');
      }

      const creditPlan: { creditId: string; take: number }[] = [];
      let left = needCredits;
      for (const credit of eligible) {
        if (left <= 0) break;
        const take = Math.min(left, credit.remaining);
        creditPlan.push({ creditId: credit.id, take });
        left -= take;
      }

      if (cashTotal > 0) {
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { decrement: cashTotal } },
        });
        await tx.ledgerEntry.create({
          data: {
            tenantId: user.tenantId,
            userId: user.userId,
            kind: LedgerKind.TICKET_CASH,
            amount: -cashTotal,
            label: `#${draw.publicNo} bilet alımı`,
            drawId: draw.id,
          },
        });
      }

      const createdNumbers: number[] = [];
      let nextNumber = draw.soldCount + 1;
      for (const step of creditPlan) {
        await tx.ticketCredit.update({
          where: { id: step.creditId },
          data: { remaining: { decrement: step.take } },
        });
        for (let i = 0; i < step.take; i++) {
          await tx.ticket.create({
            data: {
              tenantId: user.tenantId,
              drawId: draw.id,
              userId: user.userId,
              publicCode: user.publicCode,
              number: nextNumber,
              paidCash: 0,
              creditId: step.creditId,
            },
          });
          createdNumbers.push(nextNumber);
          nextNumber += 1;
        }
        await tx.ledgerEntry.create({
          data: {
            tenantId: user.tenantId,
            userId: user.userId,
            kind: LedgerKind.CREDIT_SPEND,
            amount: 0,
            credits: -step.take,
            label: `#${draw.publicNo} bilet hakkı kullanımı`,
            drawId: draw.id,
          },
        });
      }
      for (let i = 0; i < cashTickets; i++) {
        await tx.ticket.create({
          data: {
            tenantId: user.tenantId,
            drawId: draw.id,
            userId: user.userId,
            publicCode: user.publicCode,
            number: nextNumber,
            paidCash: price,
          },
        });
        createdNumbers.push(nextNumber);
        nextNumber += 1;
      }

      await tx.draw.update({
        where: { id: draw.id },
        data: { soldCount: { increment: quantity } },
      });

      return { drawId: draw.id, publicNo: draw.publicNo, numbers: createdNumbers, creditUse: needCredits, cashTotal };
    });

    await this.game.onParticipate(user.tenantId, user.userId);
    await this.audit.log(user.tenantId, user.name, 'Katılım', `#${result.publicNo} için ${quantity} bilet alındı.`);
    const finished = await this.engine.finishIfFull(result.drawId);
    const detail = await this.detail(user.tenantId, drawId, user);
    return { purchase: result, finished: !!finished, draw: detail };
  }

  async myTickets(user: AuthUser) {
    const tickets = await this.prisma.ticket.findMany({
      where: { tenantId: user.tenantId, userId: user.userId },
      include: { draw: { include: { supplier: true, grants: { where: { userId: user.userId } } } } },
      orderBy: { createdAt: 'desc' },
    });
    const grouped = new Map<string, any>();
    for (const t of tickets) {
      const row = grouped.get(t.drawId) || {
        drawId: t.drawId,
        publicNo: t.draw.publicNo,
        name: t.draw.name,
        status: t.draw.status,
        ticketPrice: money(t.draw.ticketPrice),
        numbers: [] as number[],
        cashSpent: 0,
        creditsUsed: 0,
        winnerTicketNo: t.draw.winnerTicketNo,
        won: t.draw.winnerUserId === user.userId,
        grant: t.draw.grants[0] ? t.draw.grants[0].ticketsGranted : 0,
      };
      row.numbers.push(t.number);
      row.cashSpent += money(t.paidCash);
      if (t.creditId) row.creditsUsed += 1;
      grouped.set(t.drawId, row);
    }
    return [...grouped.values()].map((r) => ({ ...r, numbers: r.numbers.sort((a: number, b: number) => a - b) }));
  }

  async pulse(slug = 'sansabak') {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) return { winnersToday: 0, winnersTotal: 0, activeDraws: 0, latest: null };
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const start = new Date(`${day}T00:00:00+03:00`);
    const done = await this.prisma.draw.findMany({
      where: { tenantId: tenant.id, status: DrawStatus.DONE },
      include: { result: true },
      orderBy: { publicNo: 'desc' },
    });
    const today = done.filter((d) => (d.result?.createdAt || d.createdAt) >= start);
    const latest = done[0];
    return {
      winnersToday: new Set(today.map((d) => d.winnerPublic).filter(Boolean)).size,
      winnersTotal: new Set(done.map((d) => d.winnerPublic).filter(Boolean)).size,
      activeDraws: await this.prisma.draw.count({ where: { tenantId: tenant.id, status: DrawStatus.ACTIVE } }),
      latest: latest ? { name: latest.name, winnerPublic: latest.winnerPublic } : null,
    };
  }

  async results(tenantId: string) {
    const draws = await this.prisma.draw.findMany({
      where: { tenantId, status: { in: [DrawStatus.DONE, DrawStatus.CANCELLED] } },
      include: { supplier: true, delivery: true, result: true },
      orderBy: { publicNo: 'desc' },
    });
    return draws.map((d) => ({
      ...this.serializeDraw(d),
      result: d.result
        ? {
            winningTicketNo: d.result.winningTicketNo,
            winnerPublic: d.result.winnerPublic,
            seedHash: d.result.seedHash,
            ticketListHash: d.result.ticketListHash,
          }
        : null,
    }));
  }

  async trust(tenantId: string) {
    const draws = await this.prisma.draw.findMany({
      where: { tenantId },
      include: { delivery: true, result: true, grants: true },
    });
    const done = draws.filter((d) => d.status === 'DONE');
    const cancelled = draws.filter((d) => d.status === 'CANCELLED');
    return {
      completed: done.length,
      cancelled: cancelled.length,
      prizeValue: done.reduce((s, d) => s + money(d.marketValue), 0),
      uniqueWinners: new Set(done.map((d) => d.winnerPublic).filter(Boolean)).size,
      deliveryRate: done.length ? done.filter((d) => d.delivery?.delivered).length / done.length : 0,
      consolationGrants: done.reduce((s, d) => s + d.grants.length, 0),
      independentVerification: false,
      fillRule: '100%',
      results: done.map((d) => ({
        publicNo: d.publicNo,
        name: d.name,
        winningTicketNo: d.winnerTicketNo,
        winnerPublic: d.winnerPublic,
        seedHash: d.result?.seedHash,
        delivered: d.delivery?.delivered ?? false,
      })),
    };
  }
}
