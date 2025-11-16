// Mobile picking interface for warehouse operations
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import MobilePickingClient from './MobilePickingClient';
import { notFound } from 'next/navigation';

export const runtime = 'nodejs';

export default async function MobilePickingPage({ params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      customer: {
        select: { 
          id: true, 
          name: true, 
          email: true, 
          phone: true, 
          isStudent: true,
          section: { select: { name: true } },
          committee: { select: { name: true } }
        }
      },
      lines: {
        include: {
          product: { 
            include: { 
              category: { select: { id: true, name: true, slug: true } }
            } 
          },
          package: { 
            include: { 
              items: { 
                include: { 
                  product: { 
                    include: { 
                      category: { select: { id: true, name: true, slug: true } }
                    } 
                  } 
                } 
              } 
            } 
          },
        },
      },
      accessories: true,
    },
  });

  if (!booking) {
    notFound();
  }

  if (!booking.customer) {
    notFound();
  }

  // Allow picking for approved bookings and those already out (for re-picking)
  if (booking.status !== BookingStatus.APPROVED && booking.status !== BookingStatus.OUT) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
        <div className="max-w-md mx-auto bg-white rounded-lg shadow-md p-6 text-center">
          <div className="text-lg font-semibold text-gray-900 mb-2">
            Booking Not Ready for Picking
          </div>
          <div className="text-sm text-gray-600 mb-4">
            This booking has status: <span className="font-medium capitalize">{booking.status.toLowerCase()}</span>
          </div>
          <div className="text-sm text-gray-500 mb-4">
            Only approved bookings can be picked. Current status: {booking.status}
          </div>
          <div className="space-y-2">
            <Link 
              href={`/bookings/${booking.id}/prep`}
              className="block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Go to Preparation
            </Link>
            <Link 
              href="/bookings"
              className="block px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
            >
              Back to Calendar
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const normalizedBooking = {
    ...booking,
    customer: booking.customer,
    pickupAt: booking.pickupAt ? booking.pickupAt.toISOString() : '',
    returnAt: booking.returnAt ? booking.returnAt.toISOString() : '',
  } satisfies Parameters<typeof MobilePickingClient>[0]['booking'];

  return (
    <div className="min-h-screen bg-gray-50">
      <MobilePickingClient booking={normalizedBooking} />
    </div>
  );
}
