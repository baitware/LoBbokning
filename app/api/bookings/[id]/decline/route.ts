export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import { createServerErrorResponse } from '@/lib/api-utils';

export async function POST(_: NextRequest, { params }: { params: { id: string }}) {
  try {
    const id = params.id;
    
    // Remove any existing allocations (in case booking was previously approved)
    await prisma.allocation.deleteMany({ where: { bookingId: id } });
    
    // Update status to CANCELLED
    const b = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED }
    });
    
    return NextResponse.json({ ok: true, booking: b });
  } catch (error) {
    console.error('Error declining booking:', error);
    return createServerErrorResponse();
  }
}
