export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const bookingId = searchParams.get('bookingId') || undefined;

    let pickupAt: Date | null = null;
    let returnAt: Date | null = null;

    if (bookingId) {
      const b = await prisma.booking.findUnique({
        where: { id: bookingId },
        select: { pickupAt: true, returnAt: true }
      });
      pickupAt = b?.pickupAt ?? null;
      returnAt = b?.returnAt ?? null;
    }

    // Categories (we assume slugs like 'sound', 'lighting', 'bild', 'access')
    const categories = await prisma.category.findMany({
      select: { id: true, slug: true, name: true },
      orderBy: [{ name: 'asc' }]
    });

    // Products
    const products = await prisma.product.findMany({
      select: {
        id: true, name: true, sku: true, type: true, active: true,
        defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true,
        qtyOnHand: true, storageUnit: true,
        category: { select: { id: true, slug: true, name: true } }
      },
      where: { active: true },
      orderBy: [{ name: 'asc' }]
    });

    let availabilityByProduct: Record<string, number> = {};
    if (pickupAt && returnAt) {
      const ids = products.map(p => p.id);
      const allocations = await prisma.allocation.findMany({
        where: { productId: { in: ids } }
      });
      for (const p of products) {
        const onHand = p.qtyOnHand ?? 0;
        const taken = allocations
          .filter(a => a.productId === p.id && (!bookingId || a.bookingId !== bookingId))
          .filter(a => overlaps(pickupAt!, returnAt!, a.start, a.end))
          .reduce((s, a) => s + a.qty, 0);
        availabilityByProduct[p.id] = Math.max(onHand - taken, 0);
      }
    }

    const productsOut = products.map(p => ({
      ...p,
      available: pickupAt && returnAt ? (availabilityByProduct[p.id] ?? (p.qtyOnHand ?? 0)) : (p.qtyOnHand ?? 0)
    }));

    // Packages (with items + product details)
    const packages = await prisma.package.findMany({
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true, name: true, sku: true, type: true,
                defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true,
                qtyOnHand: true, storageUnit: true,
                category: { select: { id: true, slug: true, name: true } }
              }
            }
          }
        }
      },
      orderBy: [{ name: 'asc' }]
    });

    return NextResponse.json({
      categories,
      products: productsOut,
      packages
    });
  } catch (e: any) {
    console.error('GET /api/ui/catalog error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}
