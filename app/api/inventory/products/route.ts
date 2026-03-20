export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CreateProductSchema, parseBody } from '@/lib/schemas';
import { Prisma } from '@prisma/client';

export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ ok: false, error: 'invalid-json' }, { status: 400 });
  }

  const parsed = parseBody(CreateProductSchema, body);
  if (!parsed.ok) return parsed.response as NextResponse;
  const { name, sku, type, categoryId, normPrice, studentPrice, qtyOnHand, storageUnit, isPurchase } = parsed.data;

  try {
    const p = await prisma.product.create({
      data: {
        name,
        sku,
        type,
        isPurchase: isPurchase ?? false,
        categoryId: categoryId || null,
        defaultPrice: normPrice ?? null,
        studentPrice: studentPrice ?? null,
        active: true,
        qtyOnHand: type === 'COUNTED' ? (qtyOnHand ?? 0) : 0,
        storageUnit: storageUnit || null,
      },
    });
    return NextResponse.json({ ok: true, product: p });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return NextResponse.json({ ok: false, error: 'sku-already-exists' }, { status: 409 });
    }
    throw e;
  }
}
