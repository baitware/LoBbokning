export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const DEFAULT_LIMIT = 100;

// GET /api/customers/all?page=0&limit=100 - Get paginated customers (for management page)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const page = Math.max(0, parseInt(searchParams.get('page') ?? '0', 10) || 0);
    const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT));

    const [customers, total] = await prisma.$transaction([
      prisma.customer.findMany({
        orderBy: [{ createdAt: 'desc' }],
        skip: page * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isStudent: true,
          totalBookings: true,
          totalRevenue: true,
          lastBookingAt: true,
          createdAt: true,
          section: { select: { id: true, name: true } },
          committee: { select: { id: true, name: true } },
          _count: { select: { bookings: true } },
        },
      }),
      prisma.customer.count(),
    ]);

    return NextResponse.json({ customers, total, page, limit });
  } catch (error) {
    console.error('Get all customers error:', error);
    return NextResponse.json({ error: 'Failed to fetch customers' }, { status: 500 });
  }
}
