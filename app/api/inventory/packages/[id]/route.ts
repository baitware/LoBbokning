export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function DELETE(_: NextRequest, { params }: { params: { id: string }}) {
  const id = params.id;
  try {
    await prisma.package.delete({ where: { id } });
    return NextResponse.json({ ok:true, mode:'hard-delete' });
  } catch (e:any) {
    await prisma.package.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ ok:true, mode:'soft-delete' });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string }}) {
  const id = params.id;
  const body = await req.json().catch(()=> ({}));
  const { name, sku, priceExVat, items } = body;

  // We’ll replace all items with the new list
  const updated = await prisma.$transaction(async (tx) => {
    await tx.package.update({
      where: { id },
      data: {
        name: name ?? undefined,
        sku: sku === '' ? null : sku ?? undefined,
        defaultPrice: priceExVat === undefined ? undefined : (priceExVat ?? null),
      }
    });
    if (Array.isArray(items)) {
      await tx.packageItem.deleteMany({ where: { packageId: id } });
      await tx.packageItem.createMany({
        data: items.map((it:any) => ({ packageId: id, productId: it.productId, qty: Number(it.qty || 1) }))
      });
    }
    return tx.package.findUnique({ where: { id }, include: { items: { include: { product: true } } } });
  });

  return NextResponse.json({ ok:true, pkg: updated });
}
