import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import { formatDateHuman } from '@/lib/date-format';

export const runtime = 'nodejs';

export default async function Page() {
  const declined = await prisma.booking.findMany({
    where: { status: BookingStatus.CANCELLED },
    include: { customer: true },
    orderBy: [{ updatedAt: 'desc' }, { pickupAt: 'asc' }],
    take: 300,
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-gray-900">Discarded bookings</h1>
        <Link href="/bookings" className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">← Calendar</Link>
      </div>
      <div className="bg-white border border-gray-200 rounded-md divide-y divide-gray-100">
        {declined.length === 0 && <div className="px-4 py-6 text-sm text-gray-500">No discarded bookings.</div>}
        {declined.map(b => (
          <div key={b.id} className="px-4 py-3 flex items-center justify-between hover:bg-gray-50">
            <div className="min-w-0">
              <div className="text-sm font-medium text-gray-900 truncate">{b.title || 'Booking'}</div>
              <div className="text-xs text-gray-500 mt-0.5 truncate">{b.customer?.name || '—'} · {fmt(b.pickupAt)} → {fmt(b.returnAt)}</div>
            </div>
            <Link href={`/bookings/${b.id}/fulfill`} className="text-sm text-blue-600 hover:text-blue-800 shrink-0 ml-4">View Details →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
function fmt(s?: Date|null){ return s ? formatDateHuman(s) : '—'; }
