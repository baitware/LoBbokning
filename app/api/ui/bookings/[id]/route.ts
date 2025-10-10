export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: {
        customer: true,
        lines: {
          include: {
            product: true,
            package: {
              include: {
                items: {
                  include: {
                    product: true
                  }
                }
              }
            }
          }
        }
      }
    });

    return NextResponse.json({ booking, products: [] });
  } catch (e: any) {
    console.error('GET /api/ui/bookings/[id] error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}
