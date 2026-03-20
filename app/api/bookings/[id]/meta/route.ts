// app/api/bookings/[id]/meta/route.ts
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { updateCustomerStats } from '@/lib/customer-utils';
import { createNoonISO, isSunday, sanitizeString } from '@/lib/api-utils';

function jsonResponse(status: number, data: Record<string, unknown>) {
  return NextResponse.json(data, { status });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const b = await req.json().catch(() => ({}));

    const title = sanitizeString(b.title);
    const notesCustomer = b.notesCustomer?.toString() ?? '';
    const customerId = sanitizeString(b.customerId);
    const pickupDate = sanitizeString(b.pickupDate);
    const returnDate = sanitizeString(b.returnDate);
    const paymentMethod = ['CARD', 'INVOICE'].includes(b.paymentMethod) ? b.paymentMethod as 'CARD' | 'INVOICE' : undefined;

    const booking = await prisma.booking.findUnique({
      where: { id },
      select: { id: true, customerId: true },
    });
    if (!booking) return jsonResponse(404, { ok: false, error: 'booking-not-found' });

    const patch: Partial<{
      pickupAt: string;
      returnAt: string;
      title: string;
      notesCustomer: string | null;
      paymentMethod: 'CARD' | 'INVOICE';
      depositAmount: number | null;
      customerId: string;
    }> = {};

    if (pickupDate) {
      if (isSunday(pickupDate)) return jsonResponse(400, { ok: false, error: 'pickup-on-sunday' });
      patch.pickupAt = createNoonISO(pickupDate);
    }
    if (returnDate) {
      if (isSunday(returnDate)) return jsonResponse(400, { ok: false, error: 'return-on-sunday' });
      patch.returnAt = createNoonISO(returnDate);
    }
    if (pickupDate && returnDate) {
      const p = new Date(patch.pickupAt!);
      const r = new Date(patch.returnAt!);
      if (r <= p) return jsonResponse(400, { ok: false, error: 'return-before-pickup' });
    }

    if (title !== '') patch.title = title;
    if (b.notesCustomer !== undefined) patch.notesCustomer = notesCustomer || null;
    if (customerId) patch.customerId = customerId;

    if (paymentMethod) {
      patch.paymentMethod = paymentMethod;

      if (paymentMethod === 'CARD') {
        const bookingWithLines = await prisma.booking.findUnique({
          where: { id },
          include: {
            lines: {
              include: {
                product: {
                  select: {
                    defaultPrice: true, studentPrice: true,
                    dealX: true, dealPrice: true, studentDealPrice: true,
                  },
                },
                package: {
                  select: {
                    defaultPrice: true, studentPrice: true,
                    dealX: true, dealPrice: true, studentDealPrice: true,
                  },
                },
              },
            },
            customer: { select: { isStudent: true } },
          },
        });

        if (bookingWithLines) {
          const { computeLinePrice } = await import('@/lib/pricing');

          const customerForDeposit = customerId
            ? await prisma.customer.findUnique({ where: { id: customerId }, select: { isStudent: true } })
            : bookingWithLines.customer;

          const isStudentBooking = !!customerForDeposit?.isStudent;

          const oneDayCost = bookingWithLines.lines.reduce((sum, line) => {
            return sum + computeLinePrice({
              qty: line.qty,
              isStudent: isStudentBooking,
              product: line.product ?? undefined,
              pkg: line.package ?? undefined,
            });
          }, 0);

          patch.depositAmount = Math.round(oneDayCost * 100);
        }
      } else {
        patch.depositAmount = null;
      }
    }

    if (Object.keys(patch).length > 0) {
      await prisma.booking.update({ where: { id }, data: patch });

      if (patch.customerId) {
        await updateCustomerStats(patch.customerId);
        if (booking.customerId && booking.customerId !== patch.customerId) {
          await updateCustomerStats(booking.customerId);
        }
      }
    }

    return jsonResponse(200, { ok: true });
  } catch (e: any) {
    console.error('PATCH /api/bookings/[id]/meta', e);
    return jsonResponse(500, { ok: false, error: 'server-error', detail: e?.message });
  }
}
