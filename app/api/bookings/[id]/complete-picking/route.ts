export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import { getAccessoryDisplayName, getAccessoryVariantLabel, normalizeAccessoryId } from '@/lib/accessories';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const bookingId = params.id;
    const body = await req.json();
    const { pickedItems, accessories, picker } = body;

    // Verify booking exists and is in the right state
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, status: true, customerId: true }
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (booking.status !== BookingStatus.APPROVED) {
      return NextResponse.json({ 
        error: 'Invalid booking status', 
        detail: 'Only approved bookings can be picked' 
      }, { status: 400 });
    }

    // Process additional items and create booking lines
    const additionalItemsWithProduct = pickedItems.filter((item: any) => 
      item.productId && !item.isAccessory && item.lineId.startsWith('additional-')
    );

    // Process accessories using the new BookingAccessory model

    if (additionalItemsWithProduct.length > 0) {
      // Get booking details for pricing calculation
      const fullBooking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          customer: { select: { isStudent: true } }
        }
      });

      // Create booking lines for additional products
      const newLines = await Promise.all(
        additionalItemsWithProduct.map(async (item: any) => {
          // Fetch product details for pricing
          const product = await prisma.product.findUnique({
            where: { id: item.productId },
            select: {
              id: true,
              name: true,
              defaultPrice: true,
              studentPrice: true,
              dealX: true,
              dealPrice: true,
              studentDealPrice: true
            }
          });

          if (!product) {
            throw new Error(`Product not found: ${item.productId}`);
          }

          // Calculate unit price using the same logic as the rest of the system
          const { computeLinePrice } = await import('@/lib/pricing');
          const unitPrice = computeLinePrice({
            qty: item.picked,
            isStudent: fullBooking?.customer?.isStudent || false,
            product: product
          }) / item.picked; // Get per-unit price

          return prisma.bookingLine.create({
            data: {
              bookingId: bookingId,
              productId: item.productId,
              qty: item.picked,
              unitPrice: unitPrice,
              vatRate: 25, // Standard VAT rate (25%)
              rawLabel: `${product.name} (added during picking)`
            }
          });
        })
      );

      console.log(`Created ${newLines.length} additional booking lines`);
      
      // Rebuild allocations to account for new items
      const { rebuildAllocationsForBooking } = await import('@/lib/availability');
      await rebuildAllocationsForBooking(bookingId);
    }

    // Create BookingAccessory records instead of booking lines
    if (accessories && accessories.length > 0) {
      const accessoryRecords = await Promise.all(
        accessories.map(async (accessory: { type: string; quantity: number }) => {
          // Parse accessory key (might be "xlr-yellow" or just "grendosa")
          const [rawId, rawVariant] = accessory.type.includes('-')
            ? accessory.type.split('-', 2)
            : [accessory.type, null];
          const accessoryId = normalizeAccessoryId(rawId);
          const variant = rawVariant ? rawVariant.trim().toLowerCase() : null;
          const baseName = getAccessoryDisplayName(accessoryId);
          const variantLabel = variant ? getAccessoryVariantLabel(accessoryId, variant) : null;
          const name = variantLabel ? `${baseName} (${variantLabel})` : baseName;

          return prisma.bookingAccessory.create({
            data: {
              bookingId,
              accessoryId,
              name,
              variant,
              qty: accessory.quantity,
              qtyPicked: accessory.quantity,
              qtyReturned: 0,
            },
          });
        })
      );
      
      console.log(`Created ${accessoryRecords.length} accessory records`);
    }

    // Update booking status to OUT
    const updatedBooking = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.OUT,
      },
      select: { id: true, status: true, customerId: true }
    });

    // Store picking information (in the future, you might want to create a dedicated PickingRecord model)
    console.log(`Booking ${bookingId} picked by ${picker} at ${new Date().toISOString()}`);
    console.log('Picked items:', JSON.stringify(pickedItems, null, 2));
    console.log('Accessories:', JSON.stringify(accessories, null, 2));

    // Update customer stats since booking status changed
    if (updatedBooking.customerId) {
      const { updateCustomerStats } = await import('@/lib/customer-utils');
      await updateCustomerStats(updatedBooking.customerId);
    }

    return NextResponse.json({ 
      ok: true, 
      booking: updatedBooking,
      message: 'Picking completed successfully'
    });

  } catch (error) {
    console.error('Error completing picking:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      detail: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
