// lib/pricing.ts

/**
 * Optimized function to calculate days excluding Sundays
 */
export function daysExclSundays(pickupISO?: string | Date | null, returnISO?: string | Date | null) {
  if (!pickupISO || !returnISO) return 1;
  
  const start = new Date(pickupISO);
  const end = new Date(returnISO);
  
  // Reset to start of day to avoid time zone issues
  const startDate = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  
  if (startDate >= endDate) return 1;
  
  // Calculate total days
  const totalDays = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  
  if (totalDays <= 0) return 1;
  if (totalDays <= 7) {
    // For small ranges, use the original loop (more accurate)
    let n = 0;
    const current = new Date(startDate);
    while (current < endDate) {
      if (current.getDay() !== 0) n++; // skip Sunday
      current.setDate(current.getDate() + 1);
    }
    return Math.max(n, 1);
  }
  
  // For larger ranges, use mathematical calculation
  const fullWeeks = Math.floor(totalDays / 7);
  const remainingDays = totalDays % 7;
  
  // Each full week has 6 non-Sunday days
  let nonSundayDays = fullWeeks * 6;
  
  // Count non-Sunday days in the remaining partial week
  const startDay = startDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
  for (let i = 0; i < remainingDays; i++) {
    const dayOfWeek = (startDay + i) % 7;
    if (dayOfWeek !== 0) nonSundayDays++; // not Sunday
  }
  
  return Math.max(nonSundayDays, 1);
}

export function lineSubtotal(
  qty: number,
  basePrice: number | null | undefined,
  dealX?: number | null,
  dealPrice?: number | null
) {
  const unit = Number(basePrice ?? 0);
  if (!dealX || !dealPrice || qty < dealX) return unit * qty;
  const bundles = Math.floor(qty / dealX);
  const rest = qty % dealX;
  return bundles * Number(dealPrice) + rest * unit;
}

/**
 * Choose correct unit price (student vs normal) and apply deal math.
 */
export function computeLinePrice(opts: {
  qty: number;
  isStudent: boolean;
  product?: {
    defaultPrice: number | null;
    studentPrice?: number | null;
    dealX?: number | null;
    dealPrice?: number | null;
    studentDealPrice?: number | null;
  } | null;
  pkg?: {
    defaultPrice: number | null;
    studentPrice?: number | null;
    dealX?: number | null;
    dealPrice?: number | null;
    studentDealPrice?: number | null;
  } | null;
}) {
  const { qty, isStudent, product, pkg } = opts;
  const price = pkg
    ? (isStudent ? (pkg.studentPrice ?? pkg.defaultPrice) : pkg.defaultPrice)
    : (isStudent ? (product?.studentPrice ?? product?.defaultPrice ?? null) : (product?.defaultPrice ?? null));

  const dx = (pkg?.dealX ?? product?.dealX) ?? null;
  // Select correct deal price based on student status
  const dp = pkg
    ? (isStudent ? (pkg.studentDealPrice ?? pkg.dealPrice) : pkg.dealPrice)
    : (isStudent ? (product?.studentDealPrice ?? product?.dealPrice) : product?.dealPrice) ?? null;

  return lineSubtotal(qty, price, dx, dp);
}
