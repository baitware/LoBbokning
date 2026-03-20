export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { rebuildAllocationsForBooking } from '@/lib/availability';
import { BookingStatus } from '@prisma/client';

const createJsonResponse = (s: number, p: Record<string, any>) => NextResponse.json(p, { status: s });

// Input validation helper
function validateBookingLineInput(body: Record<string, any>) {
  const productId: string | undefined = body.productId || undefined;
  const packageId: string | undefined = body.packageId || undefined;
  const freeLabel: string | undefined = (body.rawLabel || '').trim() || undefined;
  const qty: number = Number(body.qty || 1);

  if (!productId && !packageId && !freeLabel) {
    return { error: 'missing-item', detail: 'Provide productId, packageId or rawLabel' };
  }
  if (!Number.isFinite(qty) || qty < 1 || qty > 1000) {
    return { error: 'bad-qty', detail: 'Quantity must be between 1 and 1000' };
  }
  if (freeLabel && freeLabel.length > 200) {
    return { error: 'label-too-long', detail: 'Label must be less than 200 characters' };
  }

  return { productId, packageId, freeLabel, qty };
}

async function maybeRebuildAllocations(bookingId: string) {
  const b = await prisma.booking.findUnique({ where: { id: bookingId }, select: { status: true } });
  if (b && (b.status === BookingStatus.APPROVED || b.status === BookingStatus.OUT)) {
    await rebuildAllocationsForBooking(bookingId);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: bookingId } = await params;
    const body = await req.json().catch(() => ({}));
    
    const validation = validateBookingLineInput(body);
    if ('error' in validation) {
      return createJsonResponse(400, { ok: false, ...validation });
    }
    
    const { productId, packageId, freeLabel, qty } = validation;

    // Check if this product/package already exists in the booking
    if (productId || packageId) {
      const existing = await prisma.bookingLine.findFirst({
        where: {
          bookingId,
          ...(productId ? { productId } : {}),
          ...(packageId ? { packageId } : {}),
        },
      });

      if (existing) {
        // Update existing line by incrementing quantity
        const updated = await prisma.bookingLine.update({
          where: { id: existing.id },
          data: { qty: existing.qty + qty },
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
        });

        await maybeRebuildAllocations(bookingId);
        return createJsonResponse(200, { ok: true, line: updated, updated: true });
      }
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

    // Create new line (using nested connects is fine with your model)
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
    });

    await maybeRebuildAllocations(bookingId);
    return createJsonResponse(200, { ok: true, line });
  } catch (e: any) {
    console.error('POST /api/bookings/[id]/lines error', e);
    return createJsonResponse(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}


export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: bookingId } = await params;
    const body = await req.json().catch(() => ({}));
    const lineId: string = body.lineId;
    const qty: number = Number(body.qty);

    if (!lineId) return createJsonResponse(400, { ok: false, error: 'missing-lineId' });
    if (!Number.isFinite(qty) || qty < 1) return createJsonResponse(400, { ok: false, error: 'bad-qty' });

    const existing = await prisma.bookingLine.findUnique({ where: { id: lineId }, select: { bookingId: true } });
    if (!existing || existing.bookingId !== bookingId) {
      return createJsonResponse(404, { ok: false, error: 'not-found' });
    }

    const updated = await prisma.bookingLine.update({
      where: { id: lineId },
      data: { qty },
    });

    await maybeRebuildAllocations(bookingId);
    return createJsonResponse(200, { ok: true, line: updated });
  } catch (e: any) {
    console.error('PATCH /api/bookings/[id]/lines error', e);
    return createJsonResponse(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: bookingId } = await params;
    const { searchParams } = new URL(req.url);
    const lineId = searchParams.get('lineId') || undefined;
    if (!lineId) return createJsonResponse(400, { ok: false, error: 'missing-lineId' });

    const existing = await prisma.bookingLine.findUnique({ where: { id: lineId }, select: { bookingId: true } });
    if (!existing || existing.bookingId !== bookingId) {
      return createJsonResponse(404, { ok: false, error: 'not-found' });
    }

    await prisma.bookingLine.delete({ where: { id: lineId } });
    await maybeRebuildAllocations(bookingId);
    return createJsonResponse(200, { ok: true });
  } catch (e: any) {
    console.error('DELETE /api/bookings/[id]/lines error', e);
    return createJsonResponse(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}
