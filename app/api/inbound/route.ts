import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const RX = /<!--BOOKING_JSON:([\s\S]*?):END-->/;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({} as any));
  const html = body.html || '';
  const text = body.text || '';
  const m = html.match(RX) || text.match(RX);

  if (!m) {
    return NextResponse.json({ ok: true, mode: 'no-payload' }, { status: 202 });
  }

  let payload: any;
  try { payload = JSON.parse(m[1]); } catch {
    return NextResponse.json({ ok: false, error: 'bad-json' }, { status: 400 });
  }

  const externalRef = body['message_id'] || body?.headers?.['message-id'] || null;

  const name = payload.customer?.fullName ||
               [payload.customer?.firstName, payload.customer?.lastName].filter(Boolean).join(' ') ||
               payload.customer?.email || 'Customer';

  const cust = await prisma.customer.upsert({
    where: { email: payload.customer?.email },
    update: { name },
    create: { name, email: payload.customer?.email, phone: payload.customer?.telephone ?? null },
  });

  const lines = [];
  for (const it of payload.items || []) {
    const product = it.sku ? await prisma.product.findUnique({ where: { sku: it.sku } }) : null;
    lines.push({
      rawLabel: it.name,
      qty: Number(it.qty || 1),
      productId: product?.id ?? null,
      isMapped: !!product,
      unitPrice: it.unit_price_ex_vat ?? null,
      vatRate: it.vatRate ?? 25,
    });
  }

  const booking = await prisma.booking.create({
    data: {
      status: 'PENDING',
      source: 'sendgrid',
      externalRef,
      customerId: cust.id,
      title: payload.title || `Booking for ${name}`,
      pickupAt: payload.pickup_at ? new Date(payload.pickup_at) : null,
      returnAt: payload.return_at ? new Date(payload.return_at) : null,
      notesCustomer: payload.message || null,
      lines: { create: lines },
    }
  });

  return NextResponse.json({ ok: true, mode: 'parsed', bookingId: booking.id });
}
