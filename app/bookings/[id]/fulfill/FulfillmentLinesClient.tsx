 'use client';
import useSWR, { mutate } from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';

type UIProduct = {
  id: string;
  name: string;
  sku: string;
  type: 'UNTRACKED' | 'COUNTED' | string;
  defaultPrice?: number | null;
  studentPrice?: number | null;
  dealX?: number | null;
  dealPrice?: number | null;
  studentDealPrice?: number | null;
  qtyOnHand?: number | null;
  available?: number | null;
  storageUnit?: string | null;
  category?: { id: string; slug: string; name: string } | null;
};

type UIPackageItem = { qty: number; product: UIProduct };
type UIPackage = {
  id: string;
  name: string;
  sku: string | null;
  defaultPrice?: number | null;
  studentPrice?: number | null;
  dealX?: number | null;
  dealPrice?: number | null;
  studentDealPrice?: number | null;
  items: UIPackageItem[];
};

type UILine = {
  id: string;
  qty: number;
  rawLabel?: string | null;
  product?: UIProduct | null;
  package?: UIPackage | null;
};

type UICustomer = { isStudent?: boolean; name?: string | null; email?: string | null; phone?: string | null };
type UIBooking = {
  id: string;
  pickupAt: string;
  returnAt: string;
  lines: UILine[];
  customer?: UICustomer | null;
  paymentMethod?: 'CARD' | 'INVOICE' | null;
};

type CatalogResponse = {
  categories: { id: string; slug: string; name: string }[];
  products: UIProduct[];
  packages: UIPackage[];
};

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function FulfillmentLinesClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();

  // Fetch booking data
  const { data, isLoading } = useSWR(`/api/ui/fulfillment/${bookingId}`, fetcher);

  // Fetch catalog with live availability
  const { data: catalog, isLoading: isLoadingCatalog } = useSWR<CatalogResponse>(
    `/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`,
    fetcher,
    { refreshInterval: 2000 } // Refresh every 2 seconds for live stock updates
  );

  // Student toggle broadcast from BookingMetaClient
  const [studentOverride, setStudentOverride] = useState<boolean | null>(null);
  const [paymentOverride, setPaymentOverride] = useState<'CARD' | 'INVOICE' | null>(null);
  
  useEffect(() => {
    const handleStudentChange = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      setStudentOverride(!!customEvent.detail);
    };

    const handlePaymentChange = (e: Event) => {
      const customEvent = e as CustomEvent<'CARD' | 'INVOICE'>;
      setPaymentOverride(customEvent.detail);
    };
    
    window.addEventListener('booking-student-changed', handleStudentChange);
    window.addEventListener('booking-payment-changed', handlePaymentChange);
    
    return () => {
      window.removeEventListener('booking-student-changed', handleStudentChange);
      window.removeEventListener('booking-payment-changed', handlePaymentChange);
    };
  }, []);

  // State
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | false>(false);

  // Derived data
  const booking: UIBooking | undefined = data?.booking;
  const lines: UILine[] = booking?.lines || [];
  
  // Use studentOverride first, then booking data, with proper initialization
  const isStudent = studentOverride !== null 
    ? studentOverride 
    : !!booking?.customer?.isStudent;

  const days = daysExclSundays(booking?.pickupAt, booking?.returnAt);

  const total = lines.reduce((sum: number, l: UILine) => {
    const v = computeLinePrice({
      qty: l.qty,
      isStudent,
      product: l.product
        ? {
            defaultPrice: l.product.defaultPrice ?? null,
            studentPrice: l.product.studentPrice ?? null,
            dealX: l.product.dealX ?? null,
            dealPrice: l.product.dealPrice ?? null,
            studentDealPrice: l.product.studentDealPrice ?? null,
          }
        : undefined,
      pkg: l.package
        ? {
            defaultPrice: l.package.defaultPrice ?? null,
            studentPrice: l.package.studentPrice ?? null,
            dealX: l.package.dealX ?? null,
            dealPrice: l.package.dealPrice ?? null,
            studentDealPrice: l.package.studentDealPrice ?? null,
          }
        : undefined,
    });
    
    // Check if this is a gaffatejp product (purchase, not rental)
    const isGaffatejp = l.product?.name?.toLowerCase().includes('gaffatejp');
    
    // For gaffatejp products: no multi-day billing (purchase price)
    // For other products: multiply by number of days (rental price)
    return sum + (isGaffatejp ? v : v * days);
  }, 0);

  // Actions
  async function addProduct(productId: string) {
    setErr(null);
    setBusy('add');
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, qty: 1 }),
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error || 'Failed to add item'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    await mutate(`/api/ui/fulfillment/${bookingId}`);
    await mutate(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`);
    router.refresh();
  }

  async function addPackage(packageId: string) {
    setErr(null);
    setBusy('add');
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId, qty: 1 }),
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error || 'Failed to add package'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    await mutate(`/api/ui/fulfillment/${bookingId}`);
    await mutate(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`);
    router.refresh();
  }

  async function setQty(id: string, qty: number) {
    setErr(null);
    if (qty < 1) return;
    setBusy(id);
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lineId: id, qty }),
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error || 'Failed'}`);
      return;
    }
    await mutate(`/api/ui/fulfillment/${bookingId}`);
    await mutate(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`);
    router.refresh();
  }

  async function remove(id: string) {
    setErr(null);
    setBusy(id);
    const res = await fetch(`/api/bookings/${bookingId}/lines?lineId=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error || 'Failed'}`);
      return;
    }
    await mutate(`/api/ui/fulfillment/${bookingId}`);
    await mutate(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`);
    router.refresh();
  }

  return (
    <>
      {/* ITEMS BOX */}
      <section className="bg-white rounded-xl shadow p-4 space-y-3">
        <h2 className="font-bold">Items for pickup</h2>

        {err && <div className="p-2 text-sm bg-red-50 border border-red-200 text-red-700 rounded">{err}</div>}
        {isLoading && <div className="p-2 text-sm text-gray-500">Loading…</div>}

        {!isLoading && (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2">Item</th>
                  <th>Storage</th>
                  <th>SKU</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th className="w-px"></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const price = computeLinePrice({
                    qty: 1,
                    isStudent,
                    product: l.product
                      ? {
                          defaultPrice: l.product.defaultPrice ?? null,
                          studentPrice: l.product.studentPrice ?? null,
                          dealX: l.product.dealX ?? null,
                          dealPrice: l.product.dealPrice ?? null,
                          studentDealPrice: l.product.studentDealPrice ?? null,
                        }
                      : undefined,
                    pkg: l.package
                      ? {
                          defaultPrice: l.package.defaultPrice ?? null,
                          studentPrice: l.package.studentPrice ?? null,
                          dealX: l.package.dealX ?? null,
                          dealPrice: l.package.dealPrice ?? null,
                          studentDealPrice: l.package.studentDealPrice ?? null,
                        }
                      : undefined,
                  }) || '—';

                  return (
                    <tr key={l.id} className="border-b align-top">
                      <td className="py-2">
                        {l.package ? (
                          <div>
                            <div className="font-medium">{l.package.name} (Package)</div>
                            <ul className="text-xs text-gray-600 list-disc ml-5">
                              {l.package.items.map((pi, i) => (
                                <li key={i}>
                                  {pi.product.name} × {pi.qty}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <div>{l.product?.name || l.rawLabel}</div>
                        )}
                      </td>
                      <td>{l.product?.storageUnit || (l.package ? '—' : '—')}</td>
                      <td>{l.product?.sku || l.package?.sku || '—'}</td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          value={l.qty}
                          disabled={busy === l.id}
                          onChange={(e) => setQty(l.id, Number(e.target.value || '1'))}
                          className="border rounded px-2 py-1 w-20"
                        />
                      </td>
                      <td>{price}</td>
                      <td className="text-right">
                        <ConfirmButton confirmText="Remove this line?" onConfirm={() => remove(l.id)}>
                          <span
                            className={`text-xs px-2 py-1 cursor-pointer ${
                              busy === l.id ? 'text-gray-400' : 'text-red-600 hover:underline'
                            }`}
                          >
                            {busy === l.id ? 'Working…' : 'Remove'}
                          </span>
                        </ConfirmButton>
                      </td>
                    </tr>
                  );
                })}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-gray-500">
                      No items.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer total */}
        {!isLoading && booking && (
          <div className="space-y-2">
            <div className="flex justify-end text-sm text-gray-700">
              <div>
                Days billed: <span className="font-medium">{days}</span> • Total:{' '}
                <span className="font-semibold">{total}</span>
              </div>
            </div>
            {(paymentOverride === 'CARD' || booking.paymentMethod === 'CARD') && (
              <div className="flex justify-end text-sm text-blue-600">
                <div>
                  Deposit (1 day cost): <span className="font-semibold">{(() => {
                    // Calculate one-day total for deposit (1 day instead of full rental period)
                    const useStudent = studentOverride !== null ? studentOverride : isStudent;
                    
                    const depositTotal = lines.reduce((sum: number, l: UILine) => {
                      const v = computeLinePrice({
                        qty: l.qty,
                        isStudent: useStudent,
                        product: l.product
                          ? {
                              defaultPrice: l.product.defaultPrice ?? null,
                              studentPrice: l.product.studentPrice ?? null,
                              dealX: l.product.dealX ?? null,
                              dealPrice: l.product.dealPrice ?? null,
                              studentDealPrice: l.product.studentDealPrice ?? null,
                            }
                          : undefined,
                        pkg: l.package
                          ? {
                              defaultPrice: l.package.defaultPrice ?? null,
                              studentPrice: l.package.studentPrice ?? null,
                              dealX: l.package.dealX ?? null,
                              dealPrice: l.package.dealPrice ?? null,
                              studentDealPrice: l.package.studentDealPrice ?? null,
                            }
                          : undefined,
                      });
                      return sum + v;
                    }, 0); // For deposit, only charge for 1 day (not multiplied by days)
                    
                    return depositTotal;
                  })()}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* CATALOG (separate section) */}
      <CatalogSection
        isStudent={isStudent}
        bookingId={bookingId}
        catalog={catalog}
        loading={isLoadingCatalog}
        onAddProduct={addProduct}
        onAddPackage={addPackage}
      />
    </>
  );
}

/* ---------------- Catalog Section ---------------- */

function CatalogSection({
  isStudent,
  bookingId,
  catalog,
  loading,
  onAddProduct,
  onAddPackage,
}: {
  isStudent: boolean;
  bookingId: string;
  catalog?: CatalogResponse;
  loading: boolean;
  onAddProduct: (productId: string) => Promise<void>;
  onAddPackage: (packageId: string) => Promise<void>;
}) {
  const [tab, setTab] = useState<'all' | 'sound' | 'lighting' | 'bild' | 'access' | 'packages'>('all');
  const [q, setQ] = useState('');

  const categories = catalog?.categories || [];
  const products = catalog?.products || [];
  const packages = catalog?.packages || [];

  const filteredProducts = useMemo(() => {
    let base = products;
    if (tab !== 'all' && tab !== 'packages') {
      const mapSlug: Record<'sound' | 'lighting' | 'bild' | 'access', string> = {
        sound: 'sound',
        lighting: 'lighting',
        bild: 'bild',
        access: 'access',
      };
      const want = mapSlug[tab as 'sound' | 'lighting' | 'bild' | 'access'];
      if (want) {
        base = products.filter((p) => (p.category?.slug ?? 'uncategorized') === want);
      }
    }
    if (tab === 'packages') return [];
    
    // Apply search filter
    const qNorm = q.trim().toLowerCase();
    if (!qNorm) return base;
    return base.filter((p) => {
      const name = (p.name || '').toLowerCase();
      const sku = (p.sku || '').toLowerCase();
      return name.includes(qNorm) || sku.includes(qNorm);
    });
  }, [tab, products, q]);

  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-bold">Catalog</h2>
        <div className="flex gap-2 items-center">
          <div className="relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or SKU…"
              className="border rounded px-3 py-1.5 text-sm w-64 pr-8"
            />
            {q && (
              <button
                onClick={() => setQ('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm"
                title="Clear"
              >
                ✕
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {(['all', 'sound', 'lighting', 'bild', 'access', 'packages'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded border text-sm ${
                  tab === k ? 'bg-blue-600 text-white' : 'bg-white'
                }`}
              >
                {k === 'all'
                  ? 'All'
                  : k === 'sound'
                  ? 'Sound'
                  : k === 'lighting'
                  ? 'Lighting'
                  : k === 'bild'
                  ? 'Bild'
                  : k === 'access'
                  ? 'Accessories'
                  : 'Packages'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && <div className="p-3 text-sm text-gray-500">Loading catalog…</div>}

      {!loading && tab !== 'packages' && (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="py-2">Name</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Storage</th>
                <th className="w-px"></th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => {
                const unitPrice = computeLinePrice({
                  qty: 1,
                  isStudent,
                  product: {
                    defaultPrice: p.defaultPrice ?? null,
                    studentPrice: p.studentPrice ?? null,
                    dealX: p.dealX ?? null,
                    dealPrice: p.dealPrice ?? null,
                    studentDealPrice: p.studentDealPrice ?? null,
                  },
                });
                const total = p.qtyOnHand ?? 0;
                const avail = Math.max(p.available ?? total, 0);
                
                // Disable adding if: 
                // - Product is COUNTED type AND has 0 total stock (never had stock)
                // - OR product is COUNTED and has 0 available (out of stock)
                const hasNoStock = p.type === 'COUNTED' && total === 0;
                const outOfStock = p.type === 'COUNTED' && total > 0 && avail <= 0;
                const cannotAdd = hasNoStock || outOfStock;
                
                return (
                  <tr key={p.id} className="border-b">
                    <td className="py-2">{p.name}</td>
                    <td>{unitPrice ?? '—'}</td>
                    <td>
                      {p.type === 'COUNTED' ? `${avail}/${total}` : '—'}
                    </td>
                    <td>{p.storageUnit || '—'}</td>
                    <td className="text-right">
                      <button
                        className={`text-xs px-2 py-1 border rounded ${cannotAdd ? 'opacity-50 cursor-not-allowed' : 'hover:bg-blue-50'}`}
                        onClick={() => onAddProduct(p.id)}
                        disabled={cannotAdd}
                        title={hasNoStock ? 'No stock configured' : outOfStock ? 'Out of stock' : 'Add'}
                      >
                        Add
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-500">
                    No products.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'packages' && (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="py-2">Package</th>
                <th>Price</th>
                <th>Includes</th>
                <th className="w-px"></th>
              </tr>
            </thead>
            <tbody>
              {packages.map((pk) => {
                const unitPrice = computeLinePrice({
                  qty: 1,
                  isStudent,
                  pkg: {
                    defaultPrice: pk.defaultPrice ?? null,
                    studentPrice: pk.studentPrice ?? null,
                    dealX: pk.dealX ?? null,
                    dealPrice: pk.dealPrice ?? null,
                    studentDealPrice: pk.studentDealPrice ?? null,
                  },
                });
                
                // Check if any item in package has insufficient stock
                const hasStockIssue = pk.items.some((it) => {
                  if (it.product.type !== 'COUNTED') return false;
                  const total = it.product.qtyOnHand ?? 0;
                  const avail = Math.max(it.product.available ?? total, 0);
                  return total === 0 || avail < it.qty;
                });
                
                return (
                  <tr key={pk.id} className="border-b align-top">
                    <td className="py-2">{pk.name}</td>
                    <td>{unitPrice ?? '—'}</td>
                    <td>
                      <ul className="list-disc ml-5">
                        {pk.items.map((it, i) => {
                          const total = it.product.qtyOnHand ?? 0;
                          const avail = Math.max(it.product.available ?? total, 0);
                          const insufficient = it.product.type === 'COUNTED' && (total === 0 || avail < it.qty);
                          return (
                            <li key={i} className={insufficient ? 'text-red-600' : ''}>
                              {it.product.name} × {it.qty}
                              {insufficient && ' ⚠️'}
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                    <td className="text-right">
                      <button
                        className={`text-xs px-2 py-1 border rounded ${hasStockIssue ? 'opacity-50 cursor-not-allowed' : 'hover:bg-blue-50'}`}
                        onClick={() => onAddPackage(pk.id)}
                        disabled={hasStockIssue}
                        title={hasStockIssue ? 'Insufficient stock for package items' : 'Add'}
                      >
                        Add
                      </button>
                    </td>
                  </tr>
                );
              })}
              {packages.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-gray-500">
                    No packages.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
