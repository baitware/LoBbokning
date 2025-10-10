export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function jsonError(status: number, error: string, detail?: unknown) {
  return NextResponse.json({ ok: false, error, detail }, { status });
}

// Quick GET to verify routing from the browser or curl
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
                defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true,
                storageUnit: true
              }
            },
            // ✅ include-only (no select) here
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

    return NextResponse.json({ booking, products: [] });
  } catch (e: any) {
    console.error('GET /api/ui/bookings/[id] error', e);
    return NextResponse.json({ error: 'server-error', detail: e?.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id;
    if (!bookingId) return jsonError(400, 'missing-bookingId');

    const body = await req.json().catch(() => ({}));
    const productId = (body.productId || '').toString().trim();
    const rawLabel = (body.rawLabel || '').toString().trim();
    const qty = Number(body.qty ?? 1) || 1;

    if (!productId && !rawLabel) return jsonError(400, 'missing-productId-or-rawLabel');

    // Ensure booking exists (clear error if not)
    const exists = await prisma.booking.findUnique({ where: { id: bookingId }, select: { id: true } });
    if (!exists) return jsonError(404, 'booking-not-found');

    const line = await prisma.bookingLine.create({
      data: {
        bookingId,
        productId: productId || null,
        rawLabel: productId ? null : rawLabel || null,
        qty,
        isMapped: !!productId,
      },
      include: { product: true },
    });

    return NextResponse.json({ ok: true, line });
  } catch (e) {
    console.error('POST /bookings/[id]/lines failed', e);
    return jsonError(500, 'server-error', (e as Error).message);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id;
    if (!bookingId) return jsonError(400, 'missing-bookingId');

    const body = await req.json().catch(() => ({}));
    const lineId = (body.lineId || '').toString();
    const qty = Number(body.qty ?? NaN);

    if (!lineId) return jsonError(400, 'missing-lineId');
    if (!Number.isFinite(qty) || qty < 1) return jsonError(400, 'bad-qty');

    const line = await prisma.bookingLine.update({
      where: { id: lineId },
      data: { qty },
      include: { product: true },
    });

    return NextResponse.json({ ok: true, line });
  } catch (e) {
    console.error('PATCH /bookings/[id]/lines failed', e);
    return jsonError(500, 'server-error', (e as Error).message);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(req.url);
    const lineId = (searchParams.get('lineId') || '').toString();
    if (!lineId) return jsonError(400, 'missing-lineId');

    await prisma.bookingLine.delete({ where: { id: lineId } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('DELETE /bookings/[id]/lines failed', e);
    return jsonError(500, 'server-error', (e as Error).message);
  }
}
