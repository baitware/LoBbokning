export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET /api/customers/all - Get all customers (for management page)
export async function GET(req: NextRequest) {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: [
        { createdAt: 'desc' }
      ],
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
    console.error('Get all customers error:', error);
    return NextResponse.json({ error: 'Failed to fetch customers' }, { status: 500 });
  }
}