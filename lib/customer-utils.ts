// lib/customer-utils.ts
import { prisma } from './prisma';
import { daysExclSundays } from './pricing';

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
        // Use same formula as billing: days excluding Sundays
        const days = daysExclSundays(booking.pickupAt, booking.returnAt);

        for (const line of booking.lines) {
          const dailyLinePrice = computeLinePrice({
            qty: line.qty,
            isStudent: customer.isStudent,
            product: line.product || undefined,
            pkg: line.package || undefined
          });

          // Gaffatejp products are purchases, not rentals — no multi-day billing
          const isGaffatejp = line.product?.name?.toLowerCase().includes('gaffatejp');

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
 * Find or create customer by email
 */
export async function findOrCreateCustomer(email: string, name?: string, phone?: string, isStudent: boolean = false) {
  return await prisma.customer.upsert({
    where: { email },
    update: {
      name: name || undefined,
      phone: phone || undefined,
      isStudent: isStudent || undefined,
    },
    create: {
      email,
      name: name || email,
      phone: phone || null,
      isStudent,
    },
    include: {
      _count: {
        select: { bookings: true }
      }
    }
  });
}