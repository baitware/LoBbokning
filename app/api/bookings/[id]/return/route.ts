import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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

    // Get the booking to check current status
    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: {
        lines: true
      }
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    // Process each line with return and damage information
    for (const line of booking.lines) {
      const returnQty = returnItems[line.id] || 0;
      const damageInfo = damageItems[line.id] || { isDamaged: false, notes: '', cost: 0 };

      // Update the booking line with return information
      const updateData: any = {};
      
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

      await prisma.bookingLine.update({
        where: { id: line.id },
        data: updateData
      });

      // Create damage record if there's damage
      if (damageInfo.isDamaged && damageInfo.cost > 0) {
        try {
          // Using any type to bypass TypeScript issue with new model
          await (prisma as any).damageRecord.create({
            data: {
              bookingId: params.id,
              bookingLineId: line.id,
              damageType: determineDamageType(damageInfo.notes),
              description: damageInfo.notes || 'Damage noted during return',
              costCents: damageInfo.cost,
              isProcessed: false
            }
          });
        } catch (error) {
          console.error('Error creating damage record:', error);
          // Continue without failing the entire return process
        }
      }
    }

    // Check if all items are fully returned
    const allReturned = booking.lines.every(line => {
      const returnQty = returnItems[line.id] || 0;
      return returnQty >= line.qty;
    });

    // Update booking status and add return timestamp if all items returned
    const bookingUpdate: any = {
      totalDamageCost: totalDamageCost > 0 ? totalDamageCost : null
    };

    if (allReturned) {
      bookingUpdate.status = 'RETURNED';
      bookingUpdate.returnedAt = new Date();
    }

    await prisma.booking.update({
      where: { id: params.id },
      data: bookingUpdate
    });

    // Handle payment adjustments for damage costs
    if (totalDamageCost > 0) {
      await handleDamagePayment(booking, totalDamageCost);
    }

    return NextResponse.json({ 
      success: true, 
      allReturned,
      totalDamageCost,
      redirectTo: allReturned ? `/bookings/${params.id}/return/complete` : undefined
    });

  } catch (error) {
    console.error('Error processing return:', error);
    return NextResponse.json(
      { error: 'Failed to process return' },
      { status: 500 }
    );
  }
}

async function handleDamagePayment(booking: any, damageCost: number) {
  if (booking.paymentMethod === 'CARD' && booking.depositAmount) {
    // For card payments: deduct damage cost from deposit
    const remainingDeposit = booking.depositAmount - damageCost;
    
    if (remainingDeposit >= 0) {
      // Damage cost covered by deposit - update deposit amount
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          depositAmount: remainingDeposit
        }
      });
      console.log(`Deducted ${damageCost} cents from deposit. Remaining: ${remainingDeposit} cents`);
    } else {
      // Damage exceeds deposit - zero out deposit and note excess
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          depositAmount: 0,
          // Store excess amount for on-spot payment
          notesCustomer: `${booking.notesCustomer || ''}\n\nDamage excess to pay on spot: ${Math.abs(remainingDeposit)} SEK`.trim()
        }
      });
      console.log(`Damage exceeds deposit by ${Math.abs(remainingDeposit)} cents - to be paid on spot`);
    }
  } else if (booking.paymentMethod === 'INVOICE') {
    // For invoices: create "Avdrag deposition" booking line
    await prisma.bookingLine.create({
      data: {
        bookingId: booking.id,
        rawLabel: 'Avdrag deposition',
        qty: 1,
        unitPrice: damageCost,
        vatRate: 25 // Standard VAT rate
      }
    });
    console.log(`Added "Avdrag deposition" line item: ${damageCost} cents`);
  }
}