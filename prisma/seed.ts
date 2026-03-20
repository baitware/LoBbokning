/**
 * seed.ts — Products, categories, packages, sections, committees, customers,
 *           bookings, and damage records.
 *
 * This is the single seed entry point. Products/packages/categories are seeded
 * first via seedProducts(), then the rest of the demo data is created.
 *
 * Reference date: today's date at runtime.  All booking dates are calculated
 * relative to that date so the picking queue, warehouse, incoming, and
 * calendar views are populated immediately after seeding.
 *
 * Safe to re-run: bookings/accessories/allocations/damage records are wiped
 * and recreated each run; all other records are upserted.
 */

import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'node:path';
import { seedProducts } from './seed-from-products-json';

const raw = (process.env.DATABASE_URL ?? 'file:./prisma/dev.db').replace(/^file:/, '');
const dbUrl = path.isAbsolute(raw) ? raw : path.resolve(raw);
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: dbUrl }) });

// ─── date helper ─────────────────────────────────────────────────────────────
/** Date `offsetDays` from today at `hour` (local time). */
const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

function ref(offsetDays: number, hour = 12): Date {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, 0, 0, 0);
  return d;
}

/** Look up a product by SKU; throws if missing (run seed:products first). */
async function product(sku: string) {
  const p = await prisma.product.findUnique({ where: { sku } });
  if (!p) throw new Error(`Product not found: "${sku}". Run \`npm run prisma:seed\` to seed all data.`);
  return p;
}

/** Look up a package by SKU; throws if missing (run seed:products first). */
async function pkg(sku: string) {
  const p = await prisma.package.findUnique({ where: { sku } });
  if (!p) throw new Error(`Package not found: "${sku}". Run \`npm run prisma:seed\` to seed all data.`);
  return p;
}

async function run() {
  console.log('🌱  Starting seed…');
  await seedProducts(prisma);

  // ── 1. SECTIONS ────────────────────────────────────────────────────────────
  const sektionen = await prisma.section.upsert({
    where: { name: 'Teknologsektionen' },
    update: {},
    create: { name: 'Teknologsektionen', description: 'Teknologi & IT', active: true },
  });
  const natkult = await prisma.section.upsert({
    where: { name: 'Naturvetenskapssektionen' },
    update: {},
    create: { name: 'Naturvetenskapssektionen', description: 'Naturvetenskap & Kemi', active: true },
  });

  // ── 2. COMMITTEES ──────────────────────────────────────────────────────────
  const mottagningen = await prisma.committee.upsert({
    where: { sectionId_name: { sectionId: sektionen.id, name: 'Mottagningen' } },
    update: {},
    create: { name: 'Mottagningen', email: 'mottagningen@tek.example.com', sectionId: sektionen.id, description: 'Organiserar mottagningsveckan', active: true },
  });
  const nollk = await prisma.committee.upsert({
    where: { sectionId_name: { sectionId: sektionen.id, name: 'NollK' } },
    update: {},
    create: { name: 'NollK', email: 'nollk@tek.example.com', sectionId: sektionen.id, description: 'Nollningkommitten', active: true },
  });
  const fest = await prisma.committee.upsert({
    where: { sectionId_name: { sectionId: natkult.id, name: 'FestK' } },
    update: {},
    create: { name: 'FestK', email: 'festk@nat.example.com', sectionId: natkult.id, description: 'Festkommittén', active: true },
  });
  const sport = await prisma.committee.upsert({
    where: { sectionId_name: { sectionId: natkult.id, name: 'SportK' } },
    update: {},
    create: { name: 'SportK', email: 'sportk@nat.example.com', sectionId: natkult.id, description: 'Sportkommittén', active: true },
  });
  console.log('  ✓ 2 sections, 4 committees');

  // ── 3. CUSTOMERS ───────────────────────────────────────────────────────────
  const anna = await prisma.customer.upsert({
    where: { email: 'anna@example.com' },
    update: {},
    create: { name: 'Anna Andersson', email: 'anna@example.com', phone: '+46701234567', isStudent: true, sectionId: sektionen.id, committeeId: mottagningen.id, notes: 'Ordförande Mottagningen. Alltid punktlig med utrustningsåterlämnig.', preferredContact: 'email' },
  });
  const bjorn = await prisma.customer.upsert({
    where: { email: 'bjorn@example.com' },
    update: {},
    create: { name: 'Björn Bergström', email: 'bjorn@example.com', phone: '+46709876543', isStudent: true, sectionId: sektionen.id, committeeId: nollk.id, notes: 'Teknikansvarig NollK', preferredContact: 'phone' },
  });
  const cecilia = await prisma.customer.upsert({
    where: { email: 'cecilia@example.com' },
    update: {},
    create: { name: 'Cecilia Carlsson', email: 'cecilia@example.com', phone: '+46701112233', isStudent: true, sectionId: natkult.id, committeeId: fest.id, notes: 'Arrangörsansvarig FestK', preferredContact: 'email' },
  });
  const david = await prisma.customer.upsert({
    where: { email: 'david@example.com' },
    update: {},
    create: { name: 'David Davidsson', email: 'david@example.com', phone: '+46703344556', isStudent: false, notes: 'Extern kund – konferens', preferredContact: 'email' },
  });
  const eva = await prisma.customer.upsert({
    where: { email: 'eva@example.com' },
    update: {},
    create: { name: 'Eva Eriksson', email: 'eva@example.com', phone: '+46705566778', isStudent: true, sectionId: natkult.id, committeeId: sport.id, notes: 'Sportkvällar & utomhusevent' },
  });
  const frank = await prisma.customer.upsert({
    where: { email: 'frank@example.com' },
    update: {},
    create: { name: 'Frank Fredriksson', email: 'frank@example.com', phone: '+46708899001', isStudent: false, notes: 'Kund med skadat utrustningshistorik – dubbelkolla innan uthyrning' },
  });
  console.log('  ✓ 6 customers');

  // ── 4. PRODUCT LOOKUPS (requires seed:products to have run first) ──────────
  // Sound
  const sm58        = await product('shure-sm58');
  const tradlosMic  = await product('tradlos-mikrofon-shure-sm58');
  const smMic       = await product('mikrofon-behringer-med-knapp');
  const mixerSmall  = await product('litet-mixerbord-behringer-xenyx');
  const jblIrx      = await product('JBL-IRX-112BT-aktiv-hogtalare');
  const soundboks   = await product('soundboks-bluetooth-hogtalare');
  // Lighting
  const adjHex      = await product('american-dj-5p-hex');
  const adjUltrabar = await product('american-dj-ultrabar');
  const hazer       = await product('look-unique-hazer');
  const fog         = await product('adj-entourage');
  const strobe      = await product('1500w-strobe');
  // Bild
  const projektor   = await product('hd-projektor');
  const duk         = await product('projektorduk-2m');
  // Tillbehör
  const mikStativ   = await product('mikrofonstativ');
  const grendosa    = await product('grendosa');
  console.log('  ✓ Product lookups OK');

  // ── 5. PACKAGE LOOKUPS ─────────────────────────────────────────────────────
  const pkgLobKit  = await pkg('lob-kit');
  const pkgJvSmall = await pkg('jarnvagsvagnen-small');
  const pkgKalle   = await pkg('kalle-glader-gd-harryda-small');
  console.log('  ✓ Package lookups OK');

  // ── 6. ACCESSORY TYPES (upserted — safe to re-run) ────────────────────────
  const variantsXlr230 = JSON.stringify([
    { color: 'yellow', label: 'Gul',  colorCode: '#FCD34D' },
    { color: 'green',  label: 'Grön', colorCode: '#34D399' },
    { color: 'red',    label: 'Röd',  colorCode: '#F87171' },
  ]);
  const accessoryTypes = [
    { id: 'xlr',       name: 'XLR',            variants: variantsXlr230, sortOrder: 0 },
    { id: '230v',      name: '230V',            variants: variantsXlr230, sortOrder: 1 },
    { id: 'grendosa',  name: 'Grendosa',        variants: null,           sortOrder: 2 },
    { id: 'aux-rca',   name: 'AUX→RCA',         variants: null,           sortOrder: 3 },
    { id: 'aux-dxlr',  name: 'AUX→Dubbel XLR', variants: null,           sortOrder: 4 },
    { id: 'monojack',  name: 'Monoplugg',       variants: null,           sortOrder: 5 },
  ];
  for (const at of accessoryTypes) {
    await prisma.accessoryType.upsert({
      where: { id: at.id },
      update: { name: at.name, variants: at.variants, sortOrder: at.sortOrder },
      create: at,
    });
  }
  console.log('  ✓ Accessory types upserted');

  // ── 7. CLEAR TRANSACTIONAL DATA (safe re-seed) ────────────────────────────
  await prisma.damageRecord.deleteMany({});
  await prisma.bookingAccessory.deleteMany({});
  await prisma.allocation.deleteMany({});
  await prisma.bookingLine.deleteMany({});
  await prisma.booking.deleteMany({});
  console.log('  ✓ Previous bookings cleared');

  // ── 7. BOOKINGS ────────────────────────────────────────────────────────────

  // B1 – PENDING: student, future event → Incoming
  await prisma.booking.create({ data: {
    status: 'PENDING', source: 'manual',
    title: 'Mottagningsgasque – Annas Kör',
    customerId: anna.id,
    pickupAt: ref(3, 14), returnAt: ref(6, 10),
    paymentMethod: 'INVOICE',
    notesCustomer: 'Behöver mikrofoner + PA till sittning. Studentpris.',
    lines: { create: [
      { productId: sm58.id,       qty: 4, unitPrice: sm58.studentPrice,      vatRate: 25, isMapped: true, rawLabel: 'Shure SM58 ×4' },
      { productId: jblIrx.id,     qty: 2, unitPrice: jblIrx.studentPrice,    vatRate: 25, isMapped: true, rawLabel: 'JBL IRX112BT ×2' },
      { productId: mixerSmall.id, qty: 1, unitPrice: mixerSmall.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'Behringer Xenyx Mixer' },
      { productId: mikStativ.id,  qty: 4, unitPrice: mikStativ.studentPrice,  vatRate: 25, isMapped: true, rawLabel: 'Mikrofonstativ ×4' },
    ]},
  }});

  // B2 – PENDING: external, card payment + deposit, one unmapped line → Incoming
  await prisma.booking.create({ data: {
    status: 'PENDING', source: 'manual',
    title: 'Konferens Lindholmen',
    customerId: david.id,
    pickupAt: ref(5, 9), returnAt: ref(6, 17),
    paymentMethod: 'CARD',
    depositAmount: 50000,
    notesCustomer: 'Konferens för 80 pers. Projektor, duk + mikrofoner.',
    lines: { create: [
      { productId: projektor.id,  qty: 1, unitPrice: projektor.defaultPrice,  vatRate: 25, isMapped: true,  rawLabel: 'HD-Projektor' },
      { productId: duk.id,        qty: 1, unitPrice: duk.defaultPrice,        vatRate: 25, isMapped: true,  rawLabel: 'Projektorduk 2m' },
      { productId: tradlosMic.id, qty: 2, unitPrice: tradlosMic.defaultPrice, vatRate: 25, isMapped: true,  rawLabel: 'Trådlös mikrofon ×2' },
      { rawLabel: 'Clicker/laser pointer', qty: 1, isMapped: false },
    ]},
  }});

  // B3 – PENDING: inbound e-mail, no customer, all lines unmapped → tests mapping UI
  await prisma.booking.create({ data: {
    status: 'PENDING', source: 'sendgrid',
    externalRef: 'EML-20260222-001',
    title: 'Inkommen e-post – omappade rader',
    customerId: null,
    pickupAt: ref(8, 10), returnAt: ref(10, 17),
    paymentMethod: 'INVOICE',
    notesCustomer: 'Hej! Vi behöver ljud till en middag för ~50 pers på fredag.',
    lines: { create: [
      { rawLabel: '4st mikrofoner Shure', qty: 4, isMapped: false },
      { rawLabel: '2x högtalare PA',      qty: 2, isMapped: false },
      { rawLabel: 'Mixer liten',          qty: 1, isMapped: false },
      { rawLabel: 'Rökmaskin',            qty: 1, isMapped: false },
    ]},
  }});

  // B4 – APPROVED: pickup TODAY 10:00 → shows in Picking Queue
  await prisma.booking.create({ data: {
    status: 'APPROVED', source: 'manual',
    title: 'NollK Sittning',
    customerId: bjorn.id,
    pickupAt: ref(0, 10), returnAt: ref(2, 11),
    paymentMethod: 'INVOICE',
    lines: { create: [
      { packageId: pkgLobKit.id, qty: 1, unitPrice: pkgLobKit.studentPrice,  vatRate: 25, isMapped: true, rawLabel: 'LoB-kit' },
      { productId: adjHex.id,    qty: 4, unitPrice: adjHex.studentDealPrice, vatRate: 25, isMapped: true, rawLabel: 'American DJ 5P HEX ×4 (deal)' },
      { productId: fog.id,       qty: 1, unitPrice: fog.studentPrice,        vatRate: 25, isMapped: true, rawLabel: 'Rökmaskin ADJ Entourage' },
    ]},
    accessories: { create: [
      { accessoryId: 'xlr',      name: 'XLR-kabel',  variant: 'yellow', qty: 5, qtyPicked: 0, qtyReturned: 0 },
      { accessoryId: 'xlr',      name: 'XLR-kabel',  variant: 'green',  qty: 3, qtyPicked: 0, qtyReturned: 0 },
      { accessoryId: 'grendosa', name: 'Grendosa',   variant: null,     qty: 2, qtyPicked: 0, qtyReturned: 0 },
      { accessoryId: '230v',     name: '230V-kabel', variant: 'red',    qty: 4, qtyPicked: 0, qtyReturned: 0 },
    ]},
  }});

  // B5 – APPROVED: pickup TODAY 14:00 → also in Picking Queue
  await prisma.booking.create({ data: {
    status: 'APPROVED', source: 'manual',
    title: 'FestK Bal – Ljusrigg',
    customerId: cecilia.id,
    pickupAt: ref(0, 14), returnAt: ref(3, 12),
    paymentMethod: 'INVOICE',
    lines: { create: [
      { packageId: pkgJvSmall.id,  qty: 1, unitPrice: pkgJvSmall.studentPrice,  vatRate: 25, isMapped: true, rawLabel: 'Järnvägsvagnen Small' },
      { productId: adjUltrabar.id, qty: 4, unitPrice: adjUltrabar.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'Ultra Bar ×4' },
      { productId: strobe.id,      qty: 1, unitPrice: strobe.studentPrice,      vatRate: 25, isMapped: true, rawLabel: '1500W Strobe' },
    ]},
    accessories: { create: [
      { accessoryId: '230v',     name: '230V-kabel', variant: 'yellow', qty: 6, qtyPicked: 0, qtyReturned: 0 },
      { accessoryId: 'grendosa', name: 'Grendosa',   variant: null,     qty: 3, qtyPicked: 0, qtyReturned: 0 },
    ]},
  }});

  // B6 – APPROVED: pickup TOMORROW → queued but NOT in today's picking queue
  await prisma.booking.create({ data: {
    status: 'APPROVED', source: 'manual',
    title: 'SportK Utomhusevent',
    customerId: eva.id,
    pickupAt: ref(1, 9), returnAt: ref(2, 18),
    paymentMethod: 'INVOICE',
    lines: { create: [
      { productId: soundboks.id, qty: 2, unitPrice: soundboks.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'Soundboks ×2' },
      { productId: sm58.id,      qty: 2, unitPrice: sm58.studentPrice,      vatRate: 25, isMapped: true, rawLabel: 'SM58 ×2' },
      { productId: mikStativ.id, qty: 2, unitPrice: mikStativ.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'Mikrofonstativ ×2' },
    ]},
  }});

  // B7 – OUT: return TODAY 17:00 → shows in Warehouse (items still out)
  await prisma.booking.create({ data: {
    status: 'OUT', source: 'manual',
    title: 'Tekniksektion Pubkväll',
    customerId: bjorn.id,
    pickupAt: ref(-2, 14), returnAt: ref(0, 17),
    paymentMethod: 'INVOICE',
    lines: { create: [
      { productId: jblIrx.id,     qty: 2, unitPrice: jblIrx.defaultPrice,    vatRate: 25, isMapped: true, rawLabel: 'JBL IRX112BT ×2', qtyReturned: 0 },
      { productId: mixerSmall.id, qty: 1, unitPrice: mixerSmall.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'Mixer',           qtyReturned: 0 },
    ]},
    accessories: { create: [
      { accessoryId: 'xlr',      name: 'XLR-kabel', variant: 'green', qty: 4, qtyPicked: 4, qtyReturned: 0 },
      { accessoryId: 'grendosa', name: 'Grendosa',  variant: null,    qty: 1, qtyPicked: 1, qtyReturned: 0 },
    ]},
  }});

  // B8 – OUT: OVERDUE, return was yesterday → shows red in Warehouse
  await prisma.booking.create({ data: {
    status: 'OUT', source: 'manual',
    title: 'Naturgasque Kemi-sektionen',
    customerId: frank.id,
    pickupAt: ref(-4, 10), returnAt: ref(-1, 12),
    paymentMethod: 'CARD',
    depositAmount: 100000,
    notesCustomer: 'Kunden har inte svarat på påminnelse.',
    lines: { create: [
      { productId: tradlosMic.id, qty: 2, unitPrice: tradlosMic.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'Trådlös mikrofon ×2', qtyReturned: 0 },
      { productId: mixerSmall.id, qty: 1, unitPrice: mixerSmall.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'Mixer',               qtyReturned: 0 },
      { productId: sm58.id,       qty: 2, unitPrice: sm58.defaultPrice,       vatRate: 25, isMapped: true, rawLabel: 'SM58 ×2',             qtyReturned: 0 },
    ]},
  }});

  // B9 – OUT: active, return tomorrow
  await prisma.booking.create({ data: {
    status: 'OUT', source: 'manual',
    title: 'Projektion – Chalmers Seminarium',
    customerId: david.id,
    pickupAt: ref(-1, 8), returnAt: ref(1, 18),
    paymentMethod: 'INVOICE',
    lines: { create: [
      { productId: projektor.id, qty: 2, unitPrice: projektor.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'HD-Projektor ×2', qtyReturned: 0 },
      { productId: duk.id,       qty: 1, unitPrice: duk.defaultPrice,       vatRate: 25, isMapped: true, rawLabel: 'Projektorduk 2m',  qtyReturned: 0 },
    ]},
  }});

  // B10 – RETURNED: clean, no damage
  await prisma.booking.create({ data: {
    status: 'RETURNED', source: 'manual',
    title: 'Festival Teknik – Göteborg',
    customerId: anna.id,
    pickupAt: ref(-10, 10), returnAt: ref(-7, 15), returnedAt: ref(-7, 16),
    paymentMethod: 'INVOICE',
    lines: { create: [
      { packageId: pkgKalle.id,    qty: 1, unitPrice: pkgKalle.studentPrice,    vatRate: 25, isMapped: true, rawLabel: 'Kalle Glader / GD Small', qtyReturned: 1 },
      { productId: adjUltrabar.id, qty: 4, unitPrice: adjUltrabar.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'Ultra Bar ×4',             qtyReturned: 4 },
    ]},
    accessories: { create: [
      { accessoryId: 'xlr',  name: 'XLR-kabel', variant: 'yellow', qty: 10, qtyPicked: 10, qtyReturned: 10 },
      { accessoryId: '230v', name: '230V-kabel', variant: 'green',  qty: 4,  qtyPicked: 4,  qtyReturned: 4  },
    ]},
  }});

  // B11 – RETURNED: with damage (needs_repair + needs_assessment)
  const b11 = await prisma.booking.create({ data: {
    status: 'RETURNED', source: 'manual',
    title: 'Sångkväll med skador',
    customerId: frank.id,
    pickupAt: ref(-20, 12), returnAt: ref(-17, 12), returnedAt: ref(-17, 14),
    paymentMethod: 'CARD',
    depositAmount: 50000,
    totalDamageCost: 150000,
    lines: { create: [
      { productId: sm58.id,       qty: 2, unitPrice: sm58.defaultPrice,       vatRate: 25, isMapped: true, rawLabel: 'SM58 ×2',          qtyReturned: 2, isDamaged: true,  damageNotes: 'En enhet tappad – grillnät böjt',      damageCost: 80000 },
      { productId: tradlosMic.id, qty: 1, unitPrice: tradlosMic.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'Trådlös mikrofon', qtyReturned: 1, isDamaged: true,  damageNotes: 'Antennuttag lossat – behöver lödning', damageCost: 70000 },
      { productId: mikStativ.id,  qty: 3, unitPrice: mikStativ.defaultPrice,  vatRate: 25, isMapped: true, rawLabel: 'Stativ ×3',        qtyReturned: 3, isDamaged: false },
    ]},
  }, include: { lines: true }});

  const dmgB11Line1 = b11.lines.find((l: any) => l.productId === sm58.id)!;
  const dmgB11Line2 = b11.lines.find((l: any) => l.productId === tradlosMic.id)!;
  await prisma.damageRecord.create({ data: {
    bookingId: b11.id, bookingLineId: dmgB11Line1.id,
    damageType: 'broken',
    description: 'Grillnätet på SM58 är böjt efter att mikrofonen tappats under eventet.',
    costCents: 80000, repairStatus: 'needs_repair',
    repairNotes: 'Beställ nytt grillnät. Uppskattad reparationstid: 1 vecka.',
    isProcessed: false,
  }});
  await prisma.damageRecord.create({ data: {
    bookingId: b11.id, bookingLineId: dmgB11Line2.id,
    damageType: 'broken',
    description: 'Antennuttaget på trådlös mikrofon har lossnat. Kräver lödarbete.',
    costCents: 70000, repairStatus: 'needs_assessment',
    repairNotes: null,
    isProcessed: false,
  }});

  // B12 – RETURNED: total_loss scenario
  const b12 = await prisma.booking.create({ data: {
    status: 'RETURNED', source: 'manual',
    title: 'Utomhusfestival – regnvåta saker',
    customerId: cecilia.id,
    pickupAt: ref(-30, 9), returnAt: ref(-27, 10), returnedAt: ref(-27, 11),
    paymentMethod: 'CARD',
    depositAmount: 100000,
    totalDamageCost: 650000,
    lines: { create: [
      { productId: hazer.id, qty: 1, unitPrice: hazer.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'Look Unique Hazer', qtyReturned: 1, isDamaged: true,  damageNotes: 'Totalskadat av regn', damageCost: 650000 },
      { productId: fog.id,   qty: 1, unitPrice: fog.defaultPrice,   vatRate: 25, isMapped: true, rawLabel: 'Rökmaskin ADJ',      qtyReturned: 1, isDamaged: false },
    ]},
    accessories: { create: [
      { accessoryId: 'xlr', name: 'XLR-kabel', variant: 'red', qty: 3, qtyPicked: 3, qtyReturned: 2 },
    ]},
  }, include: { lines: true }});

  const dmgB12Line = b12.lines.find((l: any) => l.productId === hazer.id)!;
  await prisma.damageRecord.create({ data: {
    bookingId: b12.id, bookingLineId: dmgB12Line.id,
    damageType: 'other',
    description: 'Look Unique Hazer totalförstörd av regn under utomhusscen. Ej reparerbar.',
    costCents: 650000, repairStatus: 'total_loss',
    repairNotes: 'Avskriven. Behöver ersättas. Kunden debiteras 6500 SEK.',
    isProcessed: true,
  }});

  // B13 – RETURNED: repaired/resolved
  const b13 = await prisma.booking.create({ data: {
    status: 'RETURNED', source: 'manual',
    title: 'Reparat skadeärende (löst)',
    customerId: eva.id,
    pickupAt: ref(-45, 10), returnAt: ref(-42, 12), returnedAt: ref(-42, 13),
    paymentMethod: 'INVOICE',
    totalDamageCost: 30000,
    lines: { create: [
      { productId: smMic.id,  qty: 1, unitPrice: smMic.defaultPrice,  vatRate: 25, isMapped: true, rawLabel: 'Behringer Mikrofon',      qtyReturned: 1, isDamaged: true,  damageNotes: 'Av/påknappen fastnade', damageCost: 30000 },
      { productId: adjHex.id, qty: 4, unitPrice: adjHex.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'American DJ 5P HEX ×4', qtyReturned: 4, isDamaged: false },
    ]},
  }, include: { lines: true }});

  const dmgB13Line = b13.lines.find((l: any) => l.productId === smMic.id)!;
  await prisma.damageRecord.create({ data: {
    bookingId: b13.id, bookingLineId: dmgB13Line.id,
    damageType: 'broken',
    description: 'Av/påknappen på Behringer-mikrofon fastnade i på-läge.',
    costCents: 30000, repairStatus: 'repaired',
    repairNotes: 'Knapp utbytt av tekniker 2026-01-20. Enheten OK.',
    isProcessed: true,
  }});

  // B14 – CANCELLED
  await prisma.booking.create({ data: {
    status: 'CANCELLED', source: 'manual',
    title: 'Avbokning – Vinterbal',
    customerId: bjorn.id,
    pickupAt: ref(7, 12), returnAt: ref(9, 12),
    paymentMethod: 'INVOICE',
    notesCustomer: 'Kunden avbokade p.g.a. ändringar i evenemanget.',
    lines: { create: [
      { packageId: pkgLobKit.id, qty: 1, unitPrice: pkgLobKit.defaultPrice, vatRate: 25, isMapped: true, rawLabel: 'LoB-kit' },
      { productId: adjHex.id,    qty: 4, unitPrice: adjHex.defaultPrice,    vatRate: 25, isMapped: true, rawLabel: 'American DJ 5P HEX ×4' },
    ]},
  }});

  // B15 – DISCARDED
  await prisma.booking.create({ data: {
    status: 'DISCARDED', source: 'manual',
    title: 'Testbokning (kasserad)',
    customerId: anna.id,
    pickupAt: ref(-60, 12), returnAt: ref(-57, 12),
    paymentMethod: 'INVOICE',
    notesCustomer: 'Dubblettbokning – kasserad',
    lines: { create: [
      { productId: sm58.id, qty: 1, unitPrice: sm58.studentPrice, vatRate: 25, isMapped: true, rawLabel: 'SM58' },
    ]},
  }});

  console.log('  ✓ 15 bookings created');

  // ── 8. CUSTOMER STATS ─────────────────────────────────────────────────────
  await prisma.customer.update({ where: { id: anna.id    }, data: { totalBookings: 4, totalRevenue: 280000, lastBookingAt: ref(-10) } });
  await prisma.customer.update({ where: { id: bjorn.id   }, data: { totalBookings: 3, totalRevenue: 150000, lastBookingAt: ref(-2)  } });
  await prisma.customer.update({ where: { id: cecilia.id }, data: { totalBookings: 2, totalRevenue: 95000,  lastBookingAt: ref(-30) } });
  await prisma.customer.update({ where: { id: david.id   }, data: { totalBookings: 2, totalRevenue: 320000, lastBookingAt: ref(-1)  } });
  await prisma.customer.update({ where: { id: eva.id     }, data: { totalBookings: 2, totalRevenue: 60000,  lastBookingAt: ref(-45) } });
  await prisma.customer.update({ where: { id: frank.id   }, data: { totalBookings: 2, totalRevenue: 180000, lastBookingAt: ref(-20) } });

  console.log('');
  console.log('✅  Seed complete!');
  console.log('    2 sections  │  4 committees');
  console.log('    6 customers (3 student, 3 external)');
  console.log('    15 bookings:');
  console.log('       3× PENDING  (2 with mapped lines, 1 unmapped e-mail inbound)');
  console.log('       3× APPROVED (2 pickup TODAY → Picking Queue, 1 pickup tomorrow)');
  console.log('       3× OUT      (1 return today, 1 OVERDUE, 1 active until tomorrow)');
  console.log('       4× RETURNED (1 clean, 3 with damage records)');
  console.log('       1× CANCELLED  │  1× DISCARDED');
  console.log('    4 damage records: needs_assessment, needs_repair, total_loss, repaired');
}

run().catch(console.error).finally(() => prisma.$disconnect());
