export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(()=> ({}));
  const { title, customerName, customerEmail, customerPhone, pickupAt, returnAt, notesCustomer } = body;

  if (!customerEmail || !pickupAt || !returnAt) {
    return NextResponse.json({ ok:false, error:'missing-fields' }, { status: 400 });
  }

  // Validate dates
  const pickup = new Date(pickupAt);
  const returnD = new Date(returnAt);
  
  // Check for Sunday
  if (pickup.getDay() === 0) {
    return NextResponse.json({ ok: false, error: 'pickup-on-sunday' }, { status: 400 });
  }
  if (returnD.getDay() === 0) {
    return NextResponse.json({ ok: false, error: 'return-on-sunday' }, { status: 400 });
  }
  
  // Check return is after pickup
  if (returnD <= pickup) {
    return NextResponse.json({ ok: false, error: 'return-before-pickup' }, { status: 400 });
  }

  const customer = await prisma.customer.upsert({
    where: { email: customerEmail },
    update: { name: customerName ?? undefined, phone: customerPhone ?? undefined },
    create: { name: customerName || customerEmail, email: customerEmail, phone: customerPhone || null }
  });

  const booking = await prisma.booking.create({
    data: {
      status: 'PENDING',
      source: 'manual',
      title: title || null,
      customerId: customer.id,
      pickupAt: pickup,
      returnAt: returnD,
      notesCustomer: notesCustomer || null,
    }
  });

  return NextResponse.json({ ok:true, booking });
}
