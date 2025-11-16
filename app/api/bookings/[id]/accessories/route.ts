import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAccessoryDisplayName, getAccessoryVariantLabel, normalizeAccessoryId } from '@/lib/accessories';

function sanitizeQty(value: unknown, fallback = 0) {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return fallback;
  return Math.max(0, Math.round(num));
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { accessoryId, variant, qty } = await request.json();
    const normalizedId = normalizeAccessoryId(accessoryId);
    if (!normalizedId) {
      return NextResponse.json({ error: 'Accessory ID is required' }, { status: 400 });
    }

    const normalizedVariant = variant ? variant.trim().toLowerCase() : null;
    const quantity = sanitizeQty(qty, 1);
    if (quantity === 0) {
      return NextResponse.json({ error: 'Quantity must be greater than 0' }, { status: 400 });
    }

    const accessoryName = getAccessoryDisplayName(normalizedId);
    const existing = await prisma.bookingAccessory.findFirst({
      where: { bookingId: params.id, accessoryId: normalizedId, variant: normalizedVariant },
    });

    const payload = {
      name: normalizedVariant
        ? `${accessoryName} (${getAccessoryVariantLabel(normalizedId, normalizedVariant) || normalizedVariant})`
        : accessoryName,
      qty: quantity,
      accessoryId: normalizedId,
      variant: normalizedVariant,
    };

    const record = existing
      ? await prisma.bookingAccessory.update({
          where: { id: existing.id },
          data: payload,
        })
      : await prisma.bookingAccessory.create({
          data: {
            ...payload,
            bookingId: params.id,
            qtyPicked: 0,
            qtyReturned: 0,
          },
        });

    return NextResponse.json({ accessory: record });
  } catch (error) {
    console.error('Failed to add accessory', error);
    return NextResponse.json({ error: 'Failed to add accessory' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { accessoryId, accessoryRecordId, qty, qtyPicked, variant } = await request.json();
    const id = accessoryRecordId || accessoryId;
    if (!id) {
      return NextResponse.json({ error: 'Accessory record ID required' }, { status: 400 });
    }

    const record = await prisma.bookingAccessory.findUnique({ where: { id } });
    if (!record || record.bookingId !== params.id) {
      return NextResponse.json({ error: 'Accessory not found' }, { status: 404 });
    }

    const updateData: Record<string, any> = {};
    if (qty !== undefined) updateData.qty = sanitizeQty(qty);
    if (qtyPicked !== undefined) updateData.qtyPicked = sanitizeQty(qtyPicked);
    if (variant !== undefined) {
      const normalizedVariant = variant ? variant.trim().toLowerCase() : null;
      updateData.variant = normalizedVariant;
      if (normalizedVariant) {
        const defName = getAccessoryDisplayName(record.accessoryId);
        updateData.name = defName
          ? `${defName} (${getAccessoryVariantLabel(record.accessoryId, normalizedVariant) || normalizedVariant})`
          : record.name;
      } else {
        updateData.name = getAccessoryDisplayName(record.accessoryId);
      }
    }

    const accessory = await prisma.bookingAccessory.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ accessory });
  } catch (error) {
    console.error('Failed to update accessory', error);
    return NextResponse.json({ error: 'Failed to update accessory' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(request.url);
    const accessoryId = searchParams.get('id');
    if (!accessoryId) {
      return NextResponse.json({ error: 'Accessory ID required' }, { status: 400 });
    }

    const record = await prisma.bookingAccessory.findUnique({ where: { id: accessoryId } });
    if (!record || record.bookingId !== params.id) {
      return NextResponse.json({ error: 'Accessory not found' }, { status: 404 });
    }

    await prisma.bookingAccessory.delete({
      where: { id: accessoryId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete accessory', error);
    return NextResponse.json({ error: 'Failed to delete accessory' }, { status: 500 });
  }
}
