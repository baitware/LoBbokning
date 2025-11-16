import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import { formatDateHuman } from '@/lib/date-format';

export const runtime = 'nodejs';

export default async function DiscardedPage() {
  const declined = await prisma.booking.findMany({
    where: { status: BookingStatus.CANCELLED },
    include: { customer: true },
    orderBy: [{ updatedAt: 'desc' }, { pickupAt: 'asc' }],
    take: 300,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Discarded bookings</h1>
        <div className="ml-auto flex gap-3 text-sm">
          <Link
            href="/bookings/incoming"
            className="inline-flex items-center rounded-full border px-4 py-2 font-medium text-gray-700 shadow-sm hover:border-gray-400 hover:text-gray-900"
          >
            Incoming
          </Link>
          <Link
            href="/bookings"
            className="inline-flex items-center rounded-full border px-4 py-2 font-medium text-gray-700 shadow-sm hover:border-gray-400 hover:text-gray-900"
          >
            Back to calendar
          </Link>
        </div>
      </div>

      <section className="rounded-xl border bg-white shadow-sm">
        {declined.length === 0 && (
          <div className="px-5 py-6 text-sm text-gray-500">No discarded bookings.</div>
        )}

        {declined.map((booking) => (
          <div key={booking.id} className="flex items-start justify-between gap-4 border-t px-5 py-4">
            <div className="min-w-0 space-y-1">
              <p className="text-xs uppercase tracking-wide text-gray-500">Removed</p>
              <h2 className="text-lg font-semibold text-gray-900 truncate">{booking.title || 'Booking'}</h2>
              <p className="text-sm text-gray-600 truncate">
                {booking.customer?.name || '—'} · {fmt(booking.pickupAt)} → {fmt(booking.returnAt)}
              </p>
            </div>
            <Link
              href={`/bookings/${booking.id}/prep`}
              className="inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
            >
              View details
            </Link>
          </div>
        ))}
      </section>
    </div>
  );
}

function fmt(value?: Date | null) {
  return value ? formatDateHuman(value) : '—';
}
