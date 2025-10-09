export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(()=> ({}));
  const { title, customerName, customerEmail, customerPhone, pickupAt, returnAt, notesCustomer } = body;

  if (!customerEmail || !pickupAt || !returnAt) {
    return NextResponse.json({ ok:false, error:'missing-fields' }, { status: 400 });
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
      pickupAt: new Date(pickupAt),
      returnAt: new Date(returnAt),
      notesCustomer: notesCustomer || null,
    }
  });

  return NextResponse.json({ ok:true, booking });
}
