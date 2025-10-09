export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, sku, priceExVat, items } = body || {};
  if (!name || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ ok:false, error:'missing-fields' }, { status: 400 });
  }
  const pkg = await prisma.package.create({
    data: {
      name, sku: sku || null, defaultPrice: priceExVat ?? null, active: true,
      items: { create: items.map((it: any) => ({ productId: it.productId, qty: Number(it.qty || 1) })) }
    },
    include: { items: { include: { product: true } } }
  });
  return NextResponse.json({ ok:true, pkg });
}
