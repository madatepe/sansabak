import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const BADGES = [
  { code: 'FIRST_JOIN', name: 'İlk adım', description: 'İlk çekilişine katıldın.' },
  { code: 'FIRST_CREDIT', name: 'İkinci şans', description: 'İlk bilet hakkını kazandın.' },
  { code: 'WATCH_FIVE', name: 'Sonuç takipçisi', description: 'Beş sonucu izledin.' },
  { code: 'FIRST_WIN', name: 'Şanslı bakış', description: 'Bir çekilişi kazandın.' },
];

@Injectable()
export class GamificationService {
  constructor(private prisma: PrismaService) {}

  levelTitle(xp: number) {
    if (xp >= 150) return 'Şans Avcısı';
    if (xp >= 50) return 'Takipçi';
    return 'Meraklı';
  }

  async ensureBadges() {
    for (const badge of BADGES) {
      await this.prisma.badge.upsert({
        where: { code: badge.code },
        update: { name: badge.name, description: badge.description },
        create: badge,
      });
    }
  }

  async ensureProgress(tenantId: string, userId: string) {
    return this.prisma.userProgress.upsert({
      where: { tenantId_userId: { tenantId, userId } },
      update: {},
      create: { tenantId, userId },
    });
  }

  async award(tenantId: string, userId: string, code: string) {
    const badge = await this.prisma.badge.findUnique({ where: { code } });
    if (!badge) return;
    await this.prisma.userBadge.upsert({
      where: { tenantId_userId_badgeId: { tenantId, userId, badgeId: badge.id } },
      update: {},
      create: { tenantId, userId, badgeId: badge.id },
    });
  }

  async addXp(tenantId: string, userId: string, amount: number) {
    await this.ensureProgress(tenantId, userId);
    await this.prisma.userProgress.update({
      where: { tenantId_userId: { tenantId, userId } },
      data: { xp: { increment: amount } },
    });
  }

  async visit(tenantId: string, userId: string) {
    const today = new Date().toISOString().slice(0, 10);
    const progress = await this.ensureProgress(tenantId, userId);
    if (progress.lastVisitDate === today) return this.snapshot(tenantId, userId);

    let streak = 1;
    if (progress.lastVisitDate) {
      const prev = new Date(progress.lastVisitDate + 'T00:00:00Z');
      const now = new Date(today + 'T00:00:00Z');
      const diff = Math.round((now.getTime() - prev.getTime()) / 86400000);
      streak = diff === 1 ? progress.streakDays + 1 : 1;
    }

    await this.prisma.userProgress.update({
      where: { tenantId_userId: { tenantId, userId } },
      data: { lastVisitDate: today, streakDays: streak, xp: { increment: 2 } },
    });
    return this.snapshot(tenantId, userId);
  }

  async watchResult(tenantId: string, userId: string) {
    await this.ensureProgress(tenantId, userId);
    const updated = await this.prisma.userProgress.update({
      where: { tenantId_userId: { tenantId, userId } },
      data: { resultsWatched: { increment: 1 }, xp: { increment: 5 } },
    });
    if (updated.resultsWatched >= 5) await this.award(tenantId, userId, 'WATCH_FIVE');
    return this.snapshot(tenantId, userId);
  }

  async onParticipate(tenantId: string, userId: string) {
    await this.ensureProgress(tenantId, userId);
    await this.prisma.userProgress.update({
      where: { tenantId_userId: { tenantId, userId } },
      data: { participations: { increment: 1 }, xp: { increment: 10 } },
    });
    await this.award(tenantId, userId, 'FIRST_JOIN');
  }

  async snapshot(tenantId: string, userId: string) {
    const progress = await this.ensureProgress(tenantId, userId);
    const badges = await this.prisma.userBadge.findMany({
      where: { tenantId, userId },
      include: { badge: true },
      orderBy: { earnedAt: 'desc' },
    });
    const allBadges = await this.prisma.badge.findMany({ orderBy: { name: 'asc' } });
    return {
      xp: progress.xp,
      title: this.levelTitle(progress.xp),
      streakDays: progress.streakDays,
      resultsWatched: progress.resultsWatched,
      participations: progress.participations,
      badges: allBadges.map((b) => ({
        code: b.code,
        name: b.name,
        description: b.description,
        earned: badges.some((ub) => ub.badgeId === b.id),
        earnedAt: badges.find((ub) => ub.badgeId === b.id)?.earnedAt ?? null,
      })),
    };
  }
}
