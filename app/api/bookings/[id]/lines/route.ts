export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { rebuildAllocationsForBooking } from '@/lib/availability';

const J = (s: number, p: any) => NextResponse.json(p, { status: s });

async function maybeRebuildAllocations(bookingId: string) {
  const b = await prisma.booking.findUnique({ where: { id: bookingId }, select: { status: true } });
  if (b && (b.status === 'APPROVED' || b.status === 'OUT')) {
    await rebuildAllocationsForBooking(bookingId);
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id;
    const body = await req.json().catch(() => ({}));
    const productId: string | undefined = body.productId || undefined;
    const packageId: string | undefined = body.packageId || undefined;
    const freeLabel: string | undefined = (body.rawLabel || '').trim() || undefined;
    const qty: number = Number(body.qty || 1);

    if (!productId && !packageId && !freeLabel) {
      return J(400, { ok: false, error: 'missing-item', detail: 'Provide productId, packageId or rawLabel' });
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return J(400, { ok: false, error: 'bad-qty' });
    }

    // Determine required rawLabel
    let rawLabel = freeLabel || null;
    if (!rawLabel && productId) {
      const p = await prisma.product.findUnique({ where: { id: productId }, select: { name: true } });
      rawLabel = p?.name || 'Item';
    } else if (!rawLabel && packageId) {
      const pk = await prisma.package.findUnique({ where: { id: packageId }, select: { name: true } });
      rawLabel = pk?.name || 'Package';
    }

    // Create line (using nested connects is fine with your model)
    const line = await prisma.bookingLine.create({
      data: {
        booking: { connect: { id: bookingId } },
        product: productId ? { connect: { id: productId } } : undefined,
        package: packageId ? { connect: { id: packageId } } : undefined,
        rawLabel: rawLabel!,               // <- now guaranteed
        qty,
        isMapped: !!(productId || packageId),
      },
      include: {
        product: {
          select: {
            id: true, name: true, sku: true, type: true,
            defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, storageUnit: true
          }
        },
        package: {
          include: {
            items: {
              include: {
                product: {
                  select: {
                    id: true, name: true, sku: true, type: true,
                    defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, storageUnit: true
                  }
                }
              }
            }
          }
        }
      }
    });

    await maybeRebuildAllocations(bookingId);
    return J(200, { ok: true, line });
  } catch (e: any) {
    console.error('POST /api/bookings/[id]/lines error', e);
    return J(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}


export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id;
    const body = await req.json().catch(() => ({}));
    const lineId: string = body.lineId;
    const qty: number = Number(body.qty);

    if (!lineId) return J(400, { ok: false, error: 'missing-lineId' });
    if (!Number.isFinite(qty) || qty < 1) return J(400, { ok: false, error: 'bad-qty' });

    const updated = await prisma.bookingLine.update({
      where: { id: lineId },
      data: { qty },
    });

    await maybeRebuildAllocations(bookingId);
    return J(200, { ok: true, line: updated });
  } catch (e: any) {
    console.error('PATCH /api/bookings/[id]/lines error', e);
    return J(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id;
    const { searchParams } = new URL(req.url);
    const lineId = searchParams.get('lineId') || undefined;
    if (!lineId) return J(400, { ok: false, error: 'missing-lineId' });

    await prisma.bookingLine.delete({ where: { id: lineId } });
    await maybeRebuildAllocations(bookingId);
    return J(200, { ok: true });
  } catch (e: any) {
    console.error('DELETE /api/bookings/[id]/lines error', e);
    return J(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}
