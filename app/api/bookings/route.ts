export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { findOrCreateCustomer } from '@/lib/customer-utils';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { title, customerName, customerEmail, customerPhone, pickupAt, returnAt, notesCustomer } = body;

    if (!customerEmail || !pickupAt || !returnAt) {
      return NextResponse.json({ ok: false, error: 'missing-fields' }, { status: 400 });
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

    // Use our enhanced customer creation function that handles committees and sections
    const customer = await findOrCreateCustomer(
      customerEmail,
      customerName || customerEmail,
      customerPhone || null
    );

    const booking = await prisma.booking.create({
      data: {
        status: 'PENDING',
        source: 'manual',
        title: title || null,
        customerId: customer.id,
        pickupAt: pickup,
        returnAt: returnD,
        notesCustomer: notesCustomer || null,
      },
    });

    return NextResponse.json({ ok: true, booking });
  } catch (error) {
    console.error('Failed to create booking:', error);
    const message = error instanceof Error ? error.message : 'server-error';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
