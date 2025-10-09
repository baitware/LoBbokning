export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_: NextRequest, { params }:{ params:{ id:string }}) {
  // Booking with lines (products, packages, storage)
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      lines: {
        include: {
          product: { select: { id:true, name:true, sku:true, defaultPrice:true, storageUnit:true } },
          package: {
            include: {
              items: {
                include: { product: { select: { id:true, name:true, sku:true, defaultPrice:true, storageUnit:true } } }
              }
            }
          }
        }
      }
    }
  });

  // NOTE: no "active: true" filter so nothing disappears by mistake
  const products = await prisma.product.findMany({
    select: { id:true, name:true, sku:true, defaultPrice:true, storageUnit:true },
    orderBy: [{ name: 'asc' }]
  });
  const packages = await prisma.package.findMany({
    include: {
      items: { include: { product: { select: { id:true, name:true, sku:true, defaultPrice:true, storageUnit:true } } } }
    },
    orderBy: [{ name: 'asc' }]
  });

  return NextResponse.json({ booking, products, packages });
}
