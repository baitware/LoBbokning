import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkBookingAvailability } from '@/lib/availability';

export async function GET() {
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    include: { customer: true }
  });

  const withAvail = [];
  for (const b of bookings) {
    const a = await checkBookingAvailability(b.id);
    withAvail.push({ ...b, _availability: a });
  }

  return NextResponse.json({ bookings: withAvail });
}
