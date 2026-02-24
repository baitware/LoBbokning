import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import { DEFAULT_VALUES } from '@/lib/constants';

function determineDamageType(notes: string): string {
  const lowercaseNotes = (notes || '').toLowerCase();

  if (lowercaseNotes.includes('lost') || lowercaseNotes.includes('missing')) {
    return 'lost';
  } else if (lowercaseNotes.includes('broken') || lowercaseNotes.includes('cracked') || lowercaseNotes.includes('damaged')) {
    return 'broken';
  } else if (lowercaseNotes.includes('worn') || lowercaseNotes.includes('scratched') || lowercaseNotes.includes('scuff')) {
    return 'worn';
  } else {
    return 'other';
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { returnItems, damageItems, totalDamageCost } = await request.json();

    // Get the booking and validate status
    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: { lines: true }
    });

    if (!booking) {
      return NextResponse.json({ error: 'not-found', detail: 'Booking not found' }, { status: 404 });
    }

    if (booking.status !== BookingStatus.OUT) {
      return NextResponse.json(
        { error: 'invalid-status', detail: 'Only bookings with status OUT can be returned' },
        { status: 409 }
      );
    }

    // Check if all items are fully returned
    const allReturned = booking.lines.every(line => {
      const returnQty = returnItems[line.id] || 0;
      return returnQty >= line.qty;
    });

    // Wrap all line updates + damage records + booking update in a transaction
    await prisma.$transaction(async (tx) => {
      for (const line of booking.lines) {
        const returnQty = returnItems[line.id] || 0;
        const damageInfo = damageItems[line.id] || { isDamaged: false, notes: '', cost: 0 };

        const updateData: Record<string, unknown> = {};

        if (returnQty >= 0) {
          updateData.qtyReturned = returnQty;
          updateData.returnedAt = returnQty > 0 ? new Date() : null;
        }

        if (damageInfo.isDamaged) {
          updateData.isDamaged = true;
          updateData.damageNotes = damageInfo.notes || null;
          updateData.damageCost = damageInfo.cost || null;
        } else {
          updateData.isDamaged = false;
          updateData.damageNotes = null;
          updateData.damageCost = null;
        }

        await tx.bookingLine.update({
          where: { id: line.id },
          data: updateData
        });

        // Create damage record if there's damage
        if (damageInfo.isDamaged && damageInfo.cost > 0) {
          await tx.damageRecord.create({
            data: {
              bookingId: params.id,
              bookingLineId: line.id,
              damageType: determineDamageType(damageInfo.notes),
              description: damageInfo.notes || 'Damage noted during return',
              costCents: damageInfo.cost,
              isProcessed: false
            }
          });
        }
      }

      // Update booking status and damage cost
      const bookingUpdate: Record<string, unknown> = {
        totalDamageCost: totalDamageCost > 0 ? totalDamageCost : null
      };

      if (allReturned) {
        bookingUpdate.status = BookingStatus.RETURNED;
        bookingUpdate.returnedAt = new Date();
      }

      await tx.booking.update({
        where: { id: params.id },
        data: bookingUpdate
      });
    });

    // Handle payment adjustments for damage costs (non-critical)
    if (totalDamageCost > 0) {
      try {
        await handleDamagePayment(booking, totalDamageCost);
      } catch (e) {
        console.error('Failed to process damage payment adjustment:', e);
      }
    }

    // Update customer stats (non-critical)
    if (allReturned && booking.customerId) {
      try {
        const { updateCustomerStats } = await import('@/lib/customer-utils');
        await updateCustomerStats(booking.customerId);
      } catch (e) {
        console.error('Failed to update customer stats after return:', e);
      }
    }

    return NextResponse.json({
      ok: true,
      allReturned,
      totalDamageCost,
      redirectTo: allReturned ? `/bookings/${params.id}/return/complete` : undefined
    });

  } catch (error) {
    console.error('Error processing return:', error);
    return NextResponse.json(
      { error: 'server-error', detail: 'Failed to process return' },
      { status: 500 }
    );
  }
}

async function handleDamagePayment(
  booking: { id: string; paymentMethod: string; depositAmount: number | null; notesCustomer: string | null },
  damageCost: number
) {
  if (booking.paymentMethod === 'CARD' && booking.depositAmount) {
    const remainingDeposit = booking.depositAmount - damageCost;

    if (remainingDeposit >= 0) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { depositAmount: remainingDeposit }
      });
    } else {
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          depositAmount: 0,
          notesCustomer: `${booking.notesCustomer || ''}\n\nDamage excess to pay on spot: ${Math.abs(remainingDeposit)} SEK`.trim()
        }
      });
    }
  } else if (booking.paymentMethod === 'INVOICE') {
    await prisma.bookingLine.create({
      data: {
        bookingId: booking.id,
        rawLabel: 'Avdrag deposition',
        qty: 1,
        unitPrice: damageCost,
        vatRate: DEFAULT_VALUES.VAT_RATE
      }
    });
  }
}
