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
            product: {
              select: {
                id: true, name: true, sku: true, type: true,
                defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true,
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
                        defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true,
                        storageUnit: true
                      }
                    }
                  }
                }
              },
              select: {
                id: true, name: true, sku: true,
                defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true,
                items: true
              }
            }
          }
        }
      }
    });

    // You no longer need products here since catalog endpoint serves them,
    // but keeping an empty array preserves older client shapes, harmless.
    return NextResponse.json({ booking, products: [] });
  } catch (e: any) {
    console.error('GET /api/ui/bookings/[id] error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}
