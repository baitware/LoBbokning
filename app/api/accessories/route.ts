export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export interface AccessoryVariant {
  color: string;
  label: string;
  colorCode: string;
}

export interface AccessoryTypeRow {
  id: string;
  name: string;
  variants: AccessoryVariant[] | null;
  sortOrder: number;
}

// GET /api/accessories — list active accessory types with parsed variants
export async function GET() {
  const rows = await prisma.accessoryType.findMany({
    where: { active: true },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true, variants: true, sortOrder: true },
  });

  const accessories: AccessoryTypeRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    sortOrder: r.sortOrder,
    variants: r.variants ? (JSON.parse(r.variants) as AccessoryVariant[]) : null,
  }));

  return NextResponse.json({ accessories });
}
