import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(_: NextRequest, { params }: { params: { id: string }}) {
  const id = params.id;
  const b = await prisma.booking.update({
    where: { id },
    data: { status: 'DECLINED' }
  });
  return NextResponse.json({ ok: true, booking: b });
}
