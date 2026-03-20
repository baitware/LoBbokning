import { prisma } from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { REPAIR_STATUSES } from '@/lib/constants';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { repairStatus, repairNotes } = await request.json();

    if (!(REPAIR_STATUSES as readonly string[]).includes(repairStatus)) {
      return NextResponse.json(
        { error: 'Invalid repair status' },
        { status: 400 }
      );
    }

    const damageRecord = await prisma.damageRecord.update({
      where: { id },
      data: {
        repairStatus,
        repairNotes: repairNotes || null,
        updatedAt: new Date()
      },
      include: {
        booking: {
          include: {
            customer: true
          }
        },
        bookingLine: {
          include: {
            product: true,
            package: true
          }
        }
      }
    });

    return NextResponse.json(damageRecord);
  } catch (error) {
    console.error('Failed to update repair status:', error);
    return NextResponse.json(
      { error: 'Failed to update repair status' },
      { status: 500 }
    );
  }
}