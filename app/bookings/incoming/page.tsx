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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Incoming bookings</h1>
        <Link href="/bookings" className="px-3 py-2 border rounded bg-white">← Calendar</Link>
      </div>
      <div className="bg-white rounded-xl shadow divide-y">
        {pending.length===0 && <div className="p-6 text-gray-500">No pending bookings.</div>}
        {pending.map(b=>(
          <div key={b.id} className="p-4 flex items-center justify-between">
            <div>
              <div className="font-medium">{b.title || 'Booking'}</div>
              <div className="text-sm text-gray-600">{b.customer?.name || '—'} • {fmt(b.pickupAt)} → {fmt(b.returnAt)}</div>
            </div>
            <Link href={`/bookings/${b.id}`} className="text-blue-600 text-sm underline">Review →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
function fmt(s?: Date|null){ return s ? formatDateHuman(s) : '—'; }
