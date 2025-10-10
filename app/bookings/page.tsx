// app/bookings/page.tsx
import Link from 'next/link';
import CalendarClient from './CalendarClient';

export const runtime = 'nodejs';

export default async function Page() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Calendar</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/bookings/incoming" className="px-3 py-2 border rounded bg-white">Incoming</Link>
          <Link href="/bookings/discarded" className="px-3 py-2 border rounded bg-white">Discarded</Link>
          <Link href="/bookings/new" className="px-3 py-2 bg-blue-600 text-white rounded">+ New booking</Link>
        </div>
      </div>

      {/* Calendar Component */}
      <CalendarClient />
    </div>
  );
}