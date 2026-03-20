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
