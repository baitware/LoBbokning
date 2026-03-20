import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDateHuman } from "@/lib/date-format";
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function Page() {
  const pending = await prisma.booking.findMany({
    where: { status: BookingStatus.PENDING },
    include: { customer: true },
    orderBy: { pickupAt: 'asc' },
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-gray-900">Incoming bookings</h1>
        <Link href="/bookings" className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">← Calendar</Link>
      </div>
      <div className="bg-white border border-gray-200 rounded-md divide-y divide-gray-100">
        {pending.length === 0 && (
          <div className="px-4 py-6 text-sm text-gray-500">No pending bookings.</div>
        )}
        {pending.map(b => (
          <div key={b.id} className="px-4 py-3 flex items-center justify-between hover:bg-gray-50">
            <div>
              <div className="text-sm font-medium text-gray-900">{b.title || 'Booking'}</div>
              <div className="text-xs text-gray-500 mt-0.5">{b.customer?.name || '—'} · {fmt(b.pickupAt)} → {fmt(b.returnAt)}</div>
            </div>
            <Link href={`/bookings/${b.id}`} className="text-sm text-blue-600 hover:text-blue-800">Review →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
function fmt(s?: Date|null){ return s ? formatDateHuman(s) : '—'; }
