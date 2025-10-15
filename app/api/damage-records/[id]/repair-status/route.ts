import { prisma } from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { repairStatus, repairNotes } = await request.json();

    // Validate repair status
    const validStatuses = [
      'needs_assessment',
      'repairable', 
      'needs_repair',
      'total_loss',
      'repaired'
    ];

    if (!validStatuses.includes(repairStatus)) {
      return NextResponse.json(
        { error: 'Invalid repair status' },
        { status: 400 }
      );
    }

    const damageRecord = await (prisma as any).damageRecord.update({
      where: { id: params.id },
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