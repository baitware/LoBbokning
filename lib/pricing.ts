// lib/pricing.ts
export function daysExclSundays(pickupISO?: string | Date | null, returnISO?: string | Date | null) {
  if (!pickupISO || !returnISO) return 1;
  const s = new Date(pickupISO);
  const e = new Date(returnISO);
  const s0 = new Date(s.getFullYear(), s.getMonth(), s.getDate());
  const e0 = new Date(e.getFullYear(), e.getMonth(), e.getDate());
  let n = 0;
  for (let d = new Date(s0); d < e0; d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== 0) n++; // skip Sunday
  }
  return Math.max(n, 1);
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
  } | null;
  pkg?: {
    defaultPrice: number | null;
    studentPrice?: number | null;
    dealX?: number | null;
    dealPrice?: number | null;
  } | null;
}) {
  const { qty, isStudent, product, pkg } = opts;
  const price = pkg
    ? (isStudent ? (pkg.studentPrice ?? pkg.defaultPrice) : pkg.defaultPrice)
    : (isStudent ? (product?.studentPrice ?? product?.defaultPrice ?? null) : (product?.defaultPrice ?? null));

  const dx = (pkg?.dealX ?? product?.dealX) ?? null;
  const dp = (pkg?.dealPrice ?? product?.dealPrice) ?? null;

  return lineSubtotal(qty, price, dx, dp);
}
