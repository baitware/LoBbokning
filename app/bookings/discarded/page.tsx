import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function Page() {
  const declined = await prisma.booking.findMany({
    where: { status: BookingStatus.CANCELLED },
    include: { customer: true },
    orderBy: [{ updatedAt: 'desc' }, { pickupAt: 'asc' }],
    take: 300,
  });
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Discarded bookings</h1>
        <Link href="/bookings" className="px-3 py-2 border rounded bg-white">← Calendar</Link>
      </div>
      <div className="bg-white rounded-xl shadow divide-y">
        {declined.length===0 && <div className="p-6 text-gray-500">No discarded bookings.</div>}
        {declined.map(b=>(
          <div key={b.id} className="p-4 flex items-center justify-between">
            <div className="min-w-0">
              <div className="font-medium truncate">{b.title || 'Booking'}</div>
              <div className="text-sm text-gray-600 truncate">{b.customer?.name || '—'} • {fmt(b.pickupAt)} → {fmt(b.returnAt)}</div>
            </div>
            <Link href={`/bookings/${b.id}/fulfill`} className="text-blue-600 text-sm underline">View Details →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
function fmt(s?: Date|null){ return s ? new Date(s).toLocaleDateString() : '—'; }
