import { BadRequestException, Injectable } from '@nestjs/common';
import { LedgerKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth.types';
import { money, roundMoney } from '../common/money';

@Injectable()
export class WalletService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async expireCredits(tenantId: string, userId?: string) {
    const now = new Date();
    const stale = await this.prisma.ticketCredit.findMany({
      where: {
        tenantId,
        remaining: { gt: 0 },
        expiresAt: { lte: now },
        ...(userId ? { userId } : {}),
      },
    });
    for (const credit of stale) {
      await this.prisma.$transaction(async (tx) => {
        const fresh = await tx.ticketCredit.findUnique({ where: { id: credit.id } });
        if (!fresh || fresh.remaining <= 0 || fresh.expiresAt > now) return;
        await tx.ticketCredit.update({ where: { id: credit.id }, data: { remaining: 0 } });
        await tx.ledgerEntry.create({
          data: {
            tenantId,
            userId: credit.userId,
            kind: LedgerKind.CREDIT_EXPIRE,
            amount: 0,
            credits: -fresh.remaining,
            label: 'Süresi dolan bilet hakkı',
            drawId: credit.sourceDrawId,
          },
        });
      });
    }
  }

  async snapshot(user: AuthUser) {
    await this.expireCredits(user.tenantId, user.userId);
    const wallet = await this.prisma.wallet.findUnique({
      where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
    });
    const credits = await this.prisma.ticketCredit.findMany({
      where: { tenantId: user.tenantId, userId: user.userId, remaining: { gt: 0 }, expiresAt: { gt: new Date() } },
      orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
    });
    const ledger = await this.prisma.ledgerEntry.findMany({
      where: { tenantId: user.tenantId, userId: user.userId },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    const withdrawals = await this.prisma.withdrawal.findMany({
      where: { tenantId: user.tenantId, userId: user.userId },
      orderBy: { createdAt: 'desc' },
    });
    const activeTickets = await this.prisma.ticket.findMany({
      where: { tenantId: user.tenantId, userId: user.userId, draw: { status: 'ACTIVE' } },
      include: { draw: true },
    });
    const locked = activeTickets.reduce((s, t) => s + money(t.paidCash), 0);
    const pendingWithdraw = withdrawals
      .filter((w) => w.status !== 'PAID')
      .reduce((s, w) => s + money(w.amount), 0);

    return {
      balance: money(wallet?.balance),
      bonus: money(wallet?.bonus),
      locked: roundMoney(locked),
      pendingWithdraw: roundMoney(pendingWithdraw),
      creditCount: credits.reduce((s, c) => s + c.remaining, 0),
      credits: credits.map((c) => ({
        id: c.id,
        remaining: c.remaining,
        maxTicketPrice: money(c.maxTicketPrice),
        expiresAt: c.expiresAt,
        sourceDrawId: c.sourceDrawId,
      })),
      ledger: ledger.map((l) => ({
        id: l.id,
        kind: l.kind,
        amount: money(l.amount),
        credits: l.credits,
        label: l.label,
        createdAt: l.createdAt,
      })),
      withdrawals: withdrawals.map((w) => ({
        id: w.id,
        amount: money(w.amount),
        status: w.status,
        createdAt: w.createdAt,
      })),
    };
  }

  async topup(user: AuthUser, amountRaw: number) {
    const amount = roundMoney(Number(amountRaw));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      throw new BadRequestException('Geçerli bir sanal tutar girin.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.wallet.update({
        where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
        data: { balance: { increment: amount } },
      });
      await tx.ledgerEntry.create({
        data: {
          tenantId: user.tenantId,
          userId: user.userId,
          kind: LedgerKind.TOPUP,
          amount,
          label: 'Sanal bakiye yükleme',
        },
      });
    });
    await this.audit.log(user.tenantId, user.name, 'Cüzdan', `Sanal yükleme ${amount} TL`);
    return this.snapshot(user);
  }

  async withdraw(user: AuthUser, amountRaw: number) {
    const amount = roundMoney(Number(amountRaw));
    if (!Number.isFinite(amount) || amount <= 0) throw new BadRequestException('Geçerli tutar girin.');
    await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
      });
      if (!wallet || money(wallet.balance) < amount) {
        throw new BadRequestException('Ana bakiye yetersiz.');
      }
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { decrement: amount } },
      });
      await tx.withdrawal.create({
        data: { tenantId: user.tenantId, userId: user.userId, amount },
      });
      await tx.ledgerEntry.create({
        data: {
          tenantId: user.tenantId,
          userId: user.userId,
          kind: LedgerKind.WITHDRAW_HOLD,
          amount: -amount,
          label: 'Sanal çekim talebi için bloke',
        },
      });
    });
    await this.audit.log(user.tenantId, user.name, 'Cüzdan', `Çekim talebi ${amount} TL`);
    return this.snapshot(user);
  }

  eligibleCredits(
    credits: { id: string; remaining: number; maxTicketPrice: Prisma.Decimal | number }[],
    ticketPrice: number,
  ) {
    return credits.filter((c) => c.remaining > 0 && money(c.maxTicketPrice) + 1e-9 >= ticketPrice);
  }
}
