import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    // Mark the damage record as processed
    await prisma.damageRecord.update({
      where: { id },
      data: { isProcessed: true }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error processing damage record:', error);
    return NextResponse.json(
      { error: 'Failed to process damage record' },
      { status: 500 }
    );
  }
}