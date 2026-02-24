export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkBookingAvailability, rebuildAllocationsForBooking } from '@/lib/availability';
import { BookingStatus } from '@prisma/client';

export async function POST(_: NextRequest, { params }: { params: { id: string }}) {
  try {
    const id = params.id;

    // Check availability before entering transaction
    const { issues } = await checkBookingAvailability(id);
    if (issues.length > 0) {
      return NextResponse.json({
        ok: false,
        error: 'insufficient-stock',
        detail: 'Some items are not available in sufficient quantity',
        issues
      }, { status: 400 });
    }

    // Use transaction to prevent race conditions:
    // Re-check status inside transaction, then update atomically
    const b = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id },
        select: { id: true, status: true, customerId: true }
      });

      if (!booking) throw new Error('not-found');
      if (booking.status !== BookingStatus.PENDING) throw new Error('not-pending');

      return tx.booking.update({
        where: { id },
        data: { status: BookingStatus.APPROVED },
        select: { id: true, status: true, customerId: true }
      });
    });

    // Rebuild allocations (uses its own transaction internally)
    await rebuildAllocationsForBooking(id);

    // Update customer stats (non-critical — don't fail the approval)
    if (b.customerId) {
      try {
        const { updateCustomerStats } = await import('@/lib/customer-utils');
        await updateCustomerStats(b.customerId);
      } catch (e) {
        console.error('Failed to update customer stats after approval:', e);
      }
    }

    return NextResponse.json({ ok: true, booking: b });
  } catch (error: any) {
    if (error?.message === 'not-found') {
      return NextResponse.json({ error: 'not-found', detail: 'Booking not found' }, { status: 404 });
    }
    if (error?.message === 'not-pending') {
      return NextResponse.json({ error: 'invalid-status', detail: 'Booking is not in PENDING status' }, { status: 409 });
    }
    console.error('Error approving booking:', error);
    return NextResponse.json({ error: 'server-error' }, { status: 500 });
  }
}
