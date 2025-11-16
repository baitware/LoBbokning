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
      'repaired',
      'replaced',
    ];

    if (!validStatuses.includes(repairStatus)) {
      return NextResponse.json(
        { error: 'Invalid repair status' },
        { status: 400 }
      );
    }

    const existing = await (prisma as any).damageRecord.findUnique({
      where: { id: params.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Damage record not found' }, { status: 404 });
    }

    let inventoryReleased = existing.inventoryReleased;
    const releaseStatuses = ['repaired', 'replaced'];
    const shouldRelease = releaseStatuses.includes(repairStatus);

    if (existing.productId && existing.heldQty > 0) {
      if (shouldRelease && !inventoryReleased) {
        await prisma.product.update({
          where: { id: existing.productId },
          data: { qtyOnHand: { increment: existing.heldQty } },
        });
        inventoryReleased = true;
      } else if (!shouldRelease && inventoryReleased) {
        await prisma.product.update({
          where: { id: existing.productId },
          data: { qtyOnHand: { decrement: existing.heldQty } },
        });
        inventoryReleased = false;
      }
    }

    const damageRecord = await (prisma as any).damageRecord.update({
      where: { id: params.id },
      data: {
        repairStatus,
        repairNotes: repairNotes || null,
        updatedAt: new Date(),
        inventoryReleased,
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
