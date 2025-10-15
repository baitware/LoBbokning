export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET /api/customers - Search customers by email or name
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q') || searchParams.get('search') || '';
  const limit = parseInt(searchParams.get('limit') || '10');

  if (!query || query.length < 2) {
    return NextResponse.json({ customers: [] });
  }

  try {
    const customers = await prisma.customer.findMany({
      where: {
        OR: [
          { email: { contains: query } },
          { name: { contains: query } },
          { section: { name: { contains: query } } },
          { committee: { name: { contains: query } } },
        ],
      },
      orderBy: [
        { createdAt: 'desc' }
      ],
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
        section: {
          select: { id: true, name: true }
        },
        committee: {
          select: { id: true, name: true }
        },
        _count: {
          select: { bookings: true }
        }
      }
    });

    return NextResponse.json({ customers });
  } catch (error) {
    console.error('Customer search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

// POST /api/customers - Create or update customer
export async function POST(request: NextRequest) {
  try {
    const { email, name, phone, isStudent, sectionId, committeeId } = await request.json();

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const customer = await prisma.customer.upsert({
      where: { email },
      update: {
        name: name || undefined,
        phone: phone || undefined,
        isStudent: isStudent ?? undefined,
        sectionId: sectionId || null,
        committeeId: committeeId || null,
      },
      create: {
        email,
        name: name || email,
        phone: phone || null,
        isStudent: isStudent || false,
        sectionId: sectionId || null,
        committeeId: committeeId || null,
      },
      include: {
        section: {
          select: { id: true, name: true }
        },
        committee: {
          select: { id: true, name: true }
        },
        _count: {
          select: { bookings: true }
        }
      }
    });

    return NextResponse.json({ customer });
  } catch (error) {
    console.error('Customer create/update error:', error);
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}