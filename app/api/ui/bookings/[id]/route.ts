export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      lines: { include: { product: { select: { id:true, name:true, sku:true, type:true, defaultPrice:true } } } },
    },
  });
  const products = await prisma.product.findMany({
    where: { active: true },
    select: { id: true, name: true, sku: true, type: true, defaultPrice: true },
  });
  return NextResponse.json({ booking, products });
}
