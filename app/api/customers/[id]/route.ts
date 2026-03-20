export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET /api/customers/[id] - Get customer details with booking history
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        bookings: {
          orderBy: { createdAt: 'desc' },
          take: 20, // Last 20 bookings
          select: {
            id: true,
            status: true,
            title: true,
            pickupAt: true,
            returnAt: true,
            paymentMethod: true,
            depositAmount: true,
            createdAt: true,
            lines: {
              select: {
                id: true,
                qty: true,
                rawLabel: true,
                product: {
                  select: { name: true, sku: true }
                },
                package: {
                  select: { name: true }
                }
              }
            }
          }
        },
        _count: {
          select: { bookings: true }
        }
      }
    });

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    return NextResponse.json({ customer });
  } catch (error) {
    console.error('Customer fetch error:', error);
    return NextResponse.json({ error: 'Fetch failed' }, { status: 500 });
  }
}

// PATCH /api/customers/[id] - Update customer details
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { name, phone, isStudent, sectionId, committeeId } = body;

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        name: name || undefined,
        phone: phone || undefined,
        isStudent: isStudent ?? undefined,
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
    console.error('Customer update error:', error);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}