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

    if (!booking) {
      return NextResponse.json({ error: 'not-found', detail: 'Booking not found' }, { status: 404 });
    }

    const products = await prisma.product.findMany({
      where: { active: true },
      orderBy: [{ name: 'asc' }],
    });

    const packages = await prisma.package.findMany({
      where: { active: true },
      include: {
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: [{ name: 'asc' }],
    });

    return NextResponse.json({ booking, products, packages });
  } catch (e: any) {
    console.error('GET /api/ui/fulfillment/[id] error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}
