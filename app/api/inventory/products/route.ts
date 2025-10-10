export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, sku, type, categoryId, normPrice, studentPrice, qtyOnHand, storageUnit } = body || {};
  
  // Basic validation
  if (!name || !sku || !type) {
    return NextResponse.json({ ok: false, error: 'missing-required-fields' }, { status: 400 });
  }
  
  const p = await prisma.product.create({
    data: {
      name, 
      sku, 
      type,
      categoryId: categoryId || null,
      defaultPrice: normPrice ?? null,
      studentPrice: studentPrice ?? null,
      active: true,
      qtyOnHand: type === 'COUNTED' ? Number(qtyOnHand || 0) : 0,
      storageUnit: storageUnit || null,
    }
  });
  return NextResponse.json({ ok:true, product: p });
}
