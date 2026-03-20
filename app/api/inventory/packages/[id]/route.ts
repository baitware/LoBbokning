export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { UpdatePackageSchema, parseBody } from '@/lib/schemas';
import { Prisma } from '@prisma/client';

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await prisma.package.delete({ where: { id } });
    return NextResponse.json({ ok: true, mode: 'hard-delete' });
  } catch {
    await prisma.package.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ ok: true, mode: 'soft-delete' });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ ok: false, error: 'invalid-json' }, { status: 400 });
  }

  const parsed = parseBody(UpdatePackageSchema, body);
  if (!parsed.ok) return parsed.response as NextResponse;
  const { name, sku, priceExVat, items } = parsed.data;

  // If items supplied, verify all product IDs exist
  if (items && items.length > 0) {
    const productIds = items.map((it) => it.productId);
    const foundProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true },
    });
    if (foundProducts.length !== productIds.length) {
      const missing = productIds.filter((pid) => !foundProducts.some((p) => p.id === pid));
      return NextResponse.json({ ok: false, error: 'unknown-product-ids', missing }, { status: 422 });
    }
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.package.update({
        where: { id },
        data: {
          name:         name ?? undefined,
          sku:          sku === '' ? null : sku ?? undefined,
          defaultPrice: priceExVat === undefined ? undefined : (priceExVat ?? null),
        },
      });
      if (Array.isArray(items)) {
        await tx.packageItem.deleteMany({ where: { packageId: id } });
        await tx.packageItem.createMany({
          data: items.map((it) => ({ packageId: id, productId: it.productId, qty: it.qty })),
        });
      }
      return tx.package.findUnique({ where: { id }, include: { items: { include: { product: true } } } });
    });

    return NextResponse.json({ ok: true, pkg: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return NextResponse.json({ ok: false, error: 'sku-already-exists' }, { status: 409 });
    }
    throw e;
  }
}
