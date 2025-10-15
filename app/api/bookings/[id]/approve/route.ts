export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkBookingAvailability, rebuildAllocationsForBooking } from '@/lib/availability';
import { BookingStatus } from '@prisma/client';

export async function POST(_: NextRequest, { params }: { params: { id: string }}) {
  try {
    const id = params.id;
    
    // Check if there's sufficient stock before approving
    const { issues } = await checkBookingAvailability(id);
    if (issues.length > 0) {
      return NextResponse.json({ 
        ok: false, 
        error: 'insufficient-stock',
        detail: 'Some items are not available in sufficient quantity',
        issues 
      }, { status: 400 });
    }
    
    // Update status to APPROVED
    const b = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.APPROVED },
      select: { id: true, status: true, customerId: true }
    });
    
    // Create allocations to reserve stock
    await rebuildAllocationsForBooking(id);
    
    // Update customer stats when booking is approved
    if (b.customerId) {
      const { updateCustomerStats } = await import('@/lib/customer-utils');
      await updateCustomerStats(b.customerId);
    }
    
    return NextResponse.json({ ok: true, booking: b });
  } catch (error) {
    console.error('Error approving booking:', error);
    return NextResponse.json({ error: 'server-error' }, { status: 500 });
  }
}
