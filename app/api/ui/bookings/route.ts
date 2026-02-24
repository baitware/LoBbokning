import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ProductType } from '@prisma/client';

export async function GET() {
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      customer: true,
      lines: {
        include: {
          product: { select: { id: true, name: true, type: true } },
          package: {
            include: {
              items: { include: { product: { select: { id: true, name: true, type: true } } } }
            }
          }
        }
      }
    }
  });

  // Batch availability check: compute needs for all bookings, then fetch
  // all relevant allocations and products in ONE query each.
  const bookingsWithDates = bookings.filter(b => b.pickupAt && b.returnAt);

  // 1. Compute per-booking needs from lines
  type Need = { productId: string; label: string; qty: number };
  const needsByBooking = new Map<string, Need[]>();
  const allProductIds = new Set<string>();

  for (const b of bookingsWithDates) {
    const needs: Need[] = [];
    for (const l of b.lines) {
      if (l.product && l.product.type === ProductType.COUNTED) {
        needs.push({ productId: l.product.id, label: l.product.name, qty: l.qty });
        allProductIds.add(l.product.id);
      }
      if (l.package) {
        for (const it of l.package.items) {
          if (it.product.type === ProductType.COUNTED) {
            needs.push({ productId: it.product.id, label: it.product.name, qty: it.qty * l.qty });
            allProductIds.add(it.product.id);
          }
        }
      }
    }
    // Collapse duplicates by productId
    const map = new Map<string, Need>();
    for (const n of needs) {
      const prev = map.get(n.productId);
      map.set(n.productId, prev ? { ...prev, qty: prev.qty + n.qty } : n);
    }
    needsByBooking.set(b.id, Array.from(map.values()));
  }

  // 2. Fetch all products and allocations in ONE query each
  const productIds = Array.from(allProductIds);
  const [products, allocations] = await Promise.all([
    productIds.length > 0
      ? prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, qtyOnHand: true } })
      : [],
    productIds.length > 0
      ? prisma.allocation.findMany({ where: { productId: { in: productIds } } })
      : []
  ]);

  const onHandMap = new Map(products.map(p => [p.id, p.qtyOnHand ?? 0]));

  // 3. Compute availability issues per booking
  function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
    return aStart < bEnd && bStart < aEnd;
  }

  const withAvail = bookings.map(b => {
    const needs = needsByBooking.get(b.id) || [];
    if (needs.length === 0 || !b.pickupAt || !b.returnAt) {
      return { ...b, _availability: { issues: [] } };
    }

    const issues: { productId: string; label: string; need: number; have: number }[] = [];
    for (const n of needs) {
      const onHand = onHandMap.get(n.productId) ?? 0;
      const taken = allocations
        .filter(a => a.productId === n.productId && a.bookingId !== b.id)
        .filter(a => overlaps(b.pickupAt!, b.returnAt!, a.start, a.end))
        .reduce((s, a) => s + a.qty, 0);
      const have = Math.max(onHand - taken, 0);
      if (have < n.qty) {
        issues.push({ productId: n.productId, label: n.label, need: n.qty, have });
      }
    }

    return { ...b, _availability: { issues } };
  });

  return NextResponse.json({ bookings: withAvail });
}
