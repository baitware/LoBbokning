import { prisma } from './prisma';

export async function checkBookingAvailability(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      lines: {
        include: {
          product: true,
          package: { include: { items: { include: { product: true } } } }
        }
      }
    }
  });
  if (!booking || !booking.pickupAt || !booking.returnAt) return { issues: [] };

  const issues: { label: string; need: number; have: number }[] = [];

  for (const l of booking.lines) {
    if (l.package) {
      for (const it of l.package.items) {
        const need = it.qty * l.qty;
        const p = it.product;
        if (!p) continue;
        if (p.type === 'COUNTED') {
          const have = p.qtyOnHand;
          if (have < need) issues.push({ label: `${l.package.name} → ${p.name}`, need, have });
        } else {
          // UNTRACKED — ignore
        }
      }
    } else if (l.product) {
      const p = l.product;
      if (p.type === 'COUNTED') {
        const have = p.qtyOnHand;
        if (have < l.qty) issues.push({ label: p.name, need: l.qty, have });
      } else {
        // UNTRACKED — ignore
      }
    }
  }
  return { issues };
}
