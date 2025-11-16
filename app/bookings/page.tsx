// app/bookings/page.tsx
import Link from 'next/link';
import CalendarClient from './CalendarClient';

export const runtime = 'nodejs';

export default async function Page() {
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Bookings</h1>
          <div className="ml-auto flex gap-3 text-sm">
            <Link
              href="/bookings/incoming"
              className="inline-flex items-center rounded-full border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 shadow-sm hover:border-gray-400 hover:text-gray-900"
            >
              Incoming
            </Link>
            <Link
              href="/bookings/discarded"
              className="inline-flex items-center rounded-full border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 shadow-sm hover:border-gray-400 hover:text-gray-900"
            >
              Discarded
            </Link>
            <Link
              href="/bookings/new"
              className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-blue-700"
            >
              New booking
            </Link>
          </div>
        </div>
      </section>

      <CalendarClient />
    </div>
  );
}
