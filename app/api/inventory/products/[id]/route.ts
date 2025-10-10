export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function DELETE(_: NextRequest, { params }: { params: { id: string }}) {
  const id = params.id;
  try {
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok:true, mode:'hard-delete' });
  } catch (e:any) {
    await prisma.product.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ ok:true, mode:'soft-delete' });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string }}) {
  const id = params.id;
  const body = await req.json().catch(()=> ({}));
  const { name, sku, type, categoryId, priceExVat, studentPrice, qtyOnHand, storageUnit } = body;

  const updated = await prisma.product.update({
    where: { id },
    data: {
      name: name ?? undefined,
      sku: sku ?? undefined,
      type: type ?? undefined,
      categoryId: categoryId === '' ? null : categoryId ?? undefined,
      defaultPrice: priceExVat === undefined ? undefined : (priceExVat ?? null),
      studentPrice: studentPrice === undefined ? undefined : (studentPrice ?? null),
      qtyOnHand: qtyOnHand === undefined ? undefined : Number(qtyOnHand || 0),
      storageUnit: storageUnit === undefined ? undefined : (storageUnit || null),
    }
  });
  return NextResponse.json({ ok:true, product: updated });
}

