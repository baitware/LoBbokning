'use client';

import useSWR from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';
import { DEFAULT_VALUES } from '@/lib/constants';

type UIProduct = {
  id: string;
  name: string;
  sku: string;
  type: 'UNTRACKED' | 'COUNTED' | string;
  isPurchase?: boolean | null;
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

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function EditableLinesClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();

  // booking + lines (with product/package pricing) — keep your existing endpoint
  const { data, mutate, isLoading } = useSWR(`/api/ui/bookings/${bookingId}`, fetcher);

  // catalog for adding new lines (auto-refresh for live stock updates)
  const { data: catalog, isLoading: isLoadingCatalog, mutate: mutateCatalog } =
  useSWR<CatalogResponse>(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`, fetcher, {
    refreshInterval: DEFAULT_VALUES.REFRESH_INTERVAL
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

  function linePrice(l: UILine, qty: number) {
    return computeLinePrice({
      qty,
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
  }

  const total = useMemo(() => {
    return (lines || []).reduce((sum: number, l: UILine) => {
      const v = linePrice(l, l.qty);
      const isPurchase = !!l.product?.isPurchase;
      return sum + (isPurchase ? v : v * days);
    }, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, days, isStudent]);

  const depositTotal = useMemo(() => {
    const useStudent = studentOverride !== null ? studentOverride : isStudent;
    return (lines || []).reduce((sum: number, l: UILine) => {
      return sum + computeLinePrice({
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
    }, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, isStudent, studentOverride]);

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
      {/* ITEMS BOX */}
      <section className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Items</h2>
        </div>

        <div className="p-4 space-y-3">
        {err && (
          <div className="flex gap-2 items-start p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            {err}
          </div>
        )}

        {/* Loading state */}
        {isLoading && <div className="py-3 text-sm text-gray-500">Loading items…</div>}

        {/* Existing lines */}
        {!isLoading && (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">Qty</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SKU</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit price</th>
                  <th className="w-px"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lines.map((l) => {
                  const price = linePrice(l, 1) || '—';

                  return (
                    <tr key={l.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-gray-900">{l.product?.name || l.package?.name || l.rawLabel}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={1}
                          value={l.qty}
                          onChange={(e) => updateQty(l.id, Number(e.target.value || '1'))}
                          className="w-16 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                          disabled={busyLine === l.id}
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-gray-500">{l.product?.sku || l.package?.sku || '—'}</td>
                      <td className="px-3 py-2 text-gray-700">{price}</td>
                      <td className="px-3 py-2 text-right">
                        <ConfirmButton confirmText="Remove this line?" onConfirm={() => remove(l.id)}>
                          <span
                            className={`text-xs cursor-pointer ${
                              busyLine === l.id ? 'text-gray-400' : 'text-red-600 hover:text-red-800'
                            }`}
                          >
                            {busyLine === l.id ? '…' : 'Remove'}
                          </span>
                        </ConfirmButton>
                      </td>
                    </tr>
                  );
                })}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-sm text-gray-400">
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
          <div className="space-y-1 pt-2 border-t border-gray-100">
            <div className="flex justify-end text-sm text-gray-700">
              <div>
                Days billed: <span className="font-medium">{days}</span> &nbsp;·&nbsp; Total:{' '}
                <span className="font-semibold">{total}</span>
              </div>
            </div>
            {paymentOverride === 'CARD' && (
              <div className="flex justify-end text-sm text-blue-600">
                <div>
                  Deposit (1 day): <span className="font-semibold">{depositTotal}</span>
                </div>
              </div>
            )}
          </div>
        )}
        </div>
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

  const categories = catalog?.categories || [];
  const products = catalog?.products || [];
  const packages = catalog?.packages || [];

  const filteredProducts = useMemo(() => {
    if (tab === 'all') return products;
    if (tab === 'packages') return [];
    
    // Map tab to category slug
    const slugMap: Record<string, string> = {
      sound: 'sound',
      lighting: 'lighting',
      bild: 'bild',
      access: 'access',
    };
    
    const targetSlug = slugMap[tab];
    if (!targetSlug) return products; // fallback
    
    return products.filter((p) => (p.category?.slug ?? 'uncategorized') === targetSlug);
  }, [tab, products]);

  return (
    <section className="bg-white border border-gray-200 rounded-md">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Catalog</h2>
        <div className="flex gap-1">
          {(['all', 'sound', 'lighting', 'bild', 'access', 'packages'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-2.5 py-1 text-xs rounded border ${
                tab === k
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {k === 'all' ? 'All' : k === 'sound' ? 'Sound' : k === 'lighting' ? 'Lighting' : k === 'bild' ? 'Bild' : k === 'access' ? 'Accessories' : 'Packages'}
            </button>
          ))}
        </div>
      </div>

      {loading && <div className="px-4 py-3 text-sm text-gray-500">Loading catalog…</div>}

      {!loading && tab !== 'packages' && (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit price</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                <th className="w-px"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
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

                const hasNoStock = p.type === 'COUNTED' && total === 0;
                const outOfStock = p.type === 'COUNTED' && total > 0 && avail <= 0;
                const cannotAdd = hasNoStock || outOfStock;

                return (
                  <tr key={p.id} className={`hover:bg-gray-50 ${cannotAdd ? 'opacity-60' : ''}`}>
                    <td className="px-3 py-2 text-gray-900">{p.name}</td>
                    <td className="px-3 py-2 text-gray-700">{unitPrice ?? '—'}</td>
                    <td className="px-3 py-2">
                      {p.type === 'COUNTED' ? (
                        <span className={avail <= 0 ? 'text-red-600' : 'text-gray-700'}>
                          {avail}/{total}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-gray-500">{p.storageUnit || '—'}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        className={`text-xs px-2 py-1 border rounded ${
                          cannotAdd
                            ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                            : 'border-gray-300 text-gray-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                        }`}
                        onClick={() => onAddProduct(p.id)}
                        disabled={cannotAdd}
                        title={hasNoStock ? 'No stock configured' : outOfStock ? 'Out of stock' : 'Add to booking'}
                      >
                        Add
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-sm text-gray-400">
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
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Package</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Includes</th>
                <th className="w-px"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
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

                const hasStockIssue = pk.items.some((it) => {
                  if (it.product.type !== 'COUNTED') return false;
                  const total = it.product.qtyOnHand ?? 0;
                  const avail = Math.max(it.product.available ?? total, 0);
                  return total === 0 || avail < it.qty;
                });

                return (
                  <tr key={pk.id} className="hover:bg-gray-50 align-top">
                    <td className="px-3 py-2 text-gray-900">{pk.name}</td>
                    <td className="px-3 py-2 text-gray-700">{unitPrice ?? '—'}</td>
                    <td className="px-3 py-2">
                      <ul className="space-y-0.5">
                        {pk.items.map((it, i) => {
                          const total = it.product.qtyOnHand ?? 0;
                          const avail = Math.max(it.product.available ?? total, 0);
                          const insufficient = it.product.type === 'COUNTED' && (total === 0 || avail < it.qty);
                          return (
                            <li key={i} className={`text-xs ${insufficient ? 'text-red-600' : 'text-gray-600'}`}>
                              {it.product.name} ×{it.qty}
                              {insufficient && ' (insufficient stock)'}
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        className={`text-xs px-2 py-1 border rounded ${
                          hasStockIssue
                            ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                            : 'border-gray-300 text-gray-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                        }`}
                        onClick={() => onAddPackage(pk.id)}
                        disabled={hasStockIssue}
                        title={hasStockIssue ? 'Insufficient stock for package items' : 'Add to booking'}
                      >
                        Add
                      </button>
                    </td>
                  </tr>
                );
              })}
              {packages.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-sm text-gray-400">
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
