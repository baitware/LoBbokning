import { NextRequest, NextResponse } from 'next/server';
import { ProductType } from '@prisma/client';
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

type ComponentReturnPayload = {
  qtyReturned?: number;
  isDamaged?: boolean;
  damagedQty?: number;
  damageNotes?: string;
  damageCost?: number;
};

function componentKey(lineId: string, productId: string) {
  return `${lineId}::${productId}`;
}

async function createDamageRecord({
  bookingId,
  bookingLineId,
  product,
  description,
  costCents,
  damagedQty,
}: {
  bookingId: string;
  bookingLineId: string;
  product?: { id: string; type: ProductType } | null;
  description?: string;
  costCents: number;
  damagedQty: number;
}) {
  const holdQty = product && product.type === ProductType.COUNTED ? damagedQty : 0;

  if (product?.id && holdQty > 0) {
    await prisma.product.update({
      where: { id: product.id },
      data: { qtyOnHand: { decrement: holdQty } },
    });
  }

  await prisma.damageRecord.create({
    data: {
      bookingId,
      bookingLineId,
      productId: product?.id ?? null,
      damageType: determineDamageType(description || ''),
      description: description || 'Damage noted during return',
      costCents,
      isProcessed: false,
      heldQty: holdQty,
      inventoryReleased: holdQty === 0,
    },
  } as any);
}

function clampNumber(value: unknown, min = 0) {
  const parsed = typeof value === 'number' ? value : Number(value || 0);
  if (Number.isNaN(parsed)) return min;
  return Math.max(min, parsed);
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const {
      returnItems = {},
      damageItems = {},
      accessoryReturns = {},
      componentReturns = {},
    } = await request.json();

    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: {
        lines: {
          include: {
            product: true,
            package: {
              include: {
                items: {
                  include: { product: true }
                }
              }
            }
          }
        },
        accessories: true
      }
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    const existingDamageRecords = await prisma.damageRecord.findMany({
      where: { bookingId: params.id },
      select: { id: true, productId: true, heldQty: true, inventoryReleased: true },
    });

    if (existingDamageRecords.length > 0) {
      const adjustments: Record<string, number> = {};
      for (const record of existingDamageRecords) {
        if (record.productId && record.heldQty > 0 && !record.inventoryReleased) {
          adjustments[record.productId] = (adjustments[record.productId] || 0) + record.heldQty;
        }
      }
      await prisma.damageRecord.deleteMany({ where: { bookingId: params.id } });
      await Promise.all(
        Object.entries(adjustments).map(([productId, qty]) =>
          prisma.product.update({
            where: { id: productId },
            data: { qtyOnHand: { increment: qty } },
          })
        )
      );
    }

    let totalDamageCost = 0;
    let allReturned = true;

    for (const line of booking.lines) {
      const damageInfo = damageItems[line.id] || { isDamaged: false, notes: '', cost: 0 };
      let qtyReturned = clampNumber(returnItems[line.id] ?? 0);
      let lineDamageCost = 0;
      let hasDamage = false;

      if (line.package) {
        const packageResult = await processPackageComponents({
          bookingId: params.id,
          line,
          componentReturns,
        });
        qtyReturned = packageResult.qtyReturned;
        lineDamageCost += packageResult.damageCost;
        hasDamage = packageResult.hasDamage;
        if (!packageResult.allComponentsReturned) {
          allReturned = false;
        }
      } else {
        if (qtyReturned < line.qty) {
          allReturned = false;
        }
      }

      if (damageInfo.isDamaged && clampNumber(damageInfo.cost) > 0) {
        hasDamage = true;
        const damageCost = clampNumber(damageInfo.cost);
        lineDamageCost += damageCost;
        await createDamageRecord({
          bookingId: params.id,
          bookingLineId: line.id,
          product: line.product ? { id: line.product.id, type: line.product.type as ProductType } : null,
          description: damageInfo.notes,
          costCents: damageCost,
          damagedQty: clampNumber(damageInfo.damagedQty ?? qtyReturned > 0 ? 1 : 0) || 1,
        });
      }

      totalDamageCost += lineDamageCost;

      const updateData: Record<string, unknown> = {
        qtyReturned,
        returnedAt: qtyReturned > 0 ? new Date() : null,
        isDamaged: hasDamage,
        damageNotes: hasDamage ? (damageInfo.notes || 'Refer to damage records') : null,
        damageCost: lineDamageCost > 0 ? lineDamageCost : null,
      };

      await prisma.bookingLine.update({
        where: { id: line.id },
        data: updateData,
      });
    }

    // Update accessory returns if provided
    if (booking.accessories?.length) {
      await Promise.all(
        booking.accessories.map(accessory => {
          if (!(accessory.id in accessoryReturns)) return Promise.resolve();
          const qty = clampNumber(accessoryReturns[accessory.id], 0);
          return prisma.bookingAccessory.update({
            where: { id: accessory.id },
            data: {
              qtyReturned: qty,
            },
          });
        })
      );
    }

    const bookingUpdate: Record<string, unknown> = {
      totalDamageCost: totalDamageCost > 0 ? totalDamageCost : null,
    };

    if (allReturned) {
      bookingUpdate.status = 'RETURNED';
      bookingUpdate.returnedAt = new Date();
    }

    await prisma.booking.update({
      where: { id: params.id },
      data: bookingUpdate
    });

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

async function processPackageComponents({
  bookingId,
  line,
  componentReturns,
}: {
  bookingId: string;
  line: any;
  componentReturns: Record<string, ComponentReturnPayload>;
}) {
  const packageItems = line.package?.items || [];
  let packagesReturned = line.qty;
  let hasDamage = false;
  let damageCost = 0;
  let allComponentsReturned = true;

  for (const pkgItem of packageItems) {
    const product = pkgItem.product;
    if (!product?.id) continue;
    const key = componentKey(line.id, product.id);
    const state = componentReturns[key] || {};
    const expectedQty = (line.qty || 1) * pkgItem.qty;
    const qtyReturned = Math.min(expectedQty, clampNumber(state.qtyReturned, 0));
    const perPackageQty = pkgItem.qty || 1;

    const packagesForComponent = perPackageQty > 0 ? Math.floor(qtyReturned / perPackageQty) : 0;
    packagesReturned = Math.min(packagesReturned, packagesForComponent);

    if (qtyReturned < expectedQty) {
      allComponentsReturned = false;
    }

    if (state.isDamaged) {
      const damagedQty = Math.min(expectedQty, clampNumber(state.damagedQty, 0));
      if (damagedQty > 0) {
        hasDamage = true;
        const componentCost = clampNumber(state.damageCost, 0);
        damageCost += componentCost;
        await createDamageRecord({
          bookingId,
          bookingLineId: line.id,
          product: { id: product.id, type: product.type as ProductType },
          description: state.damageNotes,
          costCents: componentCost,
          damagedQty,
        });
      }
    }
  }

  return {
    qtyReturned: Math.min(line.qty, packagesReturned),
    damageCost,
    hasDamage,
    allComponentsReturned,
  };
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
