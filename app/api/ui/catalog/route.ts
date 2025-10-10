export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ProductType } from '@prisma/client';

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const bookingId = searchParams.get('bookingId') || undefined;

    let pickupAt: Date | null = null;
    let returnAt: Date | null = null;
    let currentBookingNeeds: Record<string, number> = {};

    if (bookingId) {
      const b = await prisma.booking.findUnique({
        where: { id: bookingId },
        select: { 
          pickupAt: true, 
          returnAt: true,
          lines: {
            include: {
              product: { select: { id: true, type: true } },
              package: { 
                include: { 
                  items: { 
                    include: { 
                      product: { select: { id: true, type: true } } 
                    } 
                  } 
                } 
              }
            }
          }
        }
      });
      pickupAt = b?.pickupAt ?? null;
      returnAt = b?.returnAt ?? null;

      // Calculate needs from current booking lines (even if not allocated yet)
      if (b?.lines) {
        for (const line of b.lines) {
          if (line.product && line.product.type === ProductType.COUNTED) {
            currentBookingNeeds[line.product.id] = (currentBookingNeeds[line.product.id] || 0) + line.qty;
          }
          if (line.package) {
            for (const item of line.package.items) {
              if (item.product.type === ProductType.COUNTED) {
                currentBookingNeeds[item.product.id] = (currentBookingNeeds[item.product.id] || 0) + (item.qty * line.qty);
              }
            }
          }
        }
      }
    }

    // Fetch all data in parallel for better performance
    const [categories, products, packages] = await Promise.all([
      // Categories
      prisma.category.findMany({
        select: { id: true, slug: true, name: true },
        orderBy: [{ name: 'asc' }]
      }),
      
      // Products
      prisma.product.findMany({
        select: {
          id: true, name: true, sku: true, type: true, active: true,
          defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true,
          qtyOnHand: true, storageUnit: true,
          category: { select: { id: true, slug: true, name: true } }
        },
        where: { active: true },
        orderBy: [{ name: 'asc' }]
      }),
      
      // Packages (with items + product details)
      prisma.package.findMany({
        where: { active: true },
        select: {
          id: true,
          name: true,
          sku: true,
          defaultPrice: true,
          studentPrice: true,
          dealX: true,
          dealPrice: true,
          studentDealPrice: true,
          items: {
            include: {
              product: {
                select: {
                  id: true, name: true, sku: true, type: true,
                  defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true,
                  qtyOnHand: true, storageUnit: true,
                  category: { select: { id: true, slug: true, name: true } }
                }
              }
            }
          }
        },
        orderBy: [{ name: 'asc' }]
      })
    ]);

    let availabilityByProduct: Record<string, number> = {};
    if (pickupAt && returnAt) {
      const ids = products.map(p => p.id);
      const allocations = await prisma.allocation.findMany({
        where: { productId: { in: ids } }
      });
      for (const p of products) {
        const onHand = p.qtyOnHand ?? 0;
        // Don't exclude current booking from allocations - we handle it separately below
        const takenByAllocations = allocations
          .filter(a => a.productId === p.id && (!bookingId || a.bookingId !== bookingId))
          .filter(a => overlaps(pickupAt!, returnAt!, a.start, a.end))
          .reduce((s: number, a) => s + a.qty, 0);
        
        // Subtract current booking's needs from availability
        const takenByCurrentBooking = currentBookingNeeds[p.id] || 0;
        const totalTaken = takenByAllocations + takenByCurrentBooking;
        
        availabilityByProduct[p.id] = Math.max(onHand - totalTaken, 0);
      }
    }

    const productsOut = products.map(p => ({
      ...p,
      available: pickupAt && returnAt ? (availabilityByProduct[p.id] ?? (p.qtyOnHand ?? 0)) : (p.qtyOnHand ?? 0)
    }));

    const response = NextResponse.json({
      categories,
      products: productsOut,
      packages
    });
    
    // Add caching headers for static catalog data
    if (!bookingId) {
      response.headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    } else {
      response.headers.set('Cache-Control', 'private, max-age=60');
    }
    
    return response;
  } catch (e: any) {
    console.error('GET /api/ui/catalog error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}
