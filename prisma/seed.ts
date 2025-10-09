import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function run() {
  // Customer
  const anna = await prisma.customer.upsert({
    where: { email: 'anna@example.com' },
    update: {},
    create: { name: 'Anna Andersson', email: 'anna@example.com', phone: '+46701234567' },
  });

  // Products (COUNTED uses qtyOnHand; UNTRACKED is not stock-tracked)
  await prisma.product.createMany({
    data: [
      { sku: 'SM58',          name: 'Shure SM58 Microphone',        type: 'COUNTED',   defaultPrice: 120, vatRate: 25, active: true, qtyOnHand: 6,  storageUnit: 'Uthyrningen' },
      { sku: 'QLXD24',        name: 'Shure QLXD Wireless Handheld', type: 'COUNTED',   defaultPrice: 650, vatRate: 25, active: true, qtyOnHand: 3,  storageUnit: 'Uthyrningen' },
      { sku: 'LED-PAR-12x10', name: 'LED PAR 12x10W',               type: 'COUNTED',   defaultPrice: 250, vatRate: 25, active: true, qtyOnHand: 4,  storageUnit: 'Lilla' },
      { sku: 'XLR-10M',       name: 'XLR Cable 10m',                type: 'UNTRACKED', defaultPrice: 20,  vatRate: 25, active: true,                 storageUnit: 'Buren' },
      { sku: 'STAND-MIC',     name: 'Microphone Stand',             type: 'COUNTED',   defaultPrice: 30,  vatRate: 25, active: true, qtyOnHand: 20, storageUnit: 'Verkstan' },
    ]
  });


  // Categories
  const sound = await prisma.category.upsert({
    where: { slug: 'sound' },
    update: {},
    create: { slug: 'sound', name: 'Sound' },
  });
  const lighting = await prisma.category.upsert({
    where: { slug: 'lighting' },
    update: {},
    create: { slug: 'lighting', name: 'Lighting' },
  });
  const misc = await prisma.category.upsert({
    where: { slug: 'misc' },
    update: {},
    create: { slug: 'misc', name: 'Misc' },
  });

  // Assign products → categories
  await prisma.product.update({ where: { sku: 'SM58' },          data: { categoryId: sound.id } });
  await prisma.product.update({ where: { sku: 'QLXD24' },        data: { categoryId: sound.id } });
  await prisma.product.update({ where: { sku: 'LED-PAR-12x10' }, data: { categoryId: lighting.id } });
  await prisma.product.update({ where: { sku: 'XLR-10M' },       data: { categoryId: misc.id } });
  await prisma.product.update({ where: { sku: 'STAND-MIC' },     data: { categoryId: sound.id } });

  // Look up products (IDs) for package + booking lines
  const sm58   = await prisma.product.findUnique({ where: { sku: 'SM58' } });
  const stand  = await prisma.product.findUnique({ where: { sku: 'STAND-MIC' } });
  const xlr    = await prisma.product.findUnique({ where: { sku: 'XLR-10M' } });
  const par    = await prisma.product.findUnique({ where: { sku: 'LED-PAR-12x10' } });
  const qlxd   = await prisma.product.findUnique({ where: { sku: 'QLXD24' } });

  if (!sm58 || !stand || !xlr || !par || !qlxd) {
    throw new Error('Seed: expected base products to exist.');
  }

  // Demo package (NO category; has price)
  const vocalKit = await prisma.package.upsert({
    where: { sku: 'PKG-VOCAL' },
    update: {},
    create: {
      sku: 'PKG-VOCAL',
      name: 'Vocal Kit (1x SM58, 1x stand, 1x XLR-10m)',
      defaultPrice: 350,   // ex VAT
      active: true,
      items: {
        create: [
          { productId: sm58.id,  qty: 1 },   // COUNTED
          { productId: stand.id, qty: 1 },   // COUNTED
          { productId: xlr.id,   qty: 1 },   // UNTRACKED (ignored by availability)
        ],
      },
    },
  });
  console.log('Seeded package:', vocalKit.name);

  // Sample booking
  const b = await prisma.booking.create({
    data: {
      status: 'PENDING',
      source: 'seed',
      customerId: anna.id,
      title: 'Soundcheck Event',
      pickupAt: new Date(Date.now() + 24 * 3600 * 1000),
      returnAt: new Date(Date.now() + 2 * 24 * 3600 * 1000),
      notesCustomer: 'Small stage setup',
      lines: {
        create: [
          { rawLabel: 'Shure SM58',     qty: 4, productId: sm58.id, isMapped: true },
          { rawLabel: 'LED PAR 12x10W', qty: 2, productId: par.id,  isMapped: true },
          { rawLabel: 'XLR 10m',        qty: 6, productId: xlr.id,  isMapped: true }, // UNTRACKED: allowed; availability ignores
          { rawLabel: 'Wireless Handheld Kit', qty: 1, isMapped: false },            // an unmapped line example
        ],
      },
    },
  });
  console.log('Seeded. Booking id:', b.id);
}

run().finally(() => prisma.$disconnect());
