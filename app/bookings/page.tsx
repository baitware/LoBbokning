// app/bookings/page.tsx
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';

export const runtime = 'nodejs';

type View = 'day' | '3d' | '7d' | 'month';

function startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d: Date, n: number) { const c = new Date(d); c.setDate(c.getDate() + n); return c; }
function fmtISODate(d: Date) { return d.toISOString().slice(0, 10); }
function sameDay(a: Date, b: Date) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }
function monthTitle(d: Date) { return d.toLocaleString(undefined, { month: 'long', year: 'numeric' }); }
function rangeTitle(a: Date, b: Date) {
  // b is exclusive
  const end = addDays(b, -1);
  const optsDay: Intl.DateTimeFormatOptions = { day: 'numeric' };
  const optsMonth: Intl.DateTimeFormatOptions = { month: 'short' };
  const optsYear: Intl.DateTimeFormatOptions = { year: 'numeric' };
  const sameMonth = a.getMonth() === end.getMonth() && a.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${a.toLocaleDateString(undefined, { ...optsMonth, ...optsDay })}–${end.toLocaleDateString(undefined, { ...optsDay, ...optsYear })}`;
  }
  return `${a.toLocaleDateString(undefined, { ...optsMonth, ...optsDay, ...optsYear })} – ${end.toLocaleDateString(undefined, { ...optsMonth, ...optsDay, ...optsYear })}`;
}

export default async function Page({ searchParams }: { searchParams?: { start?: string; view?: View } }) {
  const view: View = (searchParams?.view as View) || 'month';
  const today = startOfDay(new Date());
  const startParam = searchParams?.start ? new Date(searchParams.start) : undefined;

  // Base "cursor" date = either provided start (at 00:00) or today (or 1st of month for month view)
  const cursor = startParam ? startOfDay(startParam) : (view === 'month' ? startOfDay(new Date(today.getFullYear(), today.getMonth(), 1)) : today);

  // Compute range
  const rangeStart = (() => {
    if (view === 'month') return new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    return cursor;
  })();
  const rangeEnd = (() => {
    if (view === 'day')   return addDays(rangeStart, 1);
    if (view === '3d')    return addDays(rangeStart, 3);
    if (view === '7d')    return addDays(rangeStart, 7);
    // month
    return new Date(rangeStart.getFullYear(), rangeStart.getMonth() + 1, 1);
  })();

  // Fetch bookings (including lines/products/packages) — adjust filter as needed
  const bookings = await prisma.booking.findMany({
    where:{ status:'APPROVED' }, // or your filter
    include:{
      customer:true,
      lines:{
        include:{
          product:{ select:{ defaultPrice:true, studentPrice:true, dealX:true, dealPrice:true } },
          package:{ select:{ defaultPrice:true, studentPrice:true, dealX:true, dealPrice:true } }
        }
      }
    }
  });

  function totalFor(b:any){
    const days = daysExclSundays(b.pickupAt, b.returnAt);
    const isStudent = !!b.customer?.isStudent;
    const base = b.lines.reduce((sum:any,l:any)=> sum + computeLinePrice({
      qty:l.qty, isStudent,
      product: l.product ? {
        defaultPrice:l.product.defaultPrice, studentPrice:l.product.studentPrice,
        dealX:l.product.dealX, dealPrice:l.product.dealPrice
      } : undefined,
      pkg: l.package ? {
        defaultPrice:l.package.defaultPrice, studentPrice:l.package.studentPrice,
        dealX:l.package.dealX, dealPrice:l.package.dealPrice
      } : undefined
    }), 0);
    return base * days;
  }

  // Build days buckets + pickup/return counts for clarity
  const days: { date: Date; items: typeof bookings; pickups: number; returns: number }[] = [];
  for (let d = new Date(rangeStart); d < rangeEnd; d = addDays(d, 1)) {
    const di = startOfDay(d);
    const items = bookings.filter((b) => {
      const p = startOfDay(new Date(b.pickupAt!));
      const r = startOfDay(new Date(b.returnAt!));
      return di >= p && di < r;
    });
    const pickups = bookings.filter((b) => sameDay(startOfDay(new Date(b.pickupAt!)), di)).length;
    const returns = bookings.filter((b) => sameDay(startOfDay(new Date(b.returnAt!)), di)).length;
    days.push({ date: new Date(di), items, pickups, returns });
  }

  function navHref(start: Date, v: View) { return `/bookings?start=${fmtISODate(start)}&view=${v}`; }

  // Navigation increments per view (fixes "Next" bug)
  const backStart = ((): Date => {
    if (view === 'day') return addDays(rangeStart, -1);
    if (view === '3d') return addDays(rangeStart, -3);
    if (view === '7d') return addDays(rangeStart, -7);
    // month
    return new Date(rangeStart.getFullYear(), rangeStart.getMonth() - 1, 1);
  })();
  const nextStart = ((): Date => {
    if (view === 'day') return addDays(rangeStart, 1);
    if (view === '3d') return addDays(rangeStart, 3);
    if (view === '7d') return addDays(rangeStart, 7);
    // month
    return new Date(rangeStart.getFullYear(), rangeStart.getMonth() + 1, 1);
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Calendar</h1>
          {/* View title */}
          <span className="text-sm text-gray-600">
            {view === 'month' ? monthTitle(rangeStart) : rangeTitle(rangeStart, rangeEnd)}
          </span>
        </div>
        <div className="flex gap-2">
          <Link href="/bookings/incoming" className="px-3 py-2 border rounded bg-white">Incoming</Link>
          <Link href="/bookings/discarded" className="px-3 py-2 border rounded bg-white">Discarded</Link>
          <Link href="/bookings/new" className="px-3 py-2 bg-blue-600 text-white rounded">+ New booking</Link>
        </div>
      </div>

      {/* View switcher + nav */}
      <div className="flex flex-wrap items-center gap-2">
        {(['day','3d','7d','month'] as View[]).map(v => (
          <Link key={v} className={`px-3 py-1.5 rounded border text-sm ${view===v?'bg-gray-900 text-white':'bg-white'}`} href={navHref(rangeStart, v)}>
            {v==='day'?'1 day': v==='3d'?'3 days': v==='7d'?'7 days':'Month'}
          </Link>
        ))}
        <div className="ml-auto flex gap-2">
          <Link className="px-3 py-1.5 border rounded bg-white" href={navHref(backStart, view)}>← Prev</Link>
          <Link className="px-3 py-1.5 border rounded bg-white" href={navHref(nextStart, view)}>Next →</Link>
          <Link className="px-3 py-1.5 border rounded bg-white" href={navHref(startOfDay(new Date()), view)}>Today</Link>
        </div>
      </div>

      {/* Calendar grid/list */}
      {view === 'month' ? (
        <MonthGrid days={days} start={rangeStart} />
      ) : (
        <DayList days={days} />
      )}
    </div>
  );
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    APPROVED: 'bg-blue-100 text-blue-800 border-blue-200',
    OUT: 'bg-amber-100 text-amber-800 border-amber-200',
    RETURNED: 'bg-green-100 text-green-800 border-green-200',
  };
  return map[status] || 'bg-gray-100 text-gray-800 border-gray-200';
}

function MonthGrid({ days, start }: { days: { date: Date; items: any[]; pickups: number; returns: number }[]; start: Date }) {
  // pad grid to Monday
  const first = new Date(start.getFullYear(), start.getMonth(), 1);
  const pad = (first.getDay() + 6) % 7;
  const padded: { date?: Date; items?: any[]; pickups?: number; returns?: number }[] = Array.from({ length: pad }).map(() => ({}));
  const cells = [...padded, ...days];

  return (
    <div className="grid grid-cols-7 gap-3">
      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d) => (
        <div key={d} className="text-sm text-gray-500">{d}</div>
      ))}
      {cells.map((c, i) => (
        <div key={i} className="min-h-28 bg-white rounded-xl shadow p-2 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-gray-500">{c.date ? c.date.getDate() : ''}</div>
            {c.items && (
              <div className="flex items-center gap-1">
                {/* show bookings count */}
                <span className="text-[11px] px-1.5 py-0.5 border rounded bg-gray-50">{c.items.length}</span>
                {/* show pickup/return clarity */}
                {(c.pickups ?? 0) > 0 && <span className="text-[10px] px-1 py-0.5 border rounded bg-blue-50 text-blue-700">P:{c.pickups}</span>}
                {(c.returns ?? 0) > 0 && <span className="text-[10px] px-1 py-0.5 border rounded bg-emerald-50 text-emerald-700">R:{c.returns}</span>}
              </div>
            )}
          </div>
          <div className="mt-2 space-y-1 overflow-auto">
            {c.items?.slice(0, 4).map((b) => (
              <Link
                key={b.id}
                href={`/bookings/${b.id}/fulfill`}
                className={`block text-xs border rounded px-1 py-0.5 truncate ${statusBadge(b.status)}`}
                title={`${b.title || b.customer?.name || 'Booking'}`}
              >
                {b.title || b.customer?.name || 'Booking'}
              </Link>
            ))}
            {c.items && c.items.length > 4 && (
              <div className="text-[11px] text-gray-500">+{c.items.length - 4} more…</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function DayList({ days }: { days: { date: Date; items: any[]; pickups: number; returns: number }[] }) {
  return (
    <div className="space-y-4">
      {days.map((d) => (
        <section key={d.date.toISOString()} className="bg-white rounded-xl shadow">
          <div className="px-4 py-2 border-b flex items-center justify-between">
            <div className="font-medium">{d.date.toDateString()}</div>
            <div className="text-sm text-gray-500 flex items-center gap-3">
              <span>{d.items.length} booking(s)</span>
              <span className="text-blue-700">P:{d.pickups}</span>
              <span className="text-emerald-700">R:{d.returns}</span>
            </div>
          </div>
          {d.items.length === 0 ? (
            <div className="p-4 text-gray-500 text-sm">No bookings.</div>
          ) : (
            <div className="divide-y">
              {d.items.map((b) => (
                <div key={b.id} className="p-3 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{b.title || 'Booking'}</div>
                    <div className="text-xs text-gray-600 truncate">{b.customer?.name || '—'}</div>
                  </div>
                  <Link href={`/bookings/${b.id}/fulfill`} className={`text-xs border rounded px-2 py-1 ${statusBadge(b.status)}`}>
                    {b.status.toLowerCase()} →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
