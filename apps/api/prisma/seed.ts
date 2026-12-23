import { PrismaClient, DurationType, DrawStatus, Role, SubmissionStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';

const prisma = new PrismaClient();

function sha(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

async function reset() {
  await prisma.goldRound.deleteMany();
  await prisma.goldMember.deleteMany();
  await prisma.goldCircle.deleteMany();
  await prisma.userSubscription.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.userBadge.deleteMany();
  await prisma.userProgress.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.supplierPayout.deleteMany();
  await prisma.withdrawal.deleteMany();
  await prisma.consolationGrant.deleteMany();
  await prisma.drawResult.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.draw.deleteMany();
  await prisma.productSubmission.deleteMany();
  await prisma.ledgerEntry.deleteMany();
  await prisma.ticketCredit.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();
  await prisma.badge.deleteMany();
  await prisma.tenant.deleteMany();
}

async function addTickets(opts: {
  tenantId: string;
  drawId: string;
  start: number;
  count: number;
  userId?: string | null;
  publicCode: string;
  price: number;
}) {
  for (let i = 0; i < opts.count; i++) {
    await prisma.ticket.create({
      data: {
        tenantId: opts.tenantId,
        drawId: opts.drawId,
        userId: opts.userId ?? null,
        publicCode: opts.publicCode,
        number: opts.start + i,
        paidCash: opts.price,
      },
    });
  }
}

async function main() {
  await reset();
  const passwordHash = await bcrypt.hash('Demo123!', 10);
  const now = new Date();

  const badges = [
    { code: 'FIRST_JOIN', name: 'İlk adım', description: 'İlk çekilişine katıldın.' },
    { code: 'FIRST_CREDIT', name: 'İkinci şans', description: 'İlk bilet hakkını kazandın.' },
    { code: 'WATCH_FIVE', name: 'Sonuç takipçisi', description: 'Beş sonucu izledin.' },
    { code: 'FIRST_WIN', name: 'Şanslı bakış', description: 'Bir çekilişi kazandın.' },
  ];
  for (const b of badges) await prisma.badge.create({ data: b });

  const platform = await prisma.tenant.create({
    data: {
      slug: 'sansabak',
      name: 'Şansa Bak',
      brandName: 'Şansa Bak',
      tagline: 'Bugün şansına bak. Sıradaki kazanan sen olabilirsin.',
      isPlatform: true,
    },
  });
  const abc = await prisma.tenant.create({
    data: {
      slug: 'abc-oto',
      name: 'ABC OTO',
      brandName: 'ABC OTO',
      tagline: 'ABC OTO alanında şansına bak.',
      primaryColor: '#1F4E79',
      accentColor: '#C9A227',
    },
  });

  const people = [
    { email: 'deniz@sansabak.demo', name: 'Deniz A.', code: 'KTL-1001', balance: 1500, bonus: 100 },
    { email: 'ece@sansabak.demo', name: 'Ece K.', code: 'KTL-1002', balance: 2500, bonus: 50 },
    { email: 'mert@sansabak.demo', name: 'Mert T.', code: 'KTL-1003', balance: 900, bonus: 0 },
    { email: 'selin@sansabak.demo', name: 'Selin D.', code: 'KTL-1004', balance: 3200, bonus: 150 },
    { email: 'can@sansabak.demo', name: 'Can B.', code: 'KTL-1005', balance: 1250, bonus: 0 },
  ];

  const users: Record<string, { id: string; code: string; name: string }> = {};
  for (const p of people) {
    const user = await prisma.user.create({
      data: { email: p.email, name: p.name, publicCode: p.code, passwordHash },
    });
    users[p.email] = { id: user.id, code: p.code, name: p.name };
    await prisma.membership.create({ data: { tenantId: platform.id, userId: user.id, role: Role.PARTICIPANT } });
    await prisma.wallet.create({
      data: { tenantId: platform.id, userId: user.id, balance: p.balance, bonus: p.bonus },
    });
    await prisma.userProgress.create({ data: { tenantId: platform.id, userId: user.id, xp: 12, streakDays: 1 } });
  }

  const staff = [
    { email: 'yonetim@sansabak.demo', name: 'Aylin Ö.', code: 'PRS-2001', role: Role.PLATFORM_ADMIN },
    { email: 'finans@sansabak.demo', name: 'Derya S.', code: 'PRS-2002', role: Role.FINANCE },
    { email: 'onay@sansabak.demo', name: 'Emre T.', code: 'PRS-2003', role: Role.FINANCE_APPROVER },
    { email: 'yatirimci@sansabak.demo', name: 'Yatırımcı', code: 'PRS-2004', role: Role.INVESTOR },
    { email: 'denetci@sansabak.demo', name: 'İpek N.', code: 'PRS-2005', role: Role.AUDITOR },
  ];
  for (const s of staff) {
    const user = await prisma.user.create({
      data: { email: s.email, name: s.name, publicCode: s.code, passwordHash },
    });
    await prisma.membership.create({ data: { tenantId: platform.id, userId: user.id, role: s.role } });
  }

  const suppliersData = [
    { key: 'nova', name: 'Nova Elektronik', type: 'Tedarikçi', email: 'nova@sansabak.demo', stock: 42 },
    { key: 'evora', name: 'Evora Yaşam', type: 'Tedarikçi', email: 'evora@sansabak.demo', stock: 25 },
    { key: 'atlas', name: 'Atlas Motor', type: 'Tedarikçi', email: 'atlas@sansabak.demo', stock: 3 },
    { key: 'mavi', name: 'Mavi Marka', type: 'Sponsor', email: 'mavi@sansabak.demo', stock: 12 },
  ];
  const suppliers: Record<string, string> = {};
  for (const s of suppliersData) {
    const supplier = await prisma.supplier.create({
      data: { tenantId: platform.id, name: s.name, type: s.type, stock: s.stock },
    });
    suppliers[s.key] = supplier.id;
    const user = await prisma.user.create({
      data: { email: s.email, name: s.name, publicCode: `FRM-${s.key.toUpperCase()}`, passwordHash },
    });
    await prisma.membership.create({
      data: { tenantId: platform.id, userId: user.id, role: Role.SUPPLIER, supplierId: supplier.id },
    });
  }

  await prisma.productSubmission.createMany({
    data: [
      { tenantId: platform.id, supplierId: suppliers.nova, name: 'Kablosuz hoparlör', category: 'Elektronik', kind: 'speaker', marketValue: 3400, cost: 2600, stock: 20, status: SubmissionStatus.PENDING },
      { tenantId: platform.id, supplierId: suppliers.evora, name: 'Air fryer XL', category: 'Ev & yaşam', kind: 'coffee', marketValue: 6800, cost: 5100, stock: 16, status: SubmissionStatus.PENDING },
      { tenantId: platform.id, supplierId: suppliers.mavi, name: 'Elektrikli scooter', category: 'Ulaşım', kind: 'bike', marketValue: 21000, cost: 12000, stock: 5, status: SubmissionStatus.REVIEW },
      { tenantId: platform.id, supplierId: suppliers.nova, name: '65 inç akıllı TV', category: 'Elektronik', kind: 'tv', marketValue: 35000, cost: 27000, stock: 8, status: SubmissionStatus.APPROVED },
    ],
  });

  type DrawSeed = {
    no: number;
    name: string;
    kind: string;
    cat: string;
    supplier: string;
    value: number;
    cost: number;
    expense: number;
    price: number;
    count: number;
    sold: number;
    status: DrawStatus;
    duration: DurationType;
    startH: number;
    endH: number;
  };

  const draws: DrawSeed[] = [
    { no: 101, name: 'Kablosuz kulaklık', kind: 'headphones', cat: 'Elektronik', supplier: 'nova', value: 1200, cost: 900, expense: 120, price: 3, count: 20, sold: 18, status: 'ACTIVE', duration: 'MINUTES_15', startH: -0.1, endH: 0.4 },
    { no: 102, name: 'Akıllı telefon Pro', kind: 'phone', cat: 'Elektronik', supplier: 'nova', value: 65000, cost: 53000, expense: 3500, price: 10, count: 40, sold: 22, status: 'ACTIVE', duration: 'DAILY', startH: -2, endH: 22 },
    { no: 103, name: 'Robot süpürge', kind: 'vacuum', cat: 'Ev & yaşam', supplier: 'evora', value: 18000, cost: 14200, expense: 900, price: 5, count: 30, sold: 12, status: 'ACTIVE', duration: 'HOURLY', startH: -0.3, endH: 0.7 },
    { no: 104, name: 'Kompakt SUV', kind: 'car', cat: 'Otomobil', supplier: 'atlas', value: 1450000, cost: 1200000, expense: 60000, price: 50, count: 50, sold: 10, status: 'ACTIVE', duration: 'WEEKLY', startH: -24, endH: 144 },
    { no: 105, name: 'Espresso makinesi', kind: 'coffee', cat: 'Ev & yaşam', supplier: 'evora', value: 8500, cost: 6200, expense: 400, price: 5, count: 24, sold: 0, status: 'UPCOMING', duration: 'DAILY', startH: 20, endH: 44 },
    { no: 106, name: '65 inç akıllı TV', kind: 'tv', cat: 'Elektronik', supplier: 'nova', value: 35000, cost: 27000, expense: 1400, price: 10, count: 36, sold: 0, status: 'UPCOMING', duration: 'DAILY', startH: 40, endH: 64 },
    { no: 107, name: 'Mekanik klavye', kind: 'keyboard', cat: 'Elektronik', supplier: 'mavi', value: 2500, cost: 0, expense: 180, price: 2, count: 16, sold: 16, status: 'DONE', duration: 'HOURLY', startH: -30, endH: -29 },
    { no: 108, name: 'Dizüstü bilgisayar', kind: 'laptop', cat: 'Elektronik', supplier: 'nova', value: 48000, cost: 39000, expense: 2500, price: 10, count: 20, sold: 20, status: 'DONE', duration: 'DAILY', startH: -80, endH: -56 },
    { no: 109, name: 'Kahve makinesi', kind: 'coffee', cat: 'Ev & yaşam', supplier: 'evora', value: 5500, cost: 4200, expense: 350, price: 5, count: 18, sold: 18, status: 'DONE', duration: 'DAILY', startH: -120, endH: -96 },
    { no: 110, name: 'Akıllı saat', kind: 'watch', cat: 'Elektronik', supplier: 'nova', value: 9500, cost: 7100, expense: 450, price: 5, count: 20, sold: 8, status: 'CANCELLED', duration: 'HOURLY', startH: -50, endH: -49 },
    { no: 111, name: 'Elektrikli bisiklet', kind: 'bike', cat: 'Ulaşım', supplier: 'mavi', value: 32000, cost: 19000, expense: 1800, price: 10, count: 16, sold: 16, status: 'DONE', duration: 'WEEKLY', startH: -240, endH: -72 },
    { no: 112, name: 'Tablet Air', kind: 'tablet', cat: 'Elektronik', supplier: 'nova', value: 26000, cost: 21000, expense: 1000, price: 10, count: 24, sold: 0, status: 'UPCOMING', duration: 'WEEKLY', startH: 72, endH: 240 },
  ];

  const createdDraws: Record<number, string> = {};
  for (const d of draws) {
    const startsAt = new Date(now.getTime() + d.startH * 3600000);
    const endsAt = new Date(now.getTime() + d.endH * 3600000);
    const row = await prisma.draw.create({
      data: {
        tenantId: platform.id,
        publicNo: d.no,
        supplierId: suppliers[d.supplier],
        name: d.name,
        category: d.cat,
        kind: d.kind,
        marketValue: d.value,
        cost: d.cost,
        expense: d.expense,
        ticketPrice: d.price,
        ticketCount: d.count,
        soldCount: d.sold,
        status: d.status,
        durationType: d.duration,
        startsAt,
        endsAt,
        originalEndsAt: endsAt,
      },
    });
    createdDraws[d.no] = row.id;
  }

  const deniz = users['deniz@sansabak.demo'];
  const ece = users['ece@sansabak.demo'];
  const mert = users['mert@sansabak.demo'];
  const selin = users['selin@sansabak.demo'];
  const can = users['can@sansabak.demo'];

  await addTickets({ tenantId: platform.id, drawId: createdDraws[101], start: 1, count: 10, publicCode: 'KTL-HAVUZ', price: 3 });
  await addTickets({ tenantId: platform.id, drawId: createdDraws[101], start: 11, count: 5, userId: ece.id, publicCode: ece.code, price: 3 });
  await addTickets({ tenantId: platform.id, drawId: createdDraws[101], start: 16, count: 3, userId: mert.id, publicCode: mert.code, price: 3 });

  await addTickets({ tenantId: platform.id, drawId: createdDraws[102], start: 1, count: 12, publicCode: 'KTL-HAVUZ', price: 10 });
  await addTickets({ tenantId: platform.id, drawId: createdDraws[102], start: 13, count: 6, userId: deniz.id, publicCode: deniz.code, price: 10 });
  await addTickets({ tenantId: platform.id, drawId: createdDraws[102], start: 19, count: 4, userId: selin.id, publicCode: selin.code, price: 10 });

  await addTickets({ tenantId: platform.id, drawId: createdDraws[103], start: 1, count: 6, publicCode: 'KTL-HAVUZ', price: 5 });
  await addTickets({ tenantId: platform.id, drawId: createdDraws[103], start: 7, count: 6, userId: deniz.id, publicCode: deniz.code, price: 5 });

  await addTickets({ tenantId: platform.id, drawId: createdDraws[104], start: 1, count: 10, publicCode: 'KTL-HAVUZ', price: 50 });

  const doneMeta = [
    { no: 107, winnerNo: 4, winner: deniz, delivered: true, paid: true },
    { no: 108, winnerNo: 9, winner: ece, delivered: false, paid: false },
    { no: 109, winnerNo: 2, winner: mert, delivered: true, paid: true },
    { no: 111, winnerNo: 11, winner: selin, delivered: true, paid: false },
  ];
  for (const meta of doneMeta) {
    const draw = draws.find((d) => d.no === meta.no)!;
    const owners = [deniz, ece, mert, selin, can];
    for (let n = 1; n <= draw.count; n++) {
      const owner = n === meta.winnerNo ? meta.winner : owners[n % owners.length];
      await prisma.ticket.create({
        data: {
          tenantId: platform.id,
          drawId: createdDraws[meta.no],
          userId: owner.id,
          publicCode: owner.code,
          number: n,
          paidCash: draw.price,
        },
      });
    }
    const seedHex = randomBytes(16).toString('hex');
    await prisma.draw.update({
      where: { id: createdDraws[meta.no] },
      data: { winnerTicketNo: meta.winnerNo, winnerUserId: meta.winner.id, winnerPublic: meta.winner.code },
    });
    await prisma.drawResult.create({
      data: {
        tenantId: platform.id,
        drawId: createdDraws[meta.no],
        winningTicketNo: meta.winnerNo,
        winnerUserId: meta.winner.id,
        winnerPublic: meta.winner.code,
        seedHex,
        seedHash: sha(seedHex),
        ticketListHash: sha(`seed-${meta.no}`),
        consolationSeed: seedHex,
        consolationHash: sha(seedHex),
      },
    });
    await prisma.delivery.create({
      data: {
        tenantId: platform.id,
        drawId: createdDraws[meta.no],
        delivered: meta.delivered,
        deliveredAt: meta.delivered ? new Date(now.getTime() - 86400000) : null,
      },
    });
    if (draw.cost > 0) {
      await prisma.supplierPayout.create({
        data: {
          tenantId: platform.id,
          drawId: createdDraws[meta.no],
          supplierId: suppliers[draw.supplier],
          amount: draw.cost,
          status: meta.paid ? 'PAID' : 'PENDING',
        },
      });
    }
  }

  await prisma.consolationGrant.create({
    data: {
      tenantId: platform.id,
      drawId: createdDraws[107],
      userId: ece.id,
      ticketsGranted: 1,
      maxTicketPrice: 2,
    },
  });
  await prisma.ticketCredit.create({
    data: {
      tenantId: platform.id,
      userId: ece.id,
      quantity: 1,
      remaining: 1,
      maxTicketPrice: 2,
      expiresAt: new Date(now.getTime() + 80 * 86400000),
      sourceDrawId: createdDraws[107],
    },
  });
  await prisma.ticketCredit.create({
    data: {
      tenantId: platform.id,
      userId: deniz.id,
      quantity: 2,
      remaining: 2,
      maxTicketPrice: 10,
      expiresAt: new Date(now.getTime() + 60 * 86400000),
      sourceDrawId: createdDraws[108],
    },
  });

  await addTickets({ tenantId: platform.id, drawId: createdDraws[110], start: 1, count: 5, userId: deniz.id, publicCode: deniz.code, price: 5 });
  await addTickets({ tenantId: platform.id, drawId: createdDraws[110], start: 6, count: 3, publicCode: 'KTL-HAVUZ', price: 5 });

  await prisma.withdrawal.create({
    data: { tenantId: platform.id, userId: ece.id, amount: 250, status: 'PENDING' },
  });
  await prisma.wallet.update({
    where: { tenantId_userId: { tenantId: platform.id, userId: ece.id } },
    data: { balance: { decrement: 250 } },
  });

  await prisma.ledgerEntry.createMany({
    data: [
      { tenantId: platform.id, userId: deniz.id, kind: 'TOPUP', amount: 1800, label: 'Örnek bakiye yükleme' },
      { tenantId: platform.id, userId: deniz.id, kind: 'TICKET_CASH', amount: -60, credits: 0, label: '#102 örnek katılım' },
      { tenantId: platform.id, userId: deniz.id, kind: 'CREDIT_GRANT', amount: 0, credits: 2, label: '#108 teselli bilet hakkı' },
      { tenantId: platform.id, userId: ece.id, kind: 'WITHDRAW_HOLD', amount: -250, label: 'Sanal çekim için bloke' },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      { tenantId: platform.id, actor: 'Bora K.', area: 'Ürün', action: 'Nova Elektronik ürün teklifini incelemeye aldı.' },
      { tenantId: platform.id, actor: 'Cem A.', area: 'Operasyon', action: '#101 çekilişini yayına aldı.' },
      { tenantId: platform.id, actor: 'Sistem', area: 'Otomatik', action: '#110 süre sonunda iptal edildi; tam iade örneği.' },
    ],
  });

  const abcAdmin = await prisma.user.create({
    data: { email: 'admin@abcoto.demo', name: 'ABC Yönetici', publicCode: 'ABC-ADMIN', passwordHash },
  });
  const abcUser = await prisma.user.create({
    data: { email: 'uye@abcoto.demo', name: 'ABC Üye', publicCode: 'ABC-1001', passwordHash },
  });
  const abcSupplier = await prisma.supplier.create({
    data: { tenantId: abc.id, name: 'ABC OTO', type: 'Kiracı', stock: 6 },
  });
  await prisma.membership.create({ data: { tenantId: abc.id, userId: abcAdmin.id, role: Role.TENANT_ADMIN } });
  await prisma.membership.create({ data: { tenantId: abc.id, userId: abcUser.id, role: Role.PARTICIPANT } });
  await prisma.wallet.create({ data: { tenantId: abc.id, userId: abcUser.id, balance: 800, bonus: 0 } });
  await prisma.userProgress.create({ data: { tenantId: abc.id, userId: abcUser.id } });

  const abcDraw = await prisma.draw.create({
    data: {
      tenantId: abc.id,
      publicNo: 201,
      supplierId: abcSupplier.id,
      name: 'Yıllık bakım paketi',
      category: 'Otomobil',
      kind: 'car',
      marketValue: 18000,
      cost: 12000,
      expense: 800,
      ticketPrice: 20,
      ticketCount: 16,
      soldCount: 6,
      status: 'ACTIVE',
      durationType: 'WEEKLY',
      startsAt: new Date(now.getTime() - 3600000),
      endsAt: new Date(now.getTime() + 6 * 86400000),
      originalEndsAt: new Date(now.getTime() + 6 * 86400000),
    },
  });
  await addTickets({ tenantId: abc.id, drawId: abcDraw.id, start: 1, count: 4, publicCode: 'KTL-HAVUZ', price: 20 });
  await addTickets({ tenantId: abc.id, drawId: abcDraw.id, start: 5, count: 2, userId: abcUser.id, publicCode: 'ABC-1001', price: 20 });

  await prisma.draw.create({
    data: {
      tenantId: abc.id,
      publicNo: 202,
      supplierId: abcSupplier.id,
      name: 'Kış lastik seti',
      category: 'Otomobil',
      kind: 'car',
      marketValue: 22000,
      cost: 16000,
      expense: 700,
      ticketPrice: 25,
      ticketCount: 20,
      soldCount: 0,
      status: 'UPCOMING',
      durationType: 'WEEKLY',
      startsAt: new Date(now.getTime() + 2 * 86400000),
      endsAt: new Date(now.getTime() + 9 * 86400000),
      originalEndsAt: new Date(now.getTime() + 9 * 86400000),
    },
  });

  console.log('Seed tamam: Şansa Bak + ABC OTO');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
