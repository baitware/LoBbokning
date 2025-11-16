'use client';

import useSWR from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';
import { DEFAULT_VALUES } from '@/lib/constants';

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
  available?: number | null;     // from catalog API (available for this booking window)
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

type UICustomer = { isStudent?: boolean };
type UIBooking = {
  id: string;
  pickupAt: string;
  returnAt: string;
  lines: UILine[];
  customer?: UICustomer | null;
};

type CatalogResponse = {
  categories: { id: string; slug: string; name: string }[];
  products: UIProduct[];
  packages: UIPackage[];
};

type CatalogTab = 'all' | 'sound' | 'lighting' | 'bild' | 'access' | 'packages';

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function EditableLinesClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();

  // booking + lines (with product/package pricing) — keep your existing endpoint
  const { data, mutate, isLoading } = useSWR(`/api/ui/bookings/${bookingId}`, fetcher);

  // catalog for adding new lines (auto-refresh for live stock updates)
  const { data: catalog, isLoading: isLoadingCatalog, mutate: mutateCatalog } =
  useSWR<CatalogResponse>(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`, fetcher, {
    refreshInterval: DEFAULT_VALUES.REFRESH_INTERVAL // Auto-refresh every 2 seconds for live stock updates
  });

  // student toggle broadcast from BookingMetaClient
  const [studentOverride, setStudentOverride] = useState<boolean | null>(null);
  const [dateOverride, setDateOverride] = useState<{ pickupDate: string; returnDate: string } | null>(null);
  const [paymentOverride, setPaymentOverride] = useState<'CARD' | 'INVOICE' | null>(null);
  
  useEffect(() => {
    const handleStudentChange = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      setStudentOverride(!!customEvent.detail);
    };
    
    const handleDateChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ pickupDate: string; returnDate: string }>;
      if (customEvent.detail && customEvent.detail.pickupDate && customEvent.detail.returnDate) {
        setDateOverride(customEvent.detail);
      }
    };

    const handlePaymentChange = (e: Event) => {
      const customEvent = e as CustomEvent<'CARD' | 'INVOICE'>;
      setPaymentOverride(customEvent.detail);
    };
    
    window.addEventListener('booking-student-changed', handleStudentChange);
    window.addEventListener('booking-dates-changed', handleDateChange);
    window.addEventListener('booking-payment-changed', handlePaymentChange);
    
    return () => {
      window.removeEventListener('booking-student-changed', handleStudentChange);
      window.removeEventListener('booking-dates-changed', handleDateChange);
      window.removeEventListener('booking-payment-changed', handlePaymentChange);
    };
  }, []);
  const isStudent = studentOverride ?? !!data?.booking?.customer?.isStudent;

  // state for line ops
  const [err, setErr] = useState<string | null>(null);
  const [busyLine, setBusyLine] = useState<string | null>(null); // line id during update/delete

  // derived
  const booking: UIBooking | undefined = data?.booking;
  const lines: UILine[] = booking?.lines || [];
  
  // Use date override from BookingMetaClient if available, otherwise use booking dates
  const effectivePickupAt = dateOverride?.pickupDate ? `${dateOverride.pickupDate}T12:00:00.000Z` : booking?.pickupAt;
  const effectiveReturnAt = dateOverride?.returnDate ? `${dateOverride.returnDate}T12:00:00.000Z` : booking?.returnAt;
  
  const days = useMemo(() => daysExclSundays(effectivePickupAt, effectiveReturnAt), [effectivePickupAt, effectiveReturnAt]);

  const total = useMemo(() => {
    return (lines || []).reduce((sum: number, l: UILine) => {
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
  }, [lines, days, isStudent]);

  // actions
  const updateQty = useCallback(async (lineId: string, qty: number) => {
    setErr(null);
    if (!Number.isFinite(qty) || qty < 1) {
      setErr('Quantity must be at least 1.');
      return;
    }
    setBusyLine(lineId);
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lineId, qty }),
    });
    setBusyLine(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(
        `(${res.status}) ${j?.error ?? 'Failed to update qty'}${j?.detail ? `: ${j.detail}` : ''}`,
      );
      return;
    }
    await mutate();
    router.refresh();
  }, [bookingId, mutate, router]);

  const remove = useCallback(async (lineId: string) => {
    setErr(null);
    setBusyLine(lineId);
    const res = await fetch(
      `/api/bookings/${bookingId}/lines?lineId=${encodeURIComponent(lineId)}`,
      { method: 'DELETE' },
    );
    setBusyLine(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(
        `(${res.status}) ${j?.error ?? 'Failed to remove line'}${j?.detail ? `: ${j.detail}` : ''}`,
      );
      return;
    }
    await mutate();
    router.refresh();
  }, [bookingId, mutate, router]);

  async function addProduct(productId: string) {
    setErr(null);
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, qty: 1 }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error ?? 'Failed to add item'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    await mutate();
    router.refresh();
  }

  async function addPackage(packageId: string) {
    setErr(null);
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId, qty: 1 }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error ?? 'Failed to add package'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    await mutate();
    router.refresh();
  }

  // -------------------- UI --------------------
  return (
    <>
      {/* ITEMS BOX (clean) */}
      <section className="bg-white rounded-xl shadow p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Items</h2>
        </div>

        {err && (
          <div className="p-2 rounded border border-red-200 bg-red-50 text-red-700 text-sm">
            {err}
          </div>
        )}

        {/* Loading state */}
        {isLoading && <div className="p-3 text-sm text-gray-500">Loading items…</div>}

        {/* Existing lines */}
        {!isLoading && (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2">Item</th>
                  <th className="w-24">Qty</th>
                  <th>SKU</th>
                  <th>Price</th>
                  <th className="w-px"></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const price =
                    computeLinePrice({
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
                    <tr key={l.id} className="border-b">
                      <td className="py-2">{l.product?.name || l.package?.name || l.rawLabel}</td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          value={l.qty}
                          onChange={(e) => updateQty(l.id, Number(e.target.value || '1'))}
                          className="border rounded px-2 py-1 w-20"
                          disabled={busyLine === l.id}
                        />
                      </td>
                      <td>{l.product?.sku || l.package?.sku || '—'}</td>
                      <td>{price}</td>
                      <td className="text-right">
                        <ConfirmButton confirmText="Remove this line?" onConfirm={() => remove(l.id)}>
                          <span
                            className={`text-xs px-2 py-1 cursor-pointer ${
                              busyLine === l.id ? 'text-gray-400' : 'text-red-600 hover:underline'
                            }`}
                          >
                            {busyLine === l.id ? 'Working…' : 'Remove'}
                          </span>
                        </ConfirmButton>
                      </td>
                    </tr>
                  );
                })}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-gray-500">
                      No items yet.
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
            {paymentOverride === 'CARD' && (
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

type CatalogSectionProps = {
  isStudent: boolean;
  bookingId: string;
  catalog?: CatalogResponse;
  loading: boolean;
  onAddProduct: (productId: string) => Promise<void>;
  onAddPackage: (packageId: string) => Promise<void>;
};

function CatalogSection({
  isStudent,
  bookingId,
  catalog,
  loading,
  onAddProduct,
  onAddPackage,
}: CatalogSectionProps) {
  const [tab, setTab] = useState<CatalogTab>('all');
  const [search, setSearch] = useState('');

  const categories = catalog?.categories || [];
  const products = catalog?.products || [];
  const packages = catalog?.packages || [];

  const filteredProducts = useMemo(() => {
    let base = products;
    if (tab !== 'all' && tab !== 'packages') {
      const slugMap: Record<string, string> = {
        sound: 'sound',
        lighting: 'lighting',
        bild: 'bild',
        access: 'access',
      };

      const targetSlug = slugMap[tab];
      if (targetSlug) {
        base = products.filter((p) => (p.category?.slug ?? 'uncategorized') === targetSlug);
      }
    }

    const query = search.trim().toLowerCase();
    if (!query) return base;

    return base.filter((p) => {
      const name = (p.name || '').toLowerCase();
      const sku = (p.sku || '').toLowerCase();
      const category = p.category?.name?.toLowerCase() || '';
      return name.includes(query) || sku.includes(query) || category.includes(query);
    });
  }, [tab, products, search]);

  const filteredPackages = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return packages;

    return packages.filter((pkg) => {
      const name = (pkg.name || '').toLowerCase();
      const sku = (pkg.sku || '').toLowerCase();
      return name.includes(query) || sku.includes(query);
    });
  }, [packages, search]);

  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-3 mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-bold">Catalog</h2>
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
        <div className="ml-auto w-full sm:w-60">
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'packages' ? 'Search packages…' : 'Search by name, SKU, or category…'
              }
              className="w-full rounded border px-3 py-2 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-2 text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            )}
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
              {filteredPackages.map((pk) => {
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
