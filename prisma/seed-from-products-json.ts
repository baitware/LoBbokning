import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';

// Map site category keys -> our slugs
const CAT_MAP: Record<string, { slug: string; name: string }> = {
  ljud:       { slug: 'sound',    name: 'Sound' },
  ljus:       { slug: 'lighting', name: 'Lighting' },
  bild:       { slug: 'bild',     name: 'Bild' },
  tillbehor:  { slug: 'access',   name: 'Accessories' },
  paket:      { slug: 'packages', name: 'Packages' }, // only used to know it's packages; we won't assign package category
};

type Item = {
  id: number;
  name: string;
  short?: string;
  url: string;            // we'll use this as SKU
  prices: { student: number; normal: number };
  unit: string;           // e.g. "dygn" or "st"
  xForPrice?: { x: number; prices: { student: number; normal: number } } | null;
  description?: string;
};

type Root = {
  [k: string]: {
    description?: string;
    products: Item[];
  }
};

// Check if item should be treated as a package
function isKitOrPackage(name: string): boolean {
  const n = name.toLowerCase();
  return n.includes('kit') || n.includes('paket');
}

// simple heuristics: treat some accessories as UNTRACKED
function inferType(catKey: string, item: Item): 'COUNTED'|'UNTRACKED' {
  if (item.unit && item.unit.toLowerCase() === 'st') return 'UNTRACKED';
  if (catKey === 'tillbehor') {
    const n = item.name.toLowerCase();
    if (/(gaffa|tejp|kabel|grendosa|split|undercentral)/.test(n)) return 'UNTRACKED';
  }
  return 'COUNTED';
}

// normalize string for loose matching
const norm = (s: string) => s.toLowerCase().replace(/\s+/g,' ').replace(/[^a-z0-9åäö\- ]/gi,'').trim();

export async function seedProducts(prisma: PrismaClient) {
  const file = path.join(process.cwd(), 'prisma', 'products.json');
  const raw = fs.readFileSync(file, 'utf8');
  const data: Root = JSON.parse(raw);

  // 1) Upsert categories (except "paket" which we don't use as product category)
  const catIdBySlug = new Map<string, string>();
  for (const key of Object.keys(data)) {
    if (!CAT_MAP[key]) continue;
    const { slug, name } = CAT_MAP[key];
    if (slug === 'packages') continue;
    const cat = await prisma.category.upsert({
      where: { slug },
      update: { name },
      create: { slug, name },
    });
    catIdBySlug.set(slug, cat.id);
  }

  // 2) Upsert products per category
  // Keep an index by normalized name to resolve package items later
  const productIdByName = new Map<string, string>();
  const kitItems: Array<{ key: string; item: Item }> = [];

  for (const key of Object.keys(data)) {
    if (!CAT_MAP[key]) continue;
    if (key === 'paket') continue; // packages handled later
    const { slug } = CAT_MAP[key];
    const catId = catIdBySlug.get(slug) || null;
    const items = data[key].products || [];

    for (const it of items) {
      // Check if this should be a package instead of a product
      if (isKitOrPackage(it.name)) {
        kitItems.push({ key, item: it });
        continue;
      }

      const sku = it.url || `NO-SKU-${it.id}`;
      const type = inferType(key, it);
      const defaultPrice = it.prices?.normal ?? null;
      const studentPrice = it.prices?.student ?? null;
      const dealX = it.xForPrice?.x ?? null;
      const dealPrice = it.xForPrice?.prices?.normal ?? null;
      const studentDealPrice = it.xForPrice?.prices?.student ?? null;

      const prod = await prisma.product.upsert({
        where: { sku },
        update: {
          name: it.name,
          type,
          active: true,
          categoryId: catId,
          defaultPrice,
          studentPrice,
          unit: it.unit || 'dygn',
          dealX,
          dealPrice,
          studentDealPrice,
        },
        create: {
          sku,
          name: it.name,
          type,
          active: true,
          categoryId: catId,
          defaultPrice,
          studentPrice,
          unit: it.unit || 'dygn',
          dealX,
          dealPrice,
          studentDealPrice,
        }
      });

      productIdByName.set(norm(it.name), prod.id);
    }
  }

  // 3) Upsert packages (with items if we can parse them)
  const pkItemsFromHtml = (html?: string) => {
    if (!html) return [] as { qty: number; name: string }[];
    // very simple parse of "<li>1x Something</li>"
    const list: { qty: number; name: string }[] = [];
    const reLi = /<li>(.*?)<\/li>/gis;
    let m: RegExpExecArray | null;
    while ((m = reLi.exec(html)) !== null) {
      const text = m[1].replace(/<[^>]+>/g, '').trim();
      const mx = text.match(/^\s*(\d+)\s*[x×]\s*(.+)$/i);
      if (mx) list.push({ qty: parseInt(mx[1],10), name: mx[2].trim() });
    }
    return list;
  };

  const pk = data['paket']?.products || [];
  for (const pack of pk) {
    const sku = pack.url || `PKG-${pack.id}`;
    const defaultPrice = pack.prices?.normal ?? null;
    const studentPrice = pack.prices?.student ?? null;
    const dealX = pack.xForPrice?.x ?? null;
    const dealPrice = pack.xForPrice?.prices?.normal ?? null;
    const studentDealPrice = pack.xForPrice?.prices?.student ?? null;

    const created = await prisma.package.upsert({
      where: { sku },
      update: {
        name: pack.name,
        active: true,
        defaultPrice,
        studentPrice,
        unit: pack.unit || 'dygn',
        dealX,
        dealPrice,
      },
      create: {
        sku,
        name: pack.name,
        active: true,
        defaultPrice,
        studentPrice,
        unit: pack.unit || 'dygn',
        dealX,
        dealPrice,
      }
    });

    // clear and reinsert items from description list (best-effort)
    const parsed = pkItemsFromHtml(pack.description);
    await prisma.packageItem.deleteMany({ where: { packageId: created.id } });

    for (const it of parsed) {
      // resolve by name (tolerate capitalization / minor punctuation)
      const pid = productIdByName.get(norm(it.name))
        // also try loose contains (find first whose normalized name contains this normalized token)
        ?? (() => {
              const key = norm(it.name);
              for (const [nm, id] of productIdByName) {
                if (nm.includes(key) || key.includes(nm)) return id;
              }
              return undefined;
           })();

      if (pid) {
        await prisma.packageItem.create({
          data: { packageId: created.id, productId: pid, qty: it.qty > 0 ? it.qty : 1 }
        });
      } else {
        console.warn(`Package item not matched to product: "${it.name}"`);
      }
    }
  }

  // Process kit items found in other categories
  for (const { item: pack } of kitItems) {
    const sku = pack.url || `KIT-${pack.id}`;
    const defaultPrice = pack.prices?.normal ?? null;
    const studentPrice = pack.prices?.student ?? null;
    const dealX = pack.xForPrice?.x ?? null;
    const dealPrice = pack.xForPrice?.prices?.normal ?? null;

    const created = await prisma.package.upsert({
      where: { sku },
      update: {
        name: pack.name,
        active: true,
        defaultPrice,
        studentPrice,
        unit: pack.unit || 'dygn',
        dealX,
        dealPrice,
      },
      create: {
        sku,
        name: pack.name,
        active: true,
        defaultPrice,
        studentPrice,
        unit: pack.unit || 'dygn',
        dealX,
        dealPrice,
      }
    });

    // clear and reinsert items from description list (best-effort)
    const parsed = pkItemsFromHtml(pack.description);
    await prisma.packageItem.deleteMany({ where: { packageId: created.id } });

    for (const it of parsed) {
      const pid = productIdByName.get(norm(it.name))
        ?? (() => {
              const key = norm(it.name);
              for (const [nm, id] of productIdByName) {
                if (nm.includes(key) || key.includes(nm)) return id;
              }
              return undefined;
           })();

      if (pid) {
        await prisma.packageItem.create({
          data: { packageId: created.id, productId: pid, qty: it.qty > 0 ? it.qty : 1 }
        });
      } else {
        console.warn(`Kit/Package item not matched to product: "${it.name}" in ${pack.name}`);
      }
    }
  }

  console.log(`  ✓ Products, packages seeded from products.json (${kitItems.length} kits detected)`);
}

// Allow running standalone: ts-node prisma/seed-from-products-json.ts
if (require.main === module) {
  const raw = (process.env.DATABASE_URL ?? 'file:./prisma/dev.db').replace(/^file:/, '');
  const dbUrl = path.isAbsolute(raw) ? raw : path.resolve(raw);
  const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: dbUrl }) });
  seedProducts(prisma)
    .catch(console.error)
    .finally(() => prisma.$disconnect());
}
