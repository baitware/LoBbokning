import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const sections = await prisma.section.findMany({
      include: {
        committees: {
          where: { active: true },
          orderBy: { name: 'asc' }
        },
        _count: {
          select: {
            customers: true,
            committees: true
          }
        }
      },
      orderBy: { name: 'asc' }
    })
    
    return NextResponse.json(sections)
  } catch (error) {
    console.error('Error fetching sections:', error)
    return NextResponse.json({ error: 'Failed to fetch sections' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description, active = true } = body

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const section = await prisma.section.create({
      data: {
        name,
        description,
        active
      },
      include: {
        committees: true,
        _count: {
          select: {
            customers: true,
            committees: true
          }
        }
      }
    })

    return NextResponse.json(section, { status: 201 })
  } catch (error) {
    console.error('Error creating section:', error)
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'Section name already exists' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to create section' }, { status: 500 })
  }
}