export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        customer: true,
        lines: {
          include: {
            product: {
              select: {
                id: true, name: true, sku: true, type: true, isPurchase: true,
                defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true,
                storageUnit: true
              }
            },
            package: {
              include: {
                items: {
                  include: {
                    product: {
                      select: {
                        id: true, name: true, sku: true, type: true,
                        defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true,
                        storageUnit: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!booking) {
      return NextResponse.json({ error: 'not-found', detail: 'Booking not found' }, { status: 404 });
    }

    return NextResponse.json({ booking });
  } catch (e: any) {
    console.error('GET /api/bookings/[id] error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}
