// app/bookings/page.tsx
import Link from 'next/link';
import CalendarClient from './CalendarClient';

export const runtime = 'nodejs';

export default async function Page() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-gray-900">Calendar</h1>
        <div className="flex gap-2">
          <Link href="/bookings/incoming" className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">Incoming</Link>
          <Link href="/bookings/discarded" className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">Discarded</Link>
          <Link href="/bookings/new" className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">+ New booking</Link>
        </div>
      </div>
      <CalendarClient />
    </div>
  );
}