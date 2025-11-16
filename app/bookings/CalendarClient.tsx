'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import { formatDateHuman } from '@/lib/date-format';

const fetcher = (u: string) => fetch(u).then(r => r.json());

type UIBooking = {
  id: string;
  title: string | null;
  status: string;
  pickupAt: string;
  returnAt: string;
  customer?: { name?: string | null } | null;
};

type View = 'day' | '3day' | 'week' | 'month';

// date helpers
function ymd(d: Date) { return d.toISOString().slice(0,10); }
function parseYMD(s: string) { 
  const [y,m,da] = s.split('-').map(Number); 
  // Use UTC to avoid timezone issues
  return new Date(Date.UTC(y, (m??1)-1, da??1)); 
}
function addDays(s: string, n: number) { 
  const d = parseYMD(s); 
  d.setUTCDate(d.getUTCDate()+n); 
  return ymd(d);
}
function startOfMonth(d: Date) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); }
function endOfMonth(d: Date) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0)); } // last day
function weekdayIndexMon0(d: Date) { const w = d.getUTCDay(); return (w+6)%7; } // Mon=0..Sun=6

function statusBadge(status: string) {
  const map: Record<string, string> = {
    APPROVED: 'bg-blue-100 text-blue-800 border-blue-200',
    OUT: 'bg-amber-100 text-amber-800 border-amber-200', 
    RETURNED: 'bg-green-100 text-green-800 border-green-200',
  };
  return map[status] || 'bg-gray-100 text-gray-800 border-gray-200';
}

export default function CalendarClient() {
  const router = useRouter();
  const today = ymd(new Date());

  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState<string>(today); // YYYY-MM-DD

  // compute range for the API based on view
  const { rangeStart, rangeEnd, label, daysList } = useMemo(() => {
    const a = parseYMD(anchor);
    if (view === 'day') {
      return {
        rangeStart: anchor,
        rangeEnd: addDays(anchor, 1), // day view needs next day as end for API range
        label: formatDateHuman(a),
        daysList: [anchor],
      };
    }
    if (view === '3day') {
      // Center 3 days around the anchor: [anchor-1, anchor, anchor+1]
      const list = [-1, 0, 1].map(i => addDays(anchor, i));
      const first = list[0];
      const last = list[list.length-1];
      return {
        rangeStart: first,
        rangeEnd: addDays(last, 1),
        label: `${formatDateHuman(first)} – ${formatDateHuman(last)}`,
        daysList: list,
      };
    }
    if (view === 'week') {
      // Find Monday of the week containing anchor
      const dayOfWeek = (a.getUTCDay() + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
      const monday = addDays(anchor, -dayOfWeek);
      const list = [0,1,2,3,4,5,6].map(i => addDays(monday, i));
      const sunday = list[list.length-1];
      return {
        rangeStart: monday,
        rangeEnd: addDays(sunday, 1), // API needs day after Sunday
        label: `${formatDateHuman(monday)} – ${formatDateHuman(sunday)}`,
        daysList: list,
      };
    }
    // month
    const first = startOfMonth(a);
    const last = endOfMonth(a);
    // expand to full weeks Mon..Sun
    const gridStart = new Date(first); gridStart.setDate(first.getDate() - weekdayIndexMon0(first));
    const gridEnd = new Date(last); gridEnd.setDate(last.getDate() + (6 - weekdayIndexMon0(last)));
    const list: string[] = [];
    for (let d = new Date(gridStart); d <= gridEnd; d.setDate(d.getDate()+1)) list.push(ymd(d));
    return {
      rangeStart: ymd(gridStart),
      rangeEnd: ymd(gridEnd),
      label: `${first.toLocaleString(undefined,{ month:'long', year:'numeric' })}`,
      daysList: list,
    };
  }, [view, anchor]);

  const { data, isLoading, error } = useSWR(
    `/api/ui/bookings/calendar?start=${rangeStart}&end=${rangeEnd}`,
    fetcher
  );

  const counts: Record<string, number> = data?.counts || {};
  const bookings: UIBooking[] = (data?.bookings || []) as UIBooking[];

  const totalInView = daysList.reduce((sum, d) => sum + (counts[d] || 0), 0);
  const summaryMetrics = [
    {
      label: 'On selected day',
      value: counts[anchor] || 0,
    },
    {
      label: 'Next day',
      value: counts[addDays(anchor, 1)] || 0,
    },
    {
      label: view === 'month' ? 'Total in this grid' : 'Total in this view',
      value: totalInView,
    },
  ];

  function prev() {
    if (view === 'day') {
      setAnchor(addDays(anchor, -1));
    } else if (view === '3day') {
      setAnchor(addDays(anchor, -3));
    } else if (view === 'week') {
      setAnchor(addDays(anchor, -7));
    } else { // month
      const d = parseYMD(anchor); 
      d.setMonth(d.getMonth()-1); 
      setAnchor(ymd(d));
    }
  }
  function next() {
    if (view === 'day') {
      setAnchor(addDays(anchor, 1));
    } else if (view === '3day') {
      setAnchor(addDays(anchor, 3));
    } else if (view === 'week') {
      setAnchor(addDays(anchor, 7));
    } else { 
      // month
      const d = parseYMD(anchor); 
      d.setMonth(d.getMonth()+1); 
      setAnchor(ymd(d));
    }
  }
  function gotoDay(d: string) { setView('day'); setAnchor(d); }

  // When switching views, adjust anchor if needed
  const switchView = (newView: View) => {
    if (newView === '3day') {
      // For 3day view, always center around current day
      const currentToday = ymd(new Date());
      setAnchor(currentToday);
    } else if (newView === 'week') {
      // For week view, ensure we're showing the week containing today
      const currentToday = ymd(new Date());
      setAnchor(currentToday);
    }
    setView(newView);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button
            className="rounded-full border px-3 py-1 text-sm text-gray-700 hover:border-gray-400"
            onClick={prev}
          >
            Prev
          </button>
          <button
            className="rounded-full border px-3 py-1 text-sm text-gray-700 hover:border-gray-400"
            onClick={next}
          >
            Next
          </button>
          <button
            className="rounded-full border px-3 py-1 text-sm text-gray-700 hover:border-gray-400"
            onClick={() => {
              const currentToday = ymd(new Date());
              setAnchor(currentToday);
            }}
          >
            Today
          </button>
        </div>
        <p className="text-sm font-medium text-gray-800">{label}</p>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
          {(['day', '3day', 'week', 'month'] as const).map((option) => (
            <button
              key={option}
              onClick={() => switchView(option)}
              className={`rounded-full border px-3 py-1 ${
                view === option
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-300 text-gray-700 hover:border-gray-400'
              }`}
            >
              {option === '3day' ? '3 days' : option.charAt(0).toUpperCase() + option.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 text-sm text-gray-700 sm:grid-cols-3">
        {summaryMetrics.map((metric) => (
          <div key={metric.label} className="rounded-xl border bg-white px-4 py-3 shadow-sm">
            <dt className="text-xs uppercase tracking-wide text-gray-500">{metric.label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-gray-900">{metric.value}</dd>
          </div>
        ))}
      </dl>

      {/* Month view grid */}
      {view === 'month' && (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <div className="grid grid-cols-7 text-xs uppercase tracking-wide text-gray-500 pb-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="px-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {daysList.map((d) => {
              const dt = parseYMD(d);
              const inMonth = dt.getMonth() === parseYMD(anchor).getMonth();
              const isSun = dt.getDay() === 0;

              const dayBookings = bookings.filter((b) => {
                const p = new Date(b.pickupAt);
                const r = new Date(b.returnAt);
                const d0 = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
                const d1 = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1);
                return p < d1 && r > d0;
              });

              return (
                <button
                  key={d}
                  onClick={() => gotoDay(d)}
                  className={`text-left rounded-lg border p-2 h-32 transition hover:border-gray-400 ${
                    inMonth ? 'bg-white' : 'bg-gray-50 text-gray-400'
                  } ${isSun ? 'opacity-70' : ''}`}
                >
                  <div className="text-xs text-gray-500">{dt.getDate()}</div>
                  <div className="mt-1 space-y-1 max-h-24 overflow-y-auto">
                    {dayBookings.slice(0, 3).map((b) => {
                      const pickupDate = new Date(b.pickupAt);
                      const returnDate = new Date(b.returnAt);
                      const pickupDay = ymd(pickupDate);
                      const returnDay = ymd(returnDate);
                      const isPickupDay = pickupDay === d;
                      const isReturnDay = returnDay === d;

                      return (
                        <a
                          key={b.id}
                          href={`/bookings/${b.id}/prep`}
                          className={`block text-xs rounded border px-1 py-0.5 truncate ${statusBadge(
                            b.status
                          )}`}
                          title={`${b.title || b.customer?.name || 'Booking'} - ${
                            isPickupDay ? 'PICKUP' : ''
                          } ${isReturnDay ? 'RETURN' : ''}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-between items-center gap-1">
                            <span className="truncate">{b.title || b.customer?.name || 'Booking'}</span>
                            <div className="flex gap-1">
                              {isPickupDay && (
                                <span className="rounded bg-blue-100 px-1 text-[10px] text-blue-800">P</span>
                              )}
                              {isReturnDay && (
                                <span className="rounded bg-green-100 px-1 text-[10px] text-green-700">R</span>
                              )}
                            </div>
                          </div>
                        </a>
                      );
                    })}
                    {dayBookings.length > 3 && (
                      <div className="text-[11px] text-gray-500">+{dayBookings.length - 3} more…</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Day / 3 Days / Week columns */}
      {(view === 'day' || view === '3day' || view === 'week') && (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <div className={`grid ${view === 'day' ? 'grid-cols-1' : view === '3day' ? 'grid-cols-3' : 'grid-cols-7'} gap-4`}>
            {daysList.map((d) => {
              const thisDay = parseYMD(d);
              const dayBookings = bookings.filter((b) => {
                const p = new Date(b.pickupAt);
                const r = new Date(b.returnAt);
                const d0 = new Date(thisDay.getFullYear(), thisDay.getMonth(), thisDay.getDate());
                const d1 = new Date(thisDay.getFullYear(), thisDay.getMonth(), thisDay.getDate() + 1);
                return p < d1 && r > d0;
              });
              return (
                <div
                  key={d}
                  className="rounded-xl border px-3 py-2"
                >
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-gray-900">{formatDateHuman(thisDay)}</span>
                    <span className="text-xs text-gray-500">{dayBookings.length} entries</span>
                  </div>
                  <div className={`mt-3 space-y-2 overflow-auto pr-1 ${view === 'day' ? 'min-h-[70vh]' : view === '3day' ? 'min-h-[60vh]' : 'min-h-[50vh]'}`}>
                    {dayBookings.length === 0 && <div className="text-xs text-gray-500">No bookings</div>}
                    {dayBookings.map((b) => {
                      const pickupDate = new Date(b.pickupAt);
                      const returnDate = new Date(b.returnAt);
                      const pickupDay = ymd(pickupDate);
                      const returnDay = ymd(returnDate);
                      const isPickupDay = pickupDay === d;
                      const isReturnDay = returnDay === d;

                      return (
                        <a
                          key={b.id}
                          href={`/bookings/${b.id}/prep`}
                          className={`block rounded-lg border px-3 py-2 text-sm ${statusBadge(b.status)}`}
                        >
                          <div className="flex gap-1 text-[11px] text-gray-600">
                            {isPickupDay && <span className="rounded bg-blue-100 px-1 text-blue-700">pickup</span>}
                            {isReturnDay && <span className="rounded bg-green-100 px-1 text-green-700">return</span>}
                          </div>
                          <div className="mt-1 font-medium text-gray-900 truncate">{b.title || 'Booking'}</div>
                          <div className="text-xs text-gray-600 truncate">{b.customer?.name || '—'}</div>
                          <div className="text-xs text-gray-500">
                            {formatDateHuman(pickupDate)} → {formatDateHuman(returnDate)}
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isLoading && <div className="text-sm text-gray-500">Loading…</div>}
      {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-3">Failed to load calendar data. Please refresh the page.</div>}
    </div>
  );
}
