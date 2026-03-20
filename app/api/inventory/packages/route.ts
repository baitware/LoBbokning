export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CreatePackageSchema, parseBody } from '@/lib/schemas';
import { Prisma } from '@prisma/client';

export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ ok: false, error: 'invalid-json' }, { status: 400 });
  }

  const parsed = parseBody(CreatePackageSchema, body);
  if (!parsed.ok) return parsed.response as NextResponse;
  const { name, sku, priceExVat, items } = parsed.data;

  // Verify all product IDs exist
  const productIds = items.map((it) => it.productId);
  const foundProducts = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true },
  });
  if (foundProducts.length !== productIds.length) {
    const missing = productIds.filter((id) => !foundProducts.some((p) => p.id === id));
    return NextResponse.json({ ok: false, error: 'unknown-product-ids', missing }, { status: 422 });
  }

  try {
    const pkg = await prisma.package.create({
      data: {
        name,
        sku: sku || null,
        defaultPrice: priceExVat ?? null,
        active: true,
        items: { create: items.map((it) => ({ productId: it.productId, qty: it.qty })) },
      },
      include: { items: { include: { product: true } } },
    });
    return NextResponse.json({ ok: true, pkg });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return NextResponse.json({ ok: false, error: 'sku-already-exists' }, { status: 409 });
    }
    throw e;
  }
}
