export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      customer: true,
      lines: {
        include: {
          product: true,
          package: {
            include: {
              items: {
                include: {
                  product: true
                }
              }
            }
          }
        }
      },
      accessories: true
    }
  });

  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: [{ name: 'asc' }],
  });
  
  const packages = await prisma.package.findMany({
    where: { active: true },
    include: {
      items: {
        include: {
          product: true
        }
      }
    },
    orderBy: [{ name: 'asc' }],
  });

  return NextResponse.json({ booking, products, packages });
}
