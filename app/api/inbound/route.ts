import { NextRequest, NextResponse } from 'next/server';
import { BookingStatus } from '@prisma/client';
import { BOOKING_SOURCES, API_ERRORS, DEFAULT_VALUES } from '@/lib/constants';
import { findOrCreateCustomer } from '@/lib/customer-utils';
import { prisma } from '@/lib/prisma';

const RX = /<!--BOOKING_JSON:([\s\S]*?):END-->/;

function isValidDate(date: unknown): boolean {
  return date instanceof Date && !isNaN(date.getTime());
}

function parseDate(dateString: string | null | undefined): Date | null {
  if (!dateString) return null;
  const date = new Date(dateString);
  return isValidDate(date) ? date : null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const html = body.html || '';
    const text = body.text || '';
    const m = html.match(RX) || text.match(RX);

    if (!m) {
      return NextResponse.json({ ok: true, mode: 'no-payload' }, { status: 202 });
    }

    let payload: Record<string, any>;
    try { payload = JSON.parse(m[1]); } catch {
      return NextResponse.json({ ok: false, error: API_ERRORS.BAD_JSON }, { status: 400 });
    }

    const externalRef = body['message_id'] || body?.headers?.['message-id'] || null;

    const customerEmail = payload.customer?.email;
    if (!customerEmail) {
      return NextResponse.json({ ok: false, error: API_ERRORS.MISSING_CUSTOMER_EMAIL }, { status: 400 });
    }

    const name = payload.customer?.fullName ||
                 [payload.customer?.firstName, payload.customer?.lastName].filter(Boolean).join(' ') ||
                 payload.customer?.email || 'Customer';

    const cust = await findOrCreateCustomer(
      customerEmail,
      name,
      payload.customer?.telephone ?? null,
      typeof payload.customer?.isStudent === 'boolean' ? payload.customer?.isStudent : undefined
    );

    // Validate dates
    const pickupAt = parseDate(payload.pickup_at);
    const returnAt = parseDate(payload.return_at);
    
    if (payload.pickup_at && !pickupAt) {
      return NextResponse.json({ ok: false, error: API_ERRORS.INVALID_PICKUP_DATE }, { status: 400 });
    }
    if (payload.return_at && !returnAt) {
      return NextResponse.json({ ok: false, error: API_ERRORS.INVALID_RETURN_DATE }, { status: 400 });
    }
    if (pickupAt && returnAt && pickupAt >= returnAt) {
      return NextResponse.json({ ok: false, error: API_ERRORS.PICKUP_AFTER_RETURN }, { status: 400 });
    }

    // Batch query all SKUs to avoid N+1 problem
    const skus = (payload.items || []).map((it: Record<string, any>) => it.sku).filter(Boolean);
    const products = skus.length > 0 ? await prisma.product.findMany({
      where: { sku: { in: skus } },
      select: { id: true, sku: true }
    }) : [];
    const productsBySku = new Map(products.map(p => [p.sku, p]));

    const lines = [];
    for (const it of payload.items || []) {
      const product = it.sku ? productsBySku.get(it.sku) : null;
      lines.push({
        rawLabel: it.name,
        qty: Number(it.qty || 1),
        productId: product?.id ?? null,
        isMapped: !!product,
        unitPrice: it.unit_price_ex_vat ?? null,
        vatRate: it.vatRate ?? DEFAULT_VALUES.VAT_RATE,
      });
    }

    const booking = await prisma.booking.create({
      data: {
        status: BookingStatus.PENDING,
        source: BOOKING_SOURCES.SENDGRID,
        externalRef,
        customerId: cust.id,
        title: payload.title || `Booking for ${name}`,
        pickupAt,
        returnAt,
        notesCustomer: payload.message || null,
        lines: { create: lines },
      }
    });

    return NextResponse.json({ ok: true, mode: 'parsed', bookingId: booking.id });
  } catch (error) {
    console.error('Error processing inbound booking:', error);
    return NextResponse.json({ ok: false, error: API_ERRORS.SERVER_ERROR }, { status: 500 });
  }
}
