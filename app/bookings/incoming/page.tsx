import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatDateHuman } from '@/lib/date-format';
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function Page() {
  const pending = await prisma.booking.findMany({
    where: { status: BookingStatus.PENDING },
    include: { customer: true },
    orderBy: { pickupAt: 'asc' },
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Incoming requests</h1>
        <div className="ml-auto flex gap-3 text-sm">
          <Link
            href="/bookings"
            className="inline-flex items-center rounded-full border px-4 py-2 font-medium text-gray-700 shadow-sm hover:border-gray-400 hover:text-gray-900"
          >
            Back to calendar
          </Link>
          <Link
            href="/bookings/new"
            className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-blue-700"
          >
            New booking
          </Link>
        </div>
      </div>

      <section className="rounded-xl border bg-white shadow-sm">
        {pending.length === 0 && (
          <div className="px-5 py-6 text-sm text-gray-500">No pending requests right now.</div>
        )}
        {pending.map((b) => (
          <div key={b.id} className="flex items-start justify-between gap-4 border-t px-5 py-4">
            <div className="min-w-0 space-y-1">
              <p className="text-sm uppercase tracking-wide text-gray-500">Awaiting review</p>
              <h2 className="text-lg font-semibold text-gray-900 truncate">{b.title || 'Booking'}</h2>
              <p className="text-sm text-gray-600 truncate">
                {b.customer?.name || '—'} · {fmt(b.pickupAt)} → {fmt(b.returnAt)}
              </p>
            </div>
            <Link
              href={`/bookings/${b.id}`}
              className="inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium text-blue-700 hover:border-blue-400"
            >
              Review
            </Link>
          </div>
        ))}
      </section>
    </div>
  );
}

function fmt(s?: Date | null) {
  return s ? formatDateHuman(s) : '—';
}
