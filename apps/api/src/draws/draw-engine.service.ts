import { Injectable } from '@nestjs/common';
import { DrawStatus, LedgerKind } from '@prisma/client';
import { createHash, randomBytes, randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GamificationService } from '../gamification/gamification.service';
import { money } from '../common/money';

@Injectable()
export class DrawEngineService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private game: GamificationService,
  ) {}

  private sha(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }

  private shuffle<T>(items: T[]) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  extensionMs(durationType: string) {
    if (durationType === 'DAILY') return 86400000;
    if (durationType === 'WEEKLY') return 7 * 86400000;
    return 0;
  }

  async finishIfFull(drawId: string) {
    const draw = await this.prisma.draw.findUnique({ where: { id: drawId } });
    if (!draw || draw.status !== DrawStatus.ACTIVE || draw.soldCount < draw.ticketCount) return null;
    return this.finish(drawId);
  }

  async finish(drawId: string) {
    const existing = await this.prisma.drawResult.findUnique({ where: { drawId } });
    if (existing) return existing;

    const draw = await this.prisma.draw.findUnique({
      where: { id: drawId },
      include: { tickets: { orderBy: { number: 'asc' } }, tenant: true },
    });
    if (!draw || draw.status !== DrawStatus.ACTIVE || draw.soldCount !== draw.ticketCount) return null;

    const seed = randomBytes(32);
    const seedHex = seed.toString('hex');
    const winningTicketNo = (seed.readUInt32BE(0) % draw.ticketCount) + 1;
    const winning = draw.tickets.find((t) => t.number === winningTicketNo);
    const winnerUserId = winning?.userId ?? null;
    const winnerPublic = winning?.publicCode ?? `KTL-HAVUZ`;

    const ticketList = draw.tickets.map((t) => `${t.number}:${t.publicCode}`).join('|');
    const consolationSeed = randomBytes(32).toString('hex');

    const loserIds = [
      ...new Set(
        draw.tickets
          .filter((t) => t.userId && t.userId !== winnerUserId)
          .map((t) => t.userId as string),
      ),
    ];
    const shuffled = this.shuffle(loserIds);
    const rate = money(draw.tenant.consolationRate);
    const pickCount = loserIds.length === 0 ? 0 : Math.max(1, Math.round(loserIds.length * rate));
    const winnersOfCredits = shuffled.slice(0, Math.min(pickCount, shuffled.length));
    const grantCount = draw.tenant.consolationTickets;
    const expiresAt = new Date(Date.now() + draw.tenant.creditExpiryDays * 86400000);

    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.draw.findUnique({ where: { id: drawId } });
      if (!locked || locked.status !== DrawStatus.ACTIVE) return;

      await tx.draw.update({
        where: { id: drawId },
        data: {
          status: DrawStatus.DONE,
          winnerTicketNo: winningTicketNo,
          winnerUserId,
          winnerPublic,
        },
      });
      await tx.drawResult.create({
        data: {
          tenantId: draw.tenantId,
          drawId,
          winningTicketNo,
          winnerUserId,
          winnerPublic,
          seedHex,
          seedHash: this.sha(seedHex),
          ticketListHash: this.sha(ticketList),
          consolationSeed,
          consolationHash: this.sha(consolationSeed + winnersOfCredits.join(',')),
        },
      });
      await tx.delivery.create({ data: { tenantId: draw.tenantId, drawId } });
      if (money(draw.cost) > 0) {
        await tx.supplierPayout.create({
          data: {
            tenantId: draw.tenantId,
            drawId,
            supplierId: draw.supplierId,
            amount: draw.cost,
          },
        });
      }

      for (const userId of winnersOfCredits) {
        await tx.consolationGrant.create({
          data: {
            tenantId: draw.tenantId,
            drawId,
            userId,
            ticketsGranted: grantCount,
            maxTicketPrice: draw.ticketPrice,
          },
        });
        await tx.ticketCredit.create({
          data: {
            tenantId: draw.tenantId,
            userId,
            quantity: grantCount,
            remaining: grantCount,
            maxTicketPrice: draw.ticketPrice,
            expiresAt,
            sourceDrawId: drawId,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            tenantId: draw.tenantId,
            userId,
            kind: LedgerKind.CREDIT_GRANT,
            amount: 0,
            credits: grantCount,
            label: `#${draw.publicNo} teselli bilet hakkı`,
            drawId,
          },
        });
        await tx.notification.create({
          data: {
            tenantId: draw.tenantId,
            userId,
            title: 'Bilet hakkı kazandın',
            body: `${draw.name} çekilişinden ${grantCount} bilet hakkı tanımlandı. Tavan fiyat ${money(draw.ticketPrice)} TL.`,
          },
        });
      }

      if (winnerUserId) {
        await tx.notification.create({
          data: {
            tenantId: draw.tenantId,
            userId: winnerUserId,
            title: 'Çekilişi kazandın',
            body: `${draw.name} çekilişinde kazanan bilet #${winningTicketNo}.`,
          },
        });
      }
    });

    for (const userId of winnersOfCredits) {
      await this.game.award(draw.tenantId, userId, 'FIRST_CREDIT');
    }
    if (winnerUserId) await this.game.award(draw.tenantId, winnerUserId, 'FIRST_WIN');

    await this.audit.log(
      draw.tenantId,
      'Sistem',
      'Çekiliş',
      `#${draw.publicNo} doldu; kazanan bilet #${winningTicketNo}. Teselli hakkı: ${winnersOfCredits.length} kişi.`,
    );
    return this.prisma.drawResult.findUnique({ where: { drawId } });
  }

  async cancel(drawId: string) {
    const draw = await this.prisma.draw.findUnique({
      where: { id: drawId },
      include: { tickets: true },
    });
    if (!draw || draw.status !== DrawStatus.ACTIVE) return;

    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.draw.findUnique({ where: { id: drawId } });
      if (!locked || locked.status !== DrawStatus.ACTIVE) return;
      await tx.draw.update({ where: { id: drawId }, data: { status: DrawStatus.CANCELLED } });

      const byUser = new Map<string, { cash: number; creditTickets: typeof draw.tickets }>();
      for (const ticket of draw.tickets) {
        if (!ticket.userId) continue;
        const row = byUser.get(ticket.userId) || { cash: 0, creditTickets: [] };
        if (ticket.creditId) row.creditTickets.push(ticket);
        else row.cash += money(ticket.paidCash);
        byUser.set(ticket.userId, row);
      }

      for (const [userId, row] of byUser) {
        if (row.cash > 0) {
          await tx.wallet.update({
            where: { tenantId_userId: { tenantId: draw.tenantId, userId } },
            data: { balance: { increment: row.cash } },
          });
          await tx.ledgerEntry.create({
            data: {
              tenantId: draw.tenantId,
              userId,
              kind: LedgerKind.CANCEL_REFUND,
              amount: row.cash,
              label: `#${draw.publicNo} iptal iadesi`,
              drawId,
            },
          });
        }
        for (const ticket of row.creditTickets) {
          if (ticket.creditId) {
            const credit = await tx.ticketCredit.findUnique({ where: { id: ticket.creditId } });
            if (credit) {
              await tx.ticketCredit.update({
                where: { id: credit.id },
                data: { remaining: { increment: 1 } },
              });
            } else {
              await tx.ticketCredit.create({
                data: {
                  tenantId: draw.tenantId,
                  userId,
                  quantity: 1,
                  remaining: 1,
                  maxTicketPrice: draw.ticketPrice,
                  expiresAt: new Date(Date.now() + 90 * 86400000),
                  sourceDrawId: drawId,
                },
              });
            }
          }
          await tx.ledgerEntry.create({
            data: {
              tenantId: draw.tenantId,
              userId,
              kind: LedgerKind.CREDIT_REFUND,
              amount: 0,
              credits: 1,
              label: `#${draw.publicNo} iptal: bilet hakkı iadesi`,
              drawId,
            },
          });
        }
        await tx.notification.create({
          data: {
            tenantId: draw.tenantId,
            userId,
            title: 'Çekiliş iptal edildi',
            body: `${draw.name} dolmadığı için katılım bedelin iade edildi.`,
          },
        });
      }
    });

    await this.audit.log(draw.tenantId, 'Sistem', 'Çekiliş', `#${draw.publicNo} iptal edildi; iadeler işlendi.`);
  }

  async tick(now = new Date()) {
    const upcoming = await this.prisma.draw.findMany({
      where: { status: DrawStatus.UPCOMING, startsAt: { lte: now } },
    });
    for (const draw of upcoming) {
      await this.prisma.draw.update({ where: { id: draw.id }, data: { status: DrawStatus.ACTIVE } });
      await this.audit.log(draw.tenantId, 'Sistem', 'Çekiliş', `#${draw.publicNo} yayına alındı.`);
    }

    const expired = await this.prisma.draw.findMany({
      where: { status: DrawStatus.ACTIVE, endsAt: { lte: now } },
    });
    for (const draw of expired) {
      if (draw.soldCount >= draw.ticketCount) {
        await this.finish(draw.id);
        continue;
      }
      const extra = this.extensionMs(draw.durationType);
      if (extra && !draw.extended) {
        await this.prisma.draw.update({
          where: { id: draw.id },
          data: { endsAt: new Date(draw.endsAt.getTime() + extra), extended: true },
        });
        await this.audit.log(draw.tenantId, 'Sistem', 'Çekiliş', `#${draw.publicNo} ilan edilen süre uzatıldı.`);
      } else {
        await this.cancel(draw.id);
      }
    }

    await this.prisma.ticketCredit.updateMany({
      where: { remaining: { gt: 0 }, expiresAt: { lte: now } },
      data: { remaining: 0 },
    });
  }
}
