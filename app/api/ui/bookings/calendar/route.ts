export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0); }
function endOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999); }

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  if (!start || !end) {
    return NextResponse.json({ ok:false, error:'missing-start-end' }, { status: 400 });
  }
  const startDt = startOfDay(new Date(start));
  const endDt = endOfDay(new Date(end));

  // fetch APPROVED/OUT/RETURNED bookings overlapping the interval
  const bookings = await prisma.booking.findMany({
    where: {
      status: { in: ['APPROVED', 'OUT', 'RETURNED'] },
      OR: [
        { pickupAt: { gte: startDt, lte: endDt } },
        { returnAt: { gte: startDt, lte: endDt } },
        { AND: [{ pickupAt: { lt: startDt } }, { returnAt: { gt: endDt } }] },
      ]
    },
    select: {
      id: true, title: true, status: true, pickupAt: true, returnAt: true,
      customer: { select: { name: true, committee: { select: { name: true } } } },
    },
    orderBy: [{ pickupAt: 'asc' }, { createdAt: 'asc' }],
  });

  // build per-day counts map (YYYY-MM-DD => count)
  const counts: Record<string, number> = {};
  for (const b of bookings) {
    const p = new Date(b.pickupAt as unknown as string);
    const r = new Date(b.returnAt as unknown as string);
    // iterate days p..r-1 (booking active on each day; return day is considered returned at 12:00)
    const d0 = new Date(p.getFullYear(), p.getMonth(), p.getDate());
    const d1 = new Date(r.getFullYear(), r.getMonth(), r.getDate());
    for (let d = new Date(d0); d < d1; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0,10);
      counts[key] = (counts[key] || 0) + 1;
    }
  }

  return NextResponse.json({
    ok: true,
    counts,
    bookings, // also return list so Day / 3 Days views can render details
  });
}
