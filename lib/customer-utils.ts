// lib/customer-utils.ts
import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Update customer statistics after booking changes
 */
export async function updateCustomerStats(customerId: string) {
  try {
    // Get all bookings for this customer to calculate stats
    const bookings = await prisma.booking.findMany({
      where: { 
        customerId,
        status: { in: ['APPROVED', 'OUT', 'RETURNED'] } // Only count completed bookings
      },
      select: {
        id: true,
        createdAt: true,
        pickupAt: true,
        returnAt: true,
        lines: {
          include: {
            product: { select: { name: true, defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true } },
            package: { select: { defaultPrice: true, studentPrice: true, dealX: true, dealPrice: true, studentDealPrice: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const totalBookings = bookings.length;
    const lastBookingAt = bookings.length > 0 ? bookings[0].createdAt : null;

    // Calculate total revenue based on actual booking costs (excluding deposits)
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { isStudent: true }
    });

    let totalRevenue = 0;
    if (customer) {
      const { computeLinePrice } = await import('./pricing');
      
      for (const booking of bookings) {
        // Calculate number of rental days
        const days = booking.pickupAt && booking.returnAt 
          ? Math.max(1, Math.ceil((new Date(booking.returnAt).getTime() - new Date(booking.pickupAt).getTime()) / (1000 * 60 * 60 * 24)))
          : 1;

        for (const line of booking.lines) {
          // Calculate line price per day
          const dailyLinePrice = computeLinePrice({
            qty: line.qty,
            isStudent: customer.isStudent,
            product: line.product || undefined,
            pkg: line.package || undefined
          });
          
          // Check if this is a gaffatejp product (purchase, not rental)
          const isGaffatejp = line.product?.name?.toLowerCase().includes('gaffatejp');
          
          // For gaffatejp products: no multi-day billing (purchase price)
          // For other products: multiply by rental days for total cost
          totalRevenue += isGaffatejp ? dailyLinePrice : dailyLinePrice * days;
        }
      }
    }

    // Update customer statistics
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        totalBookings,
        totalRevenue: Math.round(totalRevenue * 100), // Convert to cents
        lastBookingAt
      }
    });

    return { totalBookings, totalRevenue, lastBookingAt };
  } catch (error) {
    console.error('Error updating customer stats:', error);
    return null;
  }
}

/**
 * Update all customer statistics
 */
export async function updateAllCustomerStats() {
  try {
    // Get all customers who have bookings
    const customers = await prisma.customer.findMany({
      where: {
        bookings: {
          some: {}
        }
      },
      select: { id: true }
    });

    // Update stats for each customer
    for (const customer of customers) {
      await updateCustomerStats(customer.id);
    }

    return { updated: customers.length };
  } catch (error) {
    console.error('Error updating all customer stats:', error);
    return null;
  }
}

/**
 * Normalize email casing/whitespace
 */
function normalizeEmail(email?: string | null) {
  if (!email) return null;
  const trimmed = email.trim();
  return trimmed ? trimmed.toLowerCase() : null;
}

async function lookupCommitteeByEmail(email: string | null) {
  if (!email) return null;
  const normalized = normalizeEmail(email);
  const primary = normalized
    ? await prisma.committee.findFirst({
        where: {
          active: true,
          email: normalized,
        },
        select: {
          id: true,
          sectionId: true,
        },
      })
    : null;

  if (primary) return primary;

  if (normalized && normalized !== email) {
    return prisma.committee.findFirst({
      where: {
        active: true,
        email,
      },
      select: {
        id: true,
        sectionId: true,
      },
    });
  }

  return null;
}

const customerInclude = {
  _count: {
    select: { bookings: true },
  },
} as const;

/**
 * Find or create customer by email, auto-assigning committees/sections when emails match
 */
export async function findOrCreateCustomer(
  email: string,
  name?: string,
  phone?: string | null,
  isStudent?: boolean,
) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    throw new Error('Email is required to create or find a customer');
  }

  let existing = await prisma.customer.findFirst({
    where: {
      email: normalizedEmail,
    },
    include: customerInclude,
  });

  if (!existing && normalizedEmail !== email) {
    existing = await prisma.customer.findFirst({
      where: { email },
      include: customerInclude,
    });
  }

  const cleanedName = name?.trim() || undefined;
  const cleanedPhone = typeof phone === 'string' ? phone.trim() : '';

  if (existing) {
    const updates: Prisma.CustomerUpdateInput = {};

    if (existing.email !== normalizedEmail) {
      updates.email = normalizedEmail;
    }
    if (cleanedName && cleanedName !== existing.name) {
      updates.name = cleanedName;
    }
    if (cleanedPhone && cleanedPhone !== existing.phone) {
      updates.phone = cleanedPhone;
    }
    if (typeof isStudent === 'boolean' && isStudent !== existing.isStudent) {
      updates.isStudent = isStudent;
    }

    if ((!existing.committeeId || !existing.sectionId)) {
      const assignment = await lookupCommitteeByEmail(normalizedEmail);
      if (assignment) {
        if (!existing.committeeId) {
          updates.committee = { connect: { id: assignment.id } };
        }
        if (!existing.sectionId && assignment.sectionId) {
          updates.section = { connect: { id: assignment.sectionId } };
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      return existing;
    }

    return prisma.customer.update({
      where: { id: existing.id },
      data: updates,
      include: customerInclude,
    });
  }

  const assignment = await lookupCommitteeByEmail(normalizedEmail);
  const createData: Prisma.CustomerCreateInput = {
    email: normalizedEmail,
    name: cleanedName || normalizedEmail,
    phone: cleanedPhone || null,
    isStudent: isStudent ?? false,
  };

  if (assignment) {
    createData.committee = { connect: { id: assignment.id } };
    if (assignment.sectionId) {
      createData.section = { connect: { id: assignment.sectionId } };
    }
  }

  return prisma.customer.create({
    data: createData,
    include: customerInclude,
  });
}
