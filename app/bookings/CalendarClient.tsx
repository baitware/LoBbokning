'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';
import { useTheme } from '@/components/ThemeProvider';

const fetcher = (u: string) => fetch(u).then(r => r.json());

type UIBooking = {
  id: string;
  title: string | null;
  status: string;
  pickupAt: string;
  returnAt: string;
  customer?: {
    name?: string | null;
    committee?: { name?: string | null } | null;
  } | null;
};

type View = 'day' | '3day' | 'week' | 'month';

// ─── Date helpers ──────────────────────────────────────────────────────────────
function ymd(d: Date) { return d.toISOString().slice(0, 10); }
function parseYMD(s: string) {
  const [y, m, da] = s.split('-').map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, da ?? 1));
}
function addDays(s: string, n: number) {
  const d = parseYMD(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d);
}
function startOfMonth(d: Date) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); }
function endOfMonth(d: Date) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)); }
function weekdayIndexMon0(d: Date) { return (d.getUTCDay() + 6) % 7; }
const WDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ─── Status colors — high-contrast in both themes ─────────────────────────────
// Light:  soft tinted backgrounds, dark saturated text + vivid left-border
// Dark:   dark saturated backgrounds, light vivid text + bright left-border
type ColorSet = { bg: string; borderL: string; text: string; dot: string };

function getColors(status: string, dark: boolean): ColorSet {
  if (!dark) {
    if (status === 'APPROVED') return { bg: '#dbeafe', borderL: '#1d4ed8', text: '#1e3a8a', dot: '#1d4ed8' };
    if (status === 'OUT')      return { bg: '#dcfce7', borderL: '#16a34a', text: '#14532d', dot: '#16a34a' };
    /* RETURNED */             return { bg: '#f3f4f6', borderL: '#6b7280', text: '#374151', dot: '#6b7280' };
  } else {
    if (status === 'APPROVED') return { bg: '#1e3a5f', borderL: '#60a5fa', text: '#bfdbfe', dot: '#60a5fa' };
    if (status === 'OUT')      return { bg: '#14532d', borderL: '#4ade80', text: '#bbf7d0', dot: '#4ade80' };
    /* RETURNED */             return { bg: '#374151', borderL: '#9ca3af', text: '#d1d5db', dot: '#9ca3af' };
  }
}

// Badge classes — still using Tailwind (globals.css dark overrides handle these)
const BADGE_CLS: Record<string, string> = {
  APPROVED: 'bg-blue-100 text-blue-800',
  OUT:      'bg-green-100 text-green-800',
  RETURNED: 'bg-gray-100 text-gray-700',
};

// ─── Booking label helper ──────────────────────────────────────────────────────
function bookingLabel(b: UIBooking): { primary: string; secondary: string | null } {
  const committee = b.customer?.committee?.name ?? null;
  const name = b.title || b.customer?.name || 'Booking';
  return committee ? { primary: committee, secondary: name } : { primary: name, secondary: null };
}

// ─── Layout algorithm ──────────────────────────────────────────────────────────
type PositionedBooking = UIBooking & { colStart: number; colEnd: number; lane: number };

function layoutBookings(bookings: UIBooking[], daysList: string[]): PositionedBooking[] {
  if (!daysList.length) return [];
  const firstDay = daysList[0];
  const lastDay  = daysList[daysList.length - 1];
  const valid: PositionedBooking[] = [];

  for (const b of bookings) {
    const pu = ymd(new Date(b.pickupAt));
    const re = ymd(new Date(b.returnAt));
    if (pu > lastDay || re < firstDay) continue;

    const colStart = pu <= firstDay
      ? 0
      : Math.max(0, daysList.findIndex(d => d >= pu));

    const retIdx = daysList.indexOf(re);
    const colEnd = re >= lastDay
      ? daysList.length
      : retIdx === -1 ? daysList.length : retIdx + 1;

    if (colStart >= colEnd) continue;
    valid.push({ ...b, colStart, colEnd, lane: 0 });
  }

  const laneEnds: number[] = [];
  for (const b of valid) {
    let placed = false;
    for (let lane = 0; lane < laneEnds.length; lane++) {
      if ((laneEnds[lane] ?? 0) <= b.colStart) {
        b.lane = lane; laneEnds[lane] = b.colEnd; placed = true; break;
      }
    }
    if (!placed) { b.lane = laneEnds.length; laneEnds.push(b.colEnd); }
  }
  return valid;
}

function buildDayEvents(bookings: UIBooking[], daysList: string[]) {
  const ev: Record<string, { pickups: number; returns: number }> = {};
  for (const d of daysList) ev[d] = { pickups: 0, returns: 0 };
  for (const b of bookings) {
    const pu = ymd(new Date(b.pickupAt));
    const re = ymd(new Date(b.returnAt));
    if (ev[pu]) ev[pu].pickups++;
    if (ev[re]) ev[re].returns++;
  }
  return ev;
}

const LANE_H      = 40; // px — week/3day (2 lines)
const LANE_H_MON  = 26; // px — month (1 line)

// ─── SpanningCalendar (week / 3-day) ─────────────────────────────────────────
function SpanningCalendar({ daysList, bookings, today }: {
  daysList: string[];
  bookings: UIBooking[];
  today: string;
}) {
  const { dark } = useTheme();
  const N        = daysList.length;
  const colStr   = `repeat(${N}, minmax(0, 1fr))`;
  const positioned = useMemo(() => layoutBookings(bookings, daysList), [bookings, daysList]);
  const laneCount  = positioned.reduce((m, b) => Math.max(m, b.lane + 1), 0);
  const barsH      = Math.max(laneCount * LANE_H + 8, 56);
  const dayEvents  = useMemo(() => buildDayEvents(bookings, daysList), [bookings, daysList]);

  const todayBg  = dark ? 'rgba(30,58,138,0.25)' : 'rgba(239,246,255,0.9)';
  const sunBg    = dark ? 'rgba(31,41,55,0.5)'   : 'rgba(249,250,251,0.9)';
  const todayHdrBg = dark ? '#1e3a5f' : '#eff6ff';

  return (
    <div className="bg-white border border-gray-200 rounded-md overflow-hidden">
      {/* Day headers */}
      <div className="grid divide-x divide-gray-100 border-b border-gray-200" style={{ gridTemplateColumns: colStr }}>
        {daysList.map(d => {
          const dt      = parseYMD(d);
          const isToday = d === today;
          const isSun   = dt.getUTCDay() === 0;
          const ev      = dayEvents[d] ?? { pickups: 0, returns: 0 };
          return (
            <div
              key={d}
              className="px-1.5 py-1.5"
              style={{ backgroundColor: isToday ? todayHdrBg : isSun ? (dark ? '#1f2937' : '#f9fafb') : undefined }}
            >
              <div className={`text-[10px] font-medium uppercase tracking-wide ${isToday ? 'text-blue-400' : 'text-gray-400'}`}>
                {WDAY[weekdayIndexMon0(dt)]}
              </div>
              <div className={`text-sm font-bold leading-tight ${isToday ? 'text-blue-500' : 'text-gray-900'}`}>
                {dt.getUTCDate()}
              </div>
              <div className="flex flex-wrap gap-0.5 mt-0.5 min-h-[14px]">
                {ev.pickups  > 0 && <span className="text-[9px] font-semibold px-1 leading-4 bg-blue-100 text-blue-700 rounded">P:{ev.pickups}</span>}
                {ev.returns  > 0 && <span className="text-[9px] font-semibold px-1 leading-4 bg-green-100 text-green-700 rounded">R:{ev.returns}</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bars area */}
      <div className="relative" style={{ height: barsH }}>
        {/* Column stripe backgrounds */}
        <div className="absolute inset-0 grid divide-x divide-gray-100 pointer-events-none" style={{ gridTemplateColumns: colStr }}>
          {daysList.map(d => {
            const dt = parseYMD(d);
            const bg = d === today ? todayBg : dt.getUTCDay() === 0 ? sunBg : undefined;
            return <div key={d} style={{ backgroundColor: bg }} />;
          })}
        </div>

        {laneCount > 0 ? (
          <div
            className="absolute inset-x-0 top-1 grid px-px"
            style={{
              gridTemplateColumns: colStr,
              gridTemplateRows: `repeat(${laneCount}, ${LANE_H}px)`,
            }}
          >
            {positioned.map(b => {
              const puYmd      = ymd(new Date(b.pickupAt));
              const reYmd      = ymd(new Date(b.returnAt));
              const startsHere = daysList[b.colStart] === puYmd;
              const endsHere   = b.colEnd <= daysList.length && daysList[b.colEnd - 1] === reYmd;
              const { primary, secondary } = bookingLabel(b);
              const c = getColors(b.status, dark);

              return (
                <a
                  key={b.id}
                  href={`/bookings/${b.id}/fulfill`}
                  title={`${primary}${secondary ? ' – ' + secondary : ''} | ${b.status} | ${puYmd} → ${reYmd}`}
                  className="flex flex-col justify-center px-1.5 mx-px my-0.5 border-l-2 hover:opacity-75 overflow-hidden cursor-pointer"
                  style={{
                    gridColumnStart: b.colStart + 1,
                    gridColumnEnd:   b.colEnd   + 1,
                    gridRowStart:    b.lane     + 1,
                    backgroundColor: c.bg,
                    borderLeftColor: c.borderL,
                    color:           c.text,
                    borderRadius:    `${startsHere ? 2 : 0}px ${endsHere ? 2 : 0}px ${endsHere ? 2 : 0}px ${startsHere ? 2 : 0}px`,
                  }}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    {startsHere && <span className="text-[9px] shrink-0 opacity-50">▶</span>}
                    <span className="text-xs font-bold truncate leading-tight">{primary}</span>
                    {endsHere && !secondary && <span className="text-[9px] shrink-0 opacity-50 ml-auto">◀</span>}
                  </div>
                  {secondary && (
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[10px] truncate leading-tight opacity-75">{secondary}</span>
                      {endsHere && <span className="text-[9px] shrink-0 opacity-50 ml-auto">◀</span>}
                    </div>
                  )}
                </a>
              );
            })}
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400">
            No bookings
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Month view ───────────────────────────────────────────────────────────────
function MonthView({ daysList, bookings, today, anchorMonth, onDayClick }: {
  daysList: string[];
  bookings: UIBooking[];
  today: string;
  anchorMonth: number;
  onDayClick: (d: string) => void;
}) {
  const { dark } = useTheme();

  const weeks = useMemo(() => {
    const w: string[][] = [];
    for (let i = 0; i < daysList.length; i += 7) w.push(daysList.slice(i, i + 7));
    return w;
  }, [daysList]);

  const todayHdrBg = dark ? '#1e3a5f' : '#eff6ff';
  const sunHdrBg   = dark ? '#1f2937' : '#f9fafb';
  const todayBg    = dark ? 'rgba(30,58,138,0.2)' : 'rgba(239,246,255,0.8)';
  const sunBg      = dark ? 'rgba(31,41,55,0.4)'  : 'rgba(249,250,251,0.8)';

  return (
    <div className="bg-white border border-gray-200 rounded-md overflow-hidden">
      {/* Weekday header */}
      <div className="grid grid-cols-7 border-b border-gray-200 divide-x divide-gray-100">
        {WDAY.map(d => (
          <div key={d} className="py-1.5 text-center text-[10px] font-medium uppercase tracking-wide text-gray-400">
            {d}
          </div>
        ))}
      </div>

      <div className="divide-y divide-gray-200">
        {weeks.map((weekDays, wi) => {
          const positioned = layoutBookings(bookings, weekDays);
          const laneCount  = positioned.reduce((m, b) => Math.max(m, b.lane + 1), 0);
          const barsH      = Math.max(laneCount * LANE_H_MON, 20);

          return (
            <div key={wi}>
              {/* Day number cells */}
              <div className="grid grid-cols-7 divide-x divide-gray-100">
                {weekDays.map(d => {
                  const dt         = parseYMD(d);
                  const isToday    = d === today;
                  const isSun      = dt.getUTCDay() === 0;
                  const outOfMonth = dt.getUTCMonth() !== anchorMonth;
                  return (
                    <button
                      key={d}
                      onClick={() => onDayClick(d)}
                      className="px-1.5 pt-1 pb-0 text-left hover:bg-gray-50"
                      style={{ backgroundColor: isToday ? todayHdrBg : isSun ? sunHdrBg : undefined }}
                    >
                      <span className={`inline-block text-xs font-semibold leading-5 ${
                        isToday ? 'text-blue-500' : outOfMonth ? 'text-gray-400' : 'text-gray-700'
                      }`}>
                        {dt.getUTCDate()}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Booking bars */}
              <div className="relative border-t border-gray-100" style={{ height: barsH + 6 }}>
                {/* Column tints */}
                <div className="absolute inset-0 grid grid-cols-7 divide-x divide-gray-100 pointer-events-none">
                  {weekDays.map(d => {
                    const dt = parseYMD(d);
                    const bg = d === today ? todayBg : dt.getUTCDay() === 0 ? sunBg : undefined;
                    return <div key={d} style={{ backgroundColor: bg }} />;
                  })}
                </div>

                {laneCount > 0 && (
                  <div
                    className="absolute inset-x-px top-0.5 grid"
                    style={{
                      gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                      gridTemplateRows: `repeat(${laneCount}, ${LANE_H_MON}px)`,
                    }}
                  >
                    {positioned.map(b => {
                      const puYmd      = ymd(new Date(b.pickupAt));
                      const reYmd      = ymd(new Date(b.returnAt));
                      const startsHere = weekDays[b.colStart] === puYmd;
                      const endsHere   = b.colEnd <= weekDays.length && weekDays[b.colEnd - 1] === reYmd;
                      const { primary, secondary } = bookingLabel(b);
                      const c = getColors(b.status, dark);

                      return (
                        <a
                          key={`${wi}-${b.id}`}
                          href={`/bookings/${b.id}/fulfill`}
                          onClick={e => e.stopPropagation()}
                          title={`${primary}${secondary ? ' – ' + secondary : ''} | ${b.status}`}
                          className="flex items-center gap-0.5 px-1.5 mx-px my-0.5 border-l-2 hover:opacity-75 overflow-hidden cursor-pointer"
                          style={{
                            gridColumnStart: b.colStart + 1,
                            gridColumnEnd:   b.colEnd   + 1,
                            gridRowStart:    b.lane     + 1,
                            backgroundColor: c.bg,
                            borderLeftColor: c.borderL,
                            color:           c.text,
                            borderRadius: `${startsHere ? 2 : 0}px ${endsHere ? 2 : 0}px ${endsHere ? 2 : 0}px ${startsHere ? 2 : 0}px`,
                          }}
                        >
                          {startsHere && <span className="text-[8px] shrink-0 opacity-50">▶</span>}
                          <span className="text-[10px] font-bold truncate leading-none shrink-0 max-w-[45%]">{primary}</span>
                          {secondary && (
                            <>
                              <span className="text-[10px] opacity-60 shrink-0 mx-px">–</span>
                              <span className="text-[10px] truncate leading-none min-w-0 opacity-80">{secondary}</span>
                            </>
                          )}
                          {endsHere && <span className="text-[8px] shrink-0 opacity-50 ml-auto">◀</span>}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Day view ─────────────────────────────────────────────────────────────────
function DayView({ day, bookings, today }: {
  day: string;
  bookings: UIBooking[];
  today: string;
}) {
  const { dark } = useTheme();
  const dt = parseYMD(day);

  const dayBookings = useMemo(() => {
    return bookings
      .filter(b => {
        const pu = ymd(new Date(b.pickupAt));
        const re = ymd(new Date(b.returnAt));
        return pu <= day && re >= day;
      })
      .sort((a, b) => {
        const score = (x: UIBooking) => {
          if (ymd(new Date(x.pickupAt)) === day) return 0;
          if (ymd(new Date(x.returnAt)) === day) return 1;
          return 2;
        };
        return score(a) - score(b);
      });
  }, [bookings, day]);

  return (
    <div className="bg-white border border-gray-200 rounded-md overflow-hidden">
      <div className="px-4 py-2 border-b border-gray-200 bg-gray-50" style={day === today ? { backgroundColor: dark ? '#1e3a5f' : '#eff6ff' } : undefined}>
        <div className="text-sm font-semibold text-gray-900">{formatDateHuman(dt)}</div>
        <div className="text-xs text-gray-500">{dayBookings.length} active booking{dayBookings.length !== 1 ? 's' : ''}</div>
      </div>
      <div className="divide-y divide-gray-100">
        {dayBookings.length === 0 && (
          <div className="px-4 py-8 text-sm text-gray-400 text-center">No bookings on this day</div>
        )}
        {dayBookings.map(b => {
          const puYmd      = ymd(new Date(b.pickupAt));
          const reYmd      = ymd(new Date(b.returnAt));
          const isPickup   = puYmd === day;
          const isReturn   = reYmd === day;
          const { primary, secondary } = bookingLabel(b);
          const c = getColors(b.status, dark);

          return (
            <a key={b.id} href={`/bookings/${b.id}/fulfill`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-gray-50">
              <div className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.dot }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-gray-900">
                    {secondary
                      ? <><strong>{primary}</strong> – {secondary}</>
                      : primary
                    }
                  </span>
                  <span className={`shrink-0 inline-flex items-center px-1.5 py-0.5 text-xs font-medium rounded ${BADGE_CLS[b.status] || 'bg-gray-100 text-gray-700'}`}>
                    {b.status}
                  </span>
                </div>
                <div className="text-xs text-gray-500 mt-0.5">{b.customer?.name || '—'}</div>
                <div className="text-xs text-gray-400 mt-0.5">{formatDateHuman(puYmd)} → {formatDateHuman(reYmd)}</div>
                {(isPickup || isReturn) && (
                  <div className="flex gap-1.5 mt-1">
                    {isPickup && <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold bg-blue-100 text-blue-800 rounded">▶ PICKUP TODAY</span>}
                    {isReturn && <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold bg-green-100 text-green-800 rounded">◀ RETURN TODAY</span>}
                  </div>
                )}
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main CalendarClient ──────────────────────────────────────────────────────
export default function CalendarClient() {
  const today  = ymd(new Date());
  const [view,   setView]   = useState<View>('week');
  const [anchor, setAnchor] = useState<string>(today);

  const { rangeStart, rangeEnd, label, daysList, anchorMonth } = useMemo(() => {
    const a = parseYMD(anchor);

    if (view === 'day') {
      return {
        rangeStart: anchor, rangeEnd: addDays(anchor, 1),
        label: formatDateHuman(anchor), daysList: [anchor],
        anchorMonth: a.getUTCMonth(),
      };
    }
    if (view === '3day') {
      const list = [-1, 0, 1].map(i => addDays(anchor, i));
      return {
        rangeStart: list[0], rangeEnd: addDays(list[2], 1),
        label: `${formatDateHuman(list[0])} – ${formatDateHuman(list[2])}`,
        daysList: list, anchorMonth: a.getUTCMonth(),
      };
    }
    if (view === 'week') {
      const dow    = weekdayIndexMon0(a);
      const monday = addDays(anchor, -dow);
      const list   = [0,1,2,3,4,5,6].map(i => addDays(monday, i));
      return {
        rangeStart: monday, rangeEnd: addDays(list[6], 1),
        label: `${formatDateHuman(monday)} – ${formatDateHuman(list[6])}`,
        daysList: list, anchorMonth: a.getUTCMonth(),
      };
    }
    // month
    const first     = startOfMonth(a);
    const last      = endOfMonth(a);
    const gridStart = new Date(first);
    gridStart.setUTCDate(first.getUTCDate() - weekdayIndexMon0(first));
    const gridEnd = new Date(last);
    gridEnd.setUTCDate(last.getUTCDate() + (6 - weekdayIndexMon0(last)));
    const list: string[] = [];
    for (let d = new Date(gridStart); d <= gridEnd; d.setUTCDate(d.getUTCDate() + 1)) list.push(ymd(d));
    return {
      rangeStart: ymd(gridStart), rangeEnd: ymd(gridEnd),
      label: first.toLocaleString('en', { month: 'long', year: 'numeric' }),
      daysList: list, anchorMonth: a.getUTCMonth(),
    };
  }, [view, anchor]);

  const { data, isLoading, error } = useSWR(
    `/api/ui/bookings/calendar?start=${rangeStart}&end=${rangeEnd}`,
    fetcher,
    { refreshInterval: 30000 }
  );
  const bookings: UIBooking[] = (data?.bookings || []) as UIBooking[];

  function prev() {
    if      (view === 'day')  setAnchor(addDays(anchor, -1));
    else if (view === '3day') setAnchor(addDays(anchor, -3));
    else if (view === 'week') setAnchor(addDays(anchor, -7));
    else { const d = parseYMD(anchor); d.setUTCMonth(d.getUTCMonth() - 1); setAnchor(ymd(d)); }
  }
  function next() {
    if      (view === 'day')  setAnchor(addDays(anchor, 1));
    else if (view === '3day') setAnchor(addDays(anchor, 3));
    else if (view === 'week') setAnchor(addDays(anchor, 7));
    else { const d = parseYMD(anchor); d.setUTCMonth(d.getUTCMonth() + 1); setAnchor(ymd(d)); }
  }
  function gotoDay(d: string) { setView('day'); setAnchor(d); }
  function switchView(v: View) { setView(v); setAnchor(today); }

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button onClick={prev} className="inline-flex items-center px-2 py-1.5 border border-gray-300 text-gray-700 text-sm rounded hover:bg-gray-50">
            <ChevronLeft size={14} />
          </button>
          <button onClick={() => setAnchor(today)} className="px-2.5 py-1.5 border border-gray-300 text-gray-700 text-sm rounded hover:bg-gray-50">
            Today
          </button>
          <button onClick={next} className="inline-flex items-center px-2 py-1.5 border border-gray-300 text-gray-700 text-sm rounded hover:bg-gray-50">
            <ChevronRight size={14} />
          </button>
          <span className="ml-1 text-sm font-medium text-gray-900">{label}</span>
          {isLoading && <span className="text-xs text-gray-400">Loading…</span>}
        </div>

        <div className="flex items-center gap-3">
          {/* Legend */}
          <div className="hidden sm:flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: '#1d4ed8' }} />Approved</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: '#16a34a' }} />Out</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: '#6b7280' }} />Returned</span>
            <span className="text-gray-400 font-mono text-[10px]">▶ pickup  ◀ return</span>
          </div>
          {/* View switcher */}
          <div className="flex border border-gray-300 rounded overflow-hidden text-sm">
            {(['day', '3day', 'week', 'month'] as View[]).map((v, i, arr) => (
              <button
                key={v}
                onClick={() => switchView(v)}
                className={`px-2.5 py-1 ${i < arr.length - 1 ? 'border-r border-gray-300' : ''} ${view === v ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
              >
                {v === 'day' ? 'Day' : v === '3day' ? '3 Days' : v === 'week' ? 'Week' : 'Month'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-3">
          Failed to load calendar data. Please refresh.
        </div>
      )}

      {view === 'day' && <DayView day={anchor} bookings={bookings} today={today} />}
      {(view === 'week' || view === '3day') && <SpanningCalendar daysList={daysList} bookings={bookings} today={today} />}
      {view === 'month' && (
        <MonthView daysList={daysList} bookings={bookings} today={today} anchorMonth={anchorMonth} onDayClick={gotoDay} />
      )}
    </div>
  );
}
