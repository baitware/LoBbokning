import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const committees = await prisma.committee.findMany({
      include: {
        section: true,
        _count: {
          select: { customers: true }
        }
      },
      orderBy: [
        { section: { name: 'asc' } },
        { name: 'asc' }
      ]
    })
    
    return NextResponse.json(committees)
  } catch (error) {
    console.error('Error fetching committees:', error)
    return NextResponse.json({ error: 'Failed to fetch committees' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description, email, sectionId, active = true } = body

    if (!name || !sectionId) {
      return NextResponse.json({ error: 'Name and section are required' }, { status: 400 })
    }

    const normalizedEmail = typeof email === 'string' && email.trim()
      ? email.trim().toLowerCase()
      : null

    const committee = await prisma.committee.create({
      data: {
        name,
        description,
        email: normalizedEmail,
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

    return NextResponse.json(committee, { status: 201 })
  } catch (error) {
    console.error('Error creating committee:', error)
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'Committee name already exists in this section or email already exists' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to create committee' }, { status: 500 })
  }
}
