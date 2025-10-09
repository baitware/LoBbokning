export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function J(status: number, payload: any) { return NextResponse.json(payload, { status }); }

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  return J(200, { ok: true, bookingId: params.id });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id?.trim();
    if (!bookingId) return J(400, { ok: false, error: 'missing-bookingId' });

    const body = await req.json().catch(() => ({}));
    const productId = (body.productId ?? '').toString().trim();
    const packageId = (body.packageId ?? '').toString().trim();
    const freeText  = (body.rawLabel  ?? '').toString().trim();
    const qty = Number(body.qty ?? 1);

    if (!productId && !packageId && !freeText) return J(400, { ok:false, error:'missing-product-or-package-or-label' });
    if (!Number.isFinite(qty) || qty < 1) return J(400, { ok:false, error:'bad-qty' });

    // validate booking
    const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { id:true } });
    if (!booking) return J(404, { ok:false, error:'booking-not-found' });

    let data: any = { qty, isMapped: true, rawLabel: '' };

    if (productId) {
      const prod = await prisma.product.findUnique({ where: { id: productId }, select: { id:true, name:true, sku:true } });
      if (!prod) return J(400, { ok:false, error:'product-not-found' });
      data.product = { connect: { id: prod.id } };
      data.rawLabel = prod.name || prod.sku || 'Item';
    } else if (packageId) {
      const pkg = await prisma.package.findUnique({ where: { id: packageId }, select: { id:true, name:true } });
      if (!pkg) return J(400, { ok:false, error:'package-not-found' });
      data.package = { connect: { id: pkg.id } };
      data.rawLabel = pkg.name || 'Package';
    } else {
      data.isMapped = false;
      data.rawLabel = freeText;
    }

    const line = await prisma.bookingLine.create({
      data: {
        booking: { connect: { id: bookingId } },
        ...data,
      },
      include: { product: true, package: true },
    });

    return J(200, { ok:true, line });
  } catch (e:any) {
    console.error('POST /bookings/[id]/lines error:', e);
    return J(500, { ok:false, error:'server-error', detail: e?.message ?? String(e) });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const lineId = (body.lineId ?? '').toString().trim();
    const qty = Number(body.qty ?? NaN);
    if (!lineId) return J(400, { ok:false, error:'missing-lineId' });
    if (!Number.isFinite(qty) || qty < 1) return J(400, { ok:false, error:'bad-qty' });

    const line = await prisma.bookingLine.update({
      where: { id: lineId },
      data: { qty },
      include: { product: true, package: true },
    });
    return J(200, { ok:true, line });
  } catch (e:any) {
    console.error('PATCH /bookings/[id]/lines error:', e);
    return J(500, { ok:false, error:'server-error', detail: e?.message ?? String(e) });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const lineId = (searchParams.get('lineId') ?? '').toString().trim();
    if (!lineId) return J(400, { ok:false, error:'missing-lineId' });
    await prisma.bookingLine.delete({ where: { id: lineId } });
    return J(200, { ok:true });
  } catch (e:any) {
    console.error('DELETE /bookings/[id]/lines error:', e);
    return J(500, { ok:false, error:'server-error', detail: e?.message ?? String(e) });
  }
}
