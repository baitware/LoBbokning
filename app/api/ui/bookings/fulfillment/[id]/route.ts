export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_req:NextRequest, { params }:{ params:{ id:string }}) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      customer: true,
      lines: {
        include: {
          product: { select:{ id:true, name:true, sku:true, defaultPrice:true, studentPrice:true, dealX:true, dealPrice:true, studentDealPrice:true, storageUnit:true } },
          package: {
            include: {
              items: { include: { product: { select: { id:true, name:true, sku:true, defaultPrice:true, studentPrice:true, dealX:true, dealPrice:true, studentDealPrice:true, storageUnit:true } } } }
            }
          }
        }
      }
    }
  });

  const products = await prisma.product.findMany({
    select:{ id:true, name:true, sku:true, defaultPrice:true, studentPrice:true, dealX:true, dealPrice:true, studentDealPrice:true, storageUnit:true },
    orderBy:[{ name:'asc' }]
  });
  const packages = await prisma.package.findMany({
    include:{ items:{ include:{ product:{ select:{ id:true, name:true, sku:true, defaultPrice:true, studentPrice:true, dealX:true, dealPrice:true, studentDealPrice:true, storageUnit:true } } } } },
    orderBy:[{ name:'asc' }]
  });

  return NextResponse.json({ booking, products, packages });
}
