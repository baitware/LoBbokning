export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import { createServerErrorResponse } from '@/lib/api-utils';

export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    
    // Get booking info before updating
    const existingBooking = await prisma.booking.findUnique({
      where: { id },
      select: { customerId: true, status: true }
    });
    
    // Remove any existing allocations (in case booking was previously approved)
    await prisma.allocation.deleteMany({ where: { bookingId: id } });
    
    // Update status to CANCELLED
    const b = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      select: { id: true, status: true, customerId: true }
    });
    
    // Update customer stats if booking was previously approved/out/returned
    if (b.customerId && existingBooking?.status && 
        ['APPROVED', 'OUT', 'RETURNED'].includes(existingBooking.status)) {
      const { updateCustomerStats } = await import('@/lib/customer-utils');
      await updateCustomerStats(b.customerId);
    }
    
    return NextResponse.json({ ok: true, booking: b });
  } catch (error) {
    console.error('Error declining booking:', error);
    return createServerErrorResponse();
  }
}
