'use client';

import useSWR, { mutate } from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Plus, X } from 'lucide-react';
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

function priceArgs(l: UILine, isStudent: boolean) {
  return {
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
  };
}

export default function FulfillmentLinesClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();

  const { data, isLoading } = useSWR(`/api/ui/fulfillment/${bookingId}`, fetcher);
  const { data: catalog, isLoading: isLoadingCatalog } = useSWR<CatalogResponse>(
    `/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`,
    fetcher,
    { refreshInterval: DEFAULT_VALUES.REFRESH_INTERVAL }
  );

  const [studentOverride, setStudentOverride] = useState<boolean | null>(null);
  const [paymentOverride, setPaymentOverride] = useState<'CARD' | 'INVOICE' | null>(null);

  useEffect(() => {
    const handleStudent = (e: Event) => setStudentOverride(!!(e as CustomEvent<boolean>).detail);
    const handlePayment = (e: Event) => setPaymentOverride((e as CustomEvent<'CARD' | 'INVOICE'>).detail);
    window.addEventListener('booking-student-changed', handleStudent);
    window.addEventListener('booking-payment-changed', handlePayment);
    return () => {
      window.removeEventListener('booking-student-changed', handleStudent);
      window.removeEventListener('booking-payment-changed', handlePayment);
    };
  }, []);

  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | false>(false);

  const booking: UIBooking | undefined = data?.booking;
  const lines: UILine[] = booking?.lines || [];
  const isStudent = studentOverride !== null ? studentOverride : !!booking?.customer?.isStudent;
  const days = daysExclSundays(booking?.pickupAt, booking?.returnAt);

  const total = useMemo(() => lines.reduce((sum: number, l: UILine) => {
    const v = computeLinePrice(priceArgs(l, isStudent));
    const isPurchase = !!l.product?.isPurchase;
    return sum + (isPurchase ? v : v * days);
  }, 0), [lines, isStudent, days]);

  const deposit = useMemo(() => lines.reduce((sum: number, l: UILine) => {
    return sum + computeLinePrice({ ...priceArgs(l, isStudent), qty: l.qty });
  }, 0), [lines, isStudent]);

  const showCard = paymentOverride === 'CARD' || booking?.paymentMethod === 'CARD';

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
      {/* ── ITEMS ── */}
      <section className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Items for pickup</h2>
        </div>

        <div className="p-4">
          {err && (
            <div className="flex gap-2 items-start p-3 mb-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          {isLoading && <div className="py-6 text-sm text-gray-400">Loading…</div>}

          {!isLoading && (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Storage</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SKU</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">Qty</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit price</th>
                    <th className="w-px"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {lines.map((l) => {
                    const unitPrice = computeLinePrice({ ...priceArgs(l, isStudent), qty: 1 }) || '—';
                    return (
                      <tr key={l.id} className="hover:bg-gray-50 align-top">
                        <td className="px-3 py-2">
                          {l.package ? (
                            <div>
                              <span className="font-medium text-gray-900">{l.package.name}</span>
                              <span className="ml-1.5 text-xs text-gray-400">Package</span>
                              <ul className="mt-1 space-y-0.5">
                                {l.package.items.map((pi, i) => (
                                  <li key={i} className="flex items-center gap-1.5 text-xs text-gray-500">
                                    <span className="w-1 h-1 rounded-full bg-gray-300 shrink-0" />
                                    {pi.product.name} × {pi.qty}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : (
                            <span className="text-gray-900">{l.product?.name || l.rawLabel}</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {l.product?.storageUnit ? (
                            <span className="font-mono text-xs bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                              {l.product.storageUnit}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-gray-400">
                          {l.product?.sku || l.package?.sku || '—'}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={l.qty}
                            disabled={busy === l.id}
                            onChange={(e) => setQty(l.id, Number(e.target.value || '1'))}
                            className="w-16 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
                          />
                        </td>
                        <td className="px-3 py-2 text-gray-700">{unitPrice}</td>
                        <td className="px-3 py-2 text-right">
                          <ConfirmButton confirmText="Remove this line?" onConfirm={() => remove(l.id)}>
                            <span
                              className={`text-xs cursor-pointer ${
                                busy === l.id ? 'text-gray-400' : 'text-red-600 hover:text-red-800'
                              }`}
                            >
                              {busy === l.id ? '…' : 'Remove'}
                            </span>
                          </ConfirmButton>
                        </td>
                      </tr>
                    );
                  })}
                  {lines.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-sm text-gray-400">
                        No items added yet. Use the catalog below to add items.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && booking && (
            <div className="mt-3 pt-3 border-t border-gray-100 flex justify-end">
              <div className="text-right space-y-1">
                <div className="text-sm text-gray-700">
                  <span className="text-gray-500">Days billed:</span>{' '}
                  <span className="font-medium">{days}</span>
                  <span className="mx-2 text-gray-200">·</span>
                  <span className="text-gray-500">Total:</span>{' '}
                  <span className="font-semibold text-gray-900">{total}</span>
                </div>
                {showCard && (
                  <div className="text-xs text-blue-600">
                    Deposit (1 day): <span className="font-semibold">{deposit}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── CATALOG ── */}
      <CatalogSection
        isStudent={isStudent}
        catalog={catalog}
        loading={isLoadingCatalog}
        onAddProduct={addProduct}
        onAddPackage={addPackage}
      />
    </>
  );
}

/* ─────────────────── Catalog Section ─────────────────── */

const TAB_LABELS: Record<string, string> = {
  all: 'All', sound: 'Sound', lighting: 'Lighting', bild: 'Bild', access: 'Accessories', packages: 'Packages',
};

function StockBadge({ product }: { product: UIProduct }) {
  if (product.type !== 'COUNTED') return <span className="text-gray-300">—</span>;
  const total = product.qtyOnHand ?? 0;
  const avail = Math.max(product.available ?? total, 0);
  if (total === 0) return <span className="text-xs text-gray-400">No stock</span>;
  if (avail === 0) return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">
      0/{total} Out
    </span>
  );
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${
      avail <= 1 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
    }`}>
      {avail}/{total}
    </span>
  );
}

function CatalogSection({
  isStudent,
  catalog,
  loading,
  onAddProduct,
  onAddPackage,
}: {
  isStudent: boolean;
  catalog?: CatalogResponse;
  loading: boolean;
  onAddProduct: (productId: string) => Promise<void>;
  onAddPackage: (packageId: string) => Promise<void>;
}) {
  const [tab, setTab] = useState<'all' | 'sound' | 'lighting' | 'bild' | 'access' | 'packages'>('all');
  const [q, setQ] = useState('');

  const products = catalog?.products || [];
  const packages = catalog?.packages || [];

  const filteredProducts = useMemo(() => {
    let base = products;
    if (tab !== 'all' && tab !== 'packages') {
      const slugMap: Record<string, string> = { sound: 'sound', lighting: 'lighting', bild: 'bild', access: 'access' };
      const want = slugMap[tab];
      if (want) base = products.filter((p) => (p.category?.slug ?? 'uncategorized') === want);
    }
    if (tab === 'packages') return [];
    const qn = q.trim().toLowerCase();
    if (!qn) return base;
    return base.filter((p) => p.name.toLowerCase().includes(qn) || (p.sku || '').toLowerCase().includes(qn));
  }, [tab, products, q]);

  return (
    <section className="bg-white border border-gray-200 rounded-md">
      {/* Header: title + search + tabs */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-sm font-semibold text-gray-900 shrink-0">Catalog</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search */}
          <div className="relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or SKU…"
              className="w-52 pl-2.5 pr-7 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            />
            {q && (
              <button
                onClick={() => setQ('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={13} />
              </button>
            )}
          </div>
          {/* Category tabs */}
          <div className="flex gap-1">
            {(['all', 'sound', 'lighting', 'bild', 'access', 'packages'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`px-2.5 py-1 text-xs rounded border font-medium ${
                  tab === k
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {TAB_LABELS[k]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4">
        {loading && <div className="py-6 text-sm text-gray-400">Loading catalog…</div>}

        {/* Products table */}
        {!loading && tab !== 'packages' && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SKU</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Storage</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit price</th>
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
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-gray-900">{p.name}</td>
                      <td className="px-3 py-2 font-mono text-xs text-gray-400">{p.sku || '—'}</td>
                      <td className="px-3 py-2">
                        {p.storageUnit ? (
                          <span className="font-mono text-xs bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                            {p.storageUnit}
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <StockBadge product={p} />
                      </td>
                      <td className="px-3 py-2 text-gray-700">{unitPrice ?? '—'}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => onAddProduct(p.id)}
                          disabled={cannotAdd}
                          title={hasNoStock ? 'No stock configured' : outOfStock ? 'Out of stock' : undefined}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border ${
                            cannotAdd
                              ? 'border-gray-200 text-gray-300 cursor-not-allowed'
                              : 'border-gray-300 text-gray-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                          }`}
                        >
                          <Plus size={11} />
                          Add
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-sm text-gray-400">
                      {q ? `No products matching "${q}"` : 'No products in this category.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Packages table */}
        {!loading && tab === 'packages' && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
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
                    const t = it.product.qtyOnHand ?? 0;
                    const a = Math.max(it.product.available ?? t, 0);
                    return t === 0 || a < it.qty;
                  });

                  return (
                    <tr key={pk.id} className="hover:bg-gray-50 align-top">
                      <td className="px-3 py-2 text-gray-900 font-medium">{pk.name}</td>
                      <td className="px-3 py-2 text-gray-700">{unitPrice ?? '—'}</td>
                      <td className="px-3 py-2">
                        <ul className="space-y-0.5">
                          {pk.items.map((it, i) => {
                            const t = it.product.qtyOnHand ?? 0;
                            const a = Math.max(it.product.available ?? t, 0);
                            const insufficient = it.product.type === 'COUNTED' && (t === 0 || a < it.qty);
                            return (
                              <li key={i} className={`flex items-center gap-1.5 text-xs ${insufficient ? 'text-red-600' : 'text-gray-500'}`}>
                                <span className={`w-1 h-1 rounded-full shrink-0 ${insufficient ? 'bg-red-400' : 'bg-gray-300'}`} />
                                {it.product.name} × {it.qty}
                                {insufficient && <span className="text-red-500 font-medium">low stock</span>}
                              </li>
                            );
                          })}
                        </ul>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => onAddPackage(pk.id)}
                          disabled={hasStockIssue}
                          title={hasStockIssue ? 'Insufficient stock for one or more items' : undefined}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border ${
                            hasStockIssue
                              ? 'border-gray-200 text-gray-300 cursor-not-allowed'
                              : 'border-gray-300 text-gray-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                          }`}
                        >
                          <Plus size={11} />
                          Add
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {packages.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-sm text-gray-400">
                      No packages configured.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
