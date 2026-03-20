export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CreateCustomerSchema, parseBody } from '@/lib/schemas';

// GET /api/customers?q=...&limit=N — case-insensitive search
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q') || searchParams.get('search') || '';
  const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10));

  if (!query || query.length < 2) {
    return NextResponse.json({ customers: [] });
  }

  try {
    // SQLite doesn't support mode:'insensitive'. Use raw SQL with LOWER() for proper
    // case-insensitive matching including Swedish characters (å, ä, ö).
    const lq = `%${query.toLowerCase()}%`;
    const rawIds = await prisma.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT c.id
      FROM "Customer" c
      LEFT JOIN "Section"   s  ON s.id  = c."sectionId"
      LEFT JOIN "Committee" co ON co.id = c."committeeId"
      WHERE LOWER(c.email) LIKE ${lq}
         OR LOWER(c.name)  LIKE ${lq}
         OR LOWER(s.name)  LIKE ${lq}
         OR LOWER(co.name) LIKE ${lq}
      ORDER BY c."createdAt" DESC
      LIMIT ${limit}
    `;

    if (rawIds.length === 0) return NextResponse.json({ customers: [] });

    const customers = await prisma.customer.findMany({
      where: { id: { in: rawIds.map((r) => r.id) } },
      orderBy: [{ createdAt: 'desc' }],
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
        section:    { select: { id: true, name: true } },
        committee:  { select: { id: true, name: true } },
        _count:     { select: { bookings: true } },
      },
    });

    return NextResponse.json({ customers });
  } catch (error) {
    console.error('Customer search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

// POST /api/customers — create or update customer
export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: 'invalid-json' }, { status: 400 });
  }

  const parsed = parseBody(CreateCustomerSchema, body);
  if (!parsed.ok) return parsed.response as NextResponse;
  const { email, name, phone, isStudent, sectionId, committeeId } = parsed.data;

  try {
    const customer = await prisma.customer.upsert({
      where: { email },
      update: {
        name:        name || undefined,
        phone:       phone || undefined,
        isStudent:   isStudent ?? undefined,
        sectionId:   sectionId || null,
        committeeId: committeeId || null,
      },
      create: {
        email,
        name:        name || email,
        phone:       phone || null,
        isStudent:   isStudent || false,
        sectionId:   sectionId || null,
        committeeId: committeeId || null,
      },
      include: {
        section:   { select: { id: true, name: true } },
        committee: { select: { id: true, name: true } },
        _count:    { select: { bookings: true } },
      },
    });

    return NextResponse.json({ customer });
  } catch (error) {
    console.error('Customer create/update error:', error);
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}
