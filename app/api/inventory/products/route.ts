export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, sku, type, categoryId, priceExVat, qtyOnHand, storageUnit } = body || {};
  // ...validation...
  const p = await prisma.product.create({
    data: {
      name, sku, type,
      categoryId: categoryId || null,
      defaultPrice: priceExVat ?? null,
      vatRate: 25,
      active: true,
      qtyOnHand: type === 'COUNTED' ? Number(qtyOnHand || 0) : 0,
      storageUnit: storageUnit || null, // NEW
    }
  });
  return NextResponse.json({ ok:true, product: p });
}
