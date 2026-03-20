import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const committee = await prisma.committee.findUnique({
      where: { id },
      include: {
        section: true,
        _count: {
          select: { customers: true }
        }
      }
    })

    if (!committee) {
      return NextResponse.json({ error: 'Committee not found' }, { status: 404 })
    }

    return NextResponse.json(committee)
  } catch (error) {
    console.error('Error fetching committee:', error)
    return NextResponse.json({ error: 'Failed to fetch committee' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json()
    const { name, description, email, sectionId, active } = body

    const committee = await prisma.committee.update({
      where: { id },
      data: {
        name,
        description,
        email,
        sectionId,
        active
      },
      include: {
        section: true,
        _count: {
          select: { customers: true }
        }
      }
    })

    return NextResponse.json(committee)
  } catch (error) {
    console.error('Error updating committee:', error)
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'Committee name already exists in this section or email already exists' }, { status: 409 })
    }
    if (error instanceof Error && 'code' in error && error.code === 'P2025') {
      return NextResponse.json({ error: 'Committee not found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to update committee' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.committee.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting committee:', error)
    if (error instanceof Error && 'code' in error && error.code === 'P2025') {
      return NextResponse.json({ error: 'Committee not found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to delete committee' }, { status: 500 })
  }
}