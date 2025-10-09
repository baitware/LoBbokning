'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';

const fetcher = (u: string) => fetch(u).then(r => r.json());

type UIBooking = {
  id: string;
  title: string | null;
  pickupAt: string;
  returnAt: string;
  customer?: { name?: string | null } | null;
};

type View = 'day' | '3day' | 'month';

// date helpers
function ymd(d: Date) { return d.toISOString().slice(0,10); }
function parseYMD(s: string) { const [y,m,da] = s.split('-').map(Number); return new Date(y, (m??1)-1, da??1); }
function addDays(s: string, n: number) { const d = parseYMD(s); d.setDate(d.getDate()+n); return ymd(d); }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth()+1, 0); } // last day
function weekdayIndexMon0(d: Date) { const w = d.getDay(); return (w+6)%7; } // Mon=0..Sun=6

export default function CalendarClient() {
  const router = useRouter();
  const today = ymd(new Date());

  const [view, setView] = useState<View>('month');
  const [anchor, setAnchor] = useState<string>(today); // YYYY-MM-DD

  // compute range for the API based on view
  const { rangeStart, rangeEnd, label, daysList } = useMemo(() => {
    const a = parseYMD(anchor);
    if (view === 'day') {
      return {
        rangeStart: anchor,
        rangeEnd: anchor,
        label: a.toLocaleDateString(),
        daysList: [anchor],
      };
    }
    if (view === '3day') {
      const list = [0,1,2].map(i => addDays(anchor, i));
      const last = list[list.length-1];
      return {
        rangeStart: anchor,
        rangeEnd: last,
        label: `${parseYMD(anchor).toLocaleDateString()} – ${parseYMD(last).toLocaleDateString()}`,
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

  const { data, isLoading } = useSWR(
    `/api/ui/bookings/calendar?start=${rangeStart}&end=${rangeEnd}`,
    fetcher
  );

  const counts: Record<string, number> = data?.counts || {};
  const bookings: UIBooking[] = (data?.bookings || []) as UIBooking[];

  function prev() {
    if (view === 'day') setAnchor(addDays(anchor, -1));
    else if (view === '3day') setAnchor(addDays(anchor, -3));
    else { // month
      const d = parseYMD(anchor); d.setMonth(d.getMonth()-1); setAnchor(ymd(d));
    }
  }
  function next() {
    if (view === 'day') setAnchor(addDays(anchor, 1));
    else if (view === '3day') setAnchor(addDays(anchor, 3));
    else { const d = parseYMD(anchor); d.setMonth(d.getMonth()+1); setAnchor(ymd(d)); }
  }
  function gotoDay(d: string) { setView('day'); setAnchor(d); }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button className="px-3 py-2 border rounded" onClick={prev}>←</button>
          <div className="font-medium">{label}</div>
          <button className="px-3 py-2 border rounded" onClick={next}>→</button>
          <button className="ml-2 px-3 py-2 border rounded" onClick={()=>{ setAnchor(today); }}>Today</button>
        </div>
        <div className="flex gap-2">
          <button className={`px-3 py-2 rounded border ${view==='day'?'bg-gray-900 text-white':'bg-white'}`} onClick={()=>setView('day')}>Day</button>
          <button className={`px-3 py-2 rounded border ${view==='3day'?'bg-gray-900 text-white':'bg-white'}`} onClick={()=>setView('3day')}>3 Days</button>
          <button className={`px-3 py-2 rounded border ${view==='month'?'bg-gray-900 text-white':'bg-white'}`} onClick={()=>setView('month')}>Month</button>
        </div>
      </div>

      {/* Month view grid */}
      {view === 'month' && (
        <div className="bg-white rounded-xl shadow p-3">
          <div className="grid grid-cols-7 text-xs text-gray-500 px-2 pb-2">
            {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <div key={d} className="px-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {daysList.map((d) => {
              const n = counts[d] || 0;
              const dt = parseYMD(d);
              const inMonth = dt.getMonth() === parseYMD(anchor).getMonth();
              const isSun = dt.getDay() === 0;
              return (
                <button
                  key={d}
                  onClick={()=>gotoDay(d)}
                  className={`text-left border rounded-lg p-2 h-24 hover:bg-gray-50 ${inMonth?'bg-white':'bg-gray-50'} ${isSun?'opacity-70':''}`}
                >
                  <div className="text-xs text-gray-500">{dt.getDate()}</div>
                  <div className="mt-2">
                    <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-full border">
                      {n} booking{n===1?'':'s'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Day / 3 Days columns */}
      {(view === 'day' || view === '3day') && (
        <div className="bg-white rounded-xl shadow p-3">
          <div className={`grid ${view==='day'?'grid-cols-1':'grid-cols-3'} gap-3`}>
            {daysList.map(d => {
              const thisDay = parseYMD(d);
              // filter bookings overlapping this day
              const dayBookings = bookings.filter(b => {
                const p = new Date(b.pickupAt);
                const r = new Date(b.returnAt);
                const d0 = new Date(thisDay.getFullYear(), thisDay.getMonth(), thisDay.getDate());
                const d1 = new Date(thisDay.getFullYear(), thisDay.getMonth(), thisDay.getDate()+1);
                // overlap if [p, r) intersects [d0, d1)
                return p < d1 && r > d0;
              });
              return (
                <div key={d} className="border rounded-lg p-3">
                  <div className="font-medium text-sm mb-2">{thisDay.toLocaleDateString()} ({dayBookings.length})</div>
                  <div className="space-y-2 max-h-[60vh] overflow-auto pr-1">
                    {dayBookings.length === 0 && <div className="text-xs text-gray-500">No bookings</div>}
                    {dayBookings.map(b => (
                      <a key={b.id} href={`/bookings/${b.id}`} className="block border rounded p-2 hover:bg-gray-50">
                        <div className="text-sm font-medium truncate">{b.title || 'Booking'}</div>
                        <div className="text-xs text-gray-600 truncate">{b.customer?.name || '—'}</div>
                        <div className="text-[11px] text-gray-500">
                          {new Date(b.pickupAt).toLocaleDateString()} → {new Date(b.returnAt).toLocaleDateString()}
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isLoading && <div className="text-sm text-gray-500">Loading…</div>}
    </div>
  );
}
