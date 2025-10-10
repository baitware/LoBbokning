// lib/availability.ts
import { prisma } from '@/lib/prisma';
import { ProductType } from '@prisma/client';

type Need = { productId: string; label: string; qty: number };

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd; // strict overlap
}

export async function explodeBookingNeeds(bookingId: string): Promise<Need[]> {
  try {
    const b = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        lines: {
          include: {
            product: { select: { id: true, name: true, type: true } },
            package: { include: { items: { include: { product: { select: { id: true, name: true, type: true } } } } } }
          }
        }
      }
    });
    if (!b || !b.pickupAt || !b.returnAt) return [];

    const needs: Need[] = [];
    for (const l of b.lines) {
      if (l.product && l.product.type === ProductType.COUNTED) {
        needs.push({ productId: l.product.id, label: l.product.name, qty: l.qty });
      }
      if (l.package) {
        for (const it of l.package.items) {
          if (it.product.type === ProductType.COUNTED) {
            needs.push({
              productId: it.product.id,
              label: it.product.name,
              qty: it.qty * l.qty
            });
          }
        }
      }
    }
    // collapse by product
    const map = new Map<string, Need>();
    for (const n of needs) {
      const prev = map.get(n.productId);
      map.set(n.productId, prev ? { ...prev, qty: prev.qty + n.qty } : n);
    }
    return Array.from(map.values());
  } catch (error) {
    console.error('Error exploding booking needs:', error);
    return [];
  }
}

/**
 * Checks availability using current allocations.
 * Returns issues like: [{ productId, label, need, have }]
 */
export async function checkBookingAvailability(bookingId: string) {
  try {
    const b = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, pickupAt: true, returnAt: true }
    });
    if (!b || !b.pickupAt || !b.returnAt) return { issues: [] as { productId: string; label: string; need: number; have: number }[] };

    const needs = await explodeBookingNeeds(bookingId);

    // Fetch products and existing allocations in the window
    const productIds = needs.map(n => n.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, qtyOnHand: true }
    });

    const allocations = await prisma.allocation.findMany({
      where: {
        productId: { in: productIds },
        // rough filter; we'll do exact overlap check below
      }
    });

    const issues: { productId: string; label: string; need: number; have: number }[] = [];
    for (const n of needs) {
      const p = products.find(p => p.id === n.productId);
      const onHand = p?.qtyOnHand ?? 0;
      // sum overlapping allocations NOT from this booking
      const taken = allocations
        .filter(a => a.productId === n.productId && a.bookingId !== bookingId)
        .filter(a => overlaps(b.pickupAt!, b.returnAt!, a.start, a.end))
        .reduce((s: number, a) => s + a.qty, 0);

      const have = Math.max(onHand - taken, 0);
      if (have < n.qty) {
        issues.push({ productId: n.productId, label: n.label, need: n.qty, have });
      }
    }
    return { issues };
  } catch (error) {
    console.error('Error checking booking availability:', error);
    return { issues: [] as { productId: string; label: string; need: number; have: number }[] };
  }
}

/**
 * Rebuild allocations for a booking (used on Approve/Out, and when editing lines of approved/out bookings).
 * Idempotent: deletes existing allocations for the booking, then recreates from lines.
 */
export async function rebuildAllocationsForBooking(bookingId: string) {
  try {
    const b = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, pickupAt: true, returnAt: true }
    });
    if (!b?.pickupAt || !b?.returnAt) return;

    const needs = await explodeBookingNeeds(bookingId);
    await prisma.allocation.deleteMany({ where: { bookingId } });
    if (needs.length === 0) return;

    await prisma.$transaction(
      needs.map(n =>
        prisma.allocation.create({
          data: {
            bookingId,
            productId: n.productId,
            qty: n.qty,
            start: b.pickupAt!,
            end: b.returnAt!
          }
        })
      )
    );
  } catch (error) {
    console.error('Error rebuilding allocations for booking:', error);
    throw error; // Re-throw since this is a critical operation
  }
}
