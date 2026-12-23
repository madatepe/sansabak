import { BadRequestException, ForbiddenException, Injectable, OnModuleInit } from '@nestjs/common';
import { LedgerKind, Role, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth.types';
import { money } from '../common/money';
import { Decimal } from '@prisma/client/runtime/library';

const PERIOD_MS = 30 * 86400000;

@Injectable()
export class PlansService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async onModuleInit() {
    const tenants = await this.prisma.tenant.findMany({ select: { id: true } });
    for (const tenant of tenants) await this.ensurePlans(tenant.id);
  }

  async ensurePlans(tenantId: string) {
    const count = await this.prisma.subscriptionPlan.count({ where: { tenantId } });
    if (count > 0) return;
    const plans = [
      { code: 'plus-5-1', name: '5 + 1', blurb: 'Her ay 5 bilet hakkı, üstüne 1 hediye.', monthlyPrice: 50, paidTickets: 5, bonusTickets: 1 },
      { code: 'plus-10-3', name: '10 + 3', blurb: 'Her ay 10 bilet hakkı, üstüne 3 hediye.', monthlyPrice: 100, paidTickets: 10, bonusTickets: 3 },
      { code: 'plus-20-8', name: '20 + 8', blurb: 'Her ay 20 bilet hakkı, üstüne 8 hediye.', monthlyPrice: 200, paidTickets: 20, bonusTickets: 8 },
    ];
    for (const plan of plans) {
      await this.prisma.subscriptionPlan.create({
        data: { tenantId, ...plan, maxTicketPrice: 50 },
      });
    }
  }

  private serializePlan(plan: { id: string; code: string; name: string; blurb: string; monthlyPrice: Decimal; paidTickets: number; bonusTickets: number; maxTicketPrice: Decimal }) {
    return {
      id: plan.id,
      code: plan.code,
      name: plan.name,
      blurb: plan.blurb,
      monthlyPrice: money(plan.monthlyPrice),
      paidTickets: plan.paidTickets,
      bonusTickets: plan.bonusTickets,
      ticketRights: plan.paidTickets + plan.bonusTickets,
      maxTicketPrice: money(plan.maxTicketPrice),
    };
  }

  async catalog(user: AuthUser) {
    await this.tick();
    await this.ensurePlans(user.tenantId);
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { tenantId: user.tenantId, active: true },
      orderBy: { monthlyPrice: 'asc' },
    });
    const current = await this.prisma.userSubscription.findFirst({
      where: { tenantId: user.tenantId, userId: user.userId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] } },
      include: { plan: true },
      orderBy: { startedAt: 'desc' },
    });
    return {
      plans: plans.map((plan) => this.serializePlan(plan)),
      current: current
        ? {
            id: current.id,
            status: current.status,
            currentPeriodEnd: current.currentPeriodEnd,
            nextChargeAt: current.nextChargeAt,
            cancelledAt: current.cancelledAt,
            plan: this.serializePlan(current.plan),
          }
        : null,
    };
  }

  private async grantPeriod(tx: any, user: { tenantId: string; userId: string }, plan: { name: string; paidTickets: number; bonusTickets: number; maxTicketPrice: unknown }, periodEnd: Date) {
    const quantity = plan.paidTickets + plan.bonusTickets;
    await tx.ticketCredit.create({
      data: {
        tenantId: user.tenantId,
        userId: user.userId,
        quantity,
        remaining: quantity,
        maxTicketPrice: plan.maxTicketPrice,
        expiresAt: periodEnd,
      },
    });
    await tx.ledgerEntry.create({
      data: {
        tenantId: user.tenantId,
        userId: user.userId,
        kind: LedgerKind.CREDIT_GRANT,
        amount: 0,
        credits: quantity,
        label: `${plan.name} abonelik hakları`,
      },
    });
  }

  async subscribe(user: AuthUser, planId: string) {
    if (user.role !== Role.PARTICIPANT) throw new ForbiddenException('Yalnızca katılımcı abone olabilir.');
    await this.tick();
    const plan = await this.prisma.subscriptionPlan.findFirst({ where: { id: planId, tenantId: user.tenantId, active: true } });
    if (!plan) throw new BadRequestException('Abonelik modeli bulunamadı.');
    const existing = await this.prisma.userSubscription.findFirst({
      where: { tenantId: user.tenantId, userId: user.userId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] } },
    });
    if (existing) throw new BadRequestException('Zaten açık bir aboneliğin var. Önce onu kapat.');

    const now = new Date();
    const periodEnd = new Date(now.getTime() + PERIOD_MS);
    const price = money(plan.monthlyPrice);

    await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { tenantId_userId: { tenantId: user.tenantId, userId: user.userId } },
      });
      if (!wallet) throw new BadRequestException('Ana bakiye yetersiz.');
      const paid = await tx.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: price } },
        data: { balance: { decrement: price } },
      });
      if (paid.count !== 1) throw new BadRequestException('Ana bakiye yetersiz.');
      await tx.ledgerEntry.create({
        data: {
          tenantId: user.tenantId,
          userId: user.userId,
          kind: LedgerKind.SUBSCRIPTION,
          amount: -price,
          label: `${plan.name} aylık abonelik`,
        },
      });
      await tx.userSubscription.create({
        data: {
          tenantId: user.tenantId,
          userId: user.userId,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          nextChargeAt: periodEnd,
        },
      });
      await this.grantPeriod(tx, user, plan, periodEnd);
    });

    await this.audit.log(user.tenantId, user.name, 'Abonelik', `${plan.name} modeline abone oldu.`);
    return this.catalog(user);
  }

  async cancel(user: AuthUser) {
    const current = await this.prisma.userSubscription.findFirst({
      where: { tenantId: user.tenantId, userId: user.userId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] } },
      include: { plan: true },
    });
    if (!current) throw new BadRequestException('Açık abonelik yok.');
    if (current.status === SubscriptionStatus.PAST_DUE || current.currentPeriodEnd <= new Date()) {
      await this.prisma.userSubscription.update({
        where: { id: current.id },
        data: { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date() },
      });
    } else {
      await this.prisma.userSubscription.update({
        where: { id: current.id },
        data: { cancelledAt: new Date() },
      });
    }
    await this.audit.log(user.tenantId, user.name, 'Abonelik', `${current.plan.name} aboneliği dönem sonunda yenilenmeyecek.`);
    return this.catalog(user);
  }

  async tick(now = new Date()) {
    const due = await this.prisma.userSubscription.findMany({
      where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] }, nextChargeAt: { lte: now } },
      include: { plan: true },
    });
    for (const sub of due) {
      const price = money(sub.plan.monthlyPrice);
      const periodEnd = new Date(now.getTime() + PERIOD_MS);
      try {
        await this.prisma.$transaction(async (tx) => {
          const fresh = await tx.userSubscription.findUnique({ where: { id: sub.id } });
          if (!fresh || fresh.status === SubscriptionStatus.CANCELLED || fresh.nextChargeAt > now) return;
          if (fresh.cancelledAt) {
            await tx.userSubscription.update({
              where: { id: sub.id },
              data: { status: SubscriptionStatus.CANCELLED },
            });
            return;
          }
          const wallet = await tx.wallet.findUnique({
            where: { tenantId_userId: { tenantId: sub.tenantId, userId: sub.userId } },
          });
          if (!wallet) {
            await tx.userSubscription.update({ where: { id: sub.id }, data: { status: SubscriptionStatus.PAST_DUE } });
            return;
          }
          const paid = await tx.wallet.updateMany({
            where: { id: wallet.id, balance: { gte: price } },
            data: { balance: { decrement: price } },
          });
          if (paid.count !== 1) {
            await tx.userSubscription.update({ where: { id: sub.id }, data: { status: SubscriptionStatus.PAST_DUE } });
            return;
          }
          await tx.ledgerEntry.create({
            data: {
              tenantId: sub.tenantId,
              userId: sub.userId,
              kind: LedgerKind.SUBSCRIPTION,
              amount: -price,
              label: `${sub.plan.name} aylık yenileme`,
            },
          });
          await tx.userSubscription.update({
            where: { id: sub.id },
            data: {
              status: SubscriptionStatus.ACTIVE,
              currentPeriodStart: now,
              currentPeriodEnd: periodEnd,
              nextChargeAt: periodEnd,
            },
          });
          await this.grantPeriod(tx, sub, sub.plan, periodEnd);
        });
      } catch {
        // Yenileme bir sonraki turda yeniden denenir.
      }
    }
  }
}
