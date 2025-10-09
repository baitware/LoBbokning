export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function J(status: number, payload: any) { return NextResponse.json(payload, { status }); }
function isSunday(dateStr: string) {
  const [y,m,d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m??1)-1, d??1);
  return dt.getDay() === 0;
}
function atNoonLocalISO(dateStr: string) {
  const [y,m,d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m??1)-1, d??1, 12, 0, 0, 0);
  return dt.toISOString();
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const body = await req.json().catch(()=> ({}));

    const title = (body.title ?? '').toString().trim();
    const notesCustomer = (body.notesCustomer ?? '').toString();
    const customerName = (body.customerName ?? '').toString().trim();
    const customerEmail = (body.customerEmail ?? '').toString().trim();
    const customerPhone = (body.customerPhone ?? '').toString().trim();
    const pickupDate = (body.pickupDate ?? '').toString().trim();   // YYYY-MM-DD
    const returnDate = (body.returnDate ?? '').toString().trim();   // YYYY-MM-DD

    // ensure booking exists and get customer id
    const booking = await prisma.booking.findUnique({
      where: { id },
      select: { id: true, customerId: true }
    });
    if (!booking) return J(404, { ok:false, error:'booking-not-found' });

    // validate dates if provided
    let patchBooking: any = {};
    if (pickupDate) {
      if (isSunday(pickupDate)) return J(400, { ok:false, error:'pickup-on-sunday' });
      patchBooking.pickupAt = atNoonLocalISO(pickupDate);
    }
    if (returnDate) {
      if (isSunday(returnDate)) return J(400, { ok:false, error:'return-on-sunday' });
      patchBooking.returnAt = atNoonLocalISO(returnDate);
    }
    if (pickupDate && returnDate) {
      const p = new Date(patchBooking.pickupAt), r = new Date(patchBooking.returnAt);
      if (r <= p) return J(400, { ok:false, error:'return-before-pickup' });
    }

    if (title !== '') patchBooking.title = title;
    // allow clearing notes by sending empty string
    if (body.notesCustomer !== undefined) patchBooking.notesCustomer = notesCustomer || null;

    // update customer (optional)
    if (customerEmail || customerName || customerPhone) {
      await prisma.customer.update({
        where: { id: booking.customerId || '' },
        data: {
          ...(customerName ? { name: customerName } : {}),
          ...(customerEmail ? { email: customerEmail } : {}),
          ...(customerPhone ? { phone: customerPhone } : {}),
        }
      }).catch(()=> null); // ignore if no customerId
    }

    if (Object.keys(patchBooking).length > 0) {
      await prisma.booking.update({ where: { id }, data: patchBooking });
    }

    return J(200, { ok:true });
  } catch (e:any) {
    console.error('PATCH /api/bookings/[id]/meta error', e);
    return J(500, { ok:false, error:'server-error', detail: e?.message ?? String(e) });
  }
}
