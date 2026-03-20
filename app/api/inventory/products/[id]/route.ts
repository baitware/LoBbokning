export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { UpdateProductSchema, parseBody } from '@/lib/schemas';
import { Prisma } from '@prisma/client';

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true, mode: 'hard-delete' });
  } catch {
    await prisma.product.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ ok: true, mode: 'soft-delete' });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ ok: false, error: 'invalid-json' }, { status: 400 });
  }

  const parsed = parseBody(UpdateProductSchema, body);
  if (!parsed.ok) return parsed.response as NextResponse;
  const { name, sku, type, categoryId, priceExVat, studentPrice, qtyOnHand, storageUnit, isPurchase } = parsed.data;

  try {
    const updated = await prisma.product.update({
      where: { id },
      data: {
        name:         name ?? undefined,
        sku:          sku ?? undefined,
        type:         type ?? undefined,
        isPurchase:   isPurchase ?? undefined,
        categoryId:   categoryId === '' ? null : categoryId ?? undefined,
        defaultPrice: priceExVat === undefined ? undefined : (priceExVat ?? null),
        studentPrice: studentPrice === undefined ? undefined : (studentPrice ?? null),
        qtyOnHand:    qtyOnHand === undefined ? undefined : qtyOnHand,
        storageUnit:  storageUnit === undefined ? undefined : (storageUnit || null),
      },
    });
    return NextResponse.json({ ok: true, product: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return NextResponse.json({ ok: false, error: 'sku-already-exists' }, { status: 409 });
    }
    throw e;
  }
}
