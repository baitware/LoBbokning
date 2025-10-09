'use client';

import useSWR from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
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

  // catalog for adding new lines (new endpoint we’ll add next)
  const { data: catalog, isLoading: isLoadingCatalog, mutate: mutateCatalog } =
    useSWR<CatalogResponse>(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`, fetcher);

  // student toggle broadcast from BookingMetaClient
  const [studentOverride, setStudentOverride] = useState<boolean | null>(null);
  useEffect(() => {
    const h = (e: any) => setStudentOverride(!!e.detail);
    window.addEventListener('booking-student-changed', h as any);
    return () => window.removeEventListener('booking-student-changed', h as any);
  }, []);
  const isStudent = studentOverride ?? !!data?.booking?.customer?.isStudent;

  // state for line ops
  const [err, setErr] = useState<string | null>(null);
  const [busyLine, setBusyLine] = useState<string | null>(null); // line id during update/delete

  // derived
  const booking: UIBooking | undefined = data?.booking;
  const lines: UILine[] = booking?.lines || [];
  const days = daysExclSundays(booking?.pickupAt, booking?.returnAt);

  const total = (lines || []).reduce((sum: number, l: UILine) => {
    const v = computeLinePrice({
      qty: l.qty,
      isStudent,
      product: l.product
        ? {
            defaultPrice: l.product.defaultPrice ?? null,
            studentPrice: l.product.studentPrice ?? null,
            dealX: l.product.dealX ?? null,
            dealPrice: l.product.dealPrice ?? null,
          }
        : undefined,
      pkg: l.package
        ? {
            defaultPrice: l.package.defaultPrice ?? null,
            studentPrice: l.package.studentPrice ?? null,
            dealX: l.package.dealX ?? null,
            dealPrice: l.package.dealPrice ?? null,
          }
        : undefined,
    });
    return sum + v;
  }, 0) * days;

  // actions
  async function updateQty(lineId: string, qty: number) {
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
  }

  async function remove(lineId: string) {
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
  }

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
                          }
                        : undefined,
                      pkg: l.package
                        ? {
                            defaultPrice: l.package.defaultPrice ?? null,
                            studentPrice: l.package.studentPrice ?? null,
                            dealX: l.package.dealX ?? null,
                            dealPrice: l.package.dealPrice ?? null,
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
        {!isLoading && (
          <div className="flex justify-end text-sm text-gray-700">
            <div>
              Days billed: <span className="font-medium">{days}</span> • Total:{' '}
              <span className="font-semibold">{total}</span>
            </div>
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

  const categories = catalog?.categories || [];
  const products = catalog?.products || [];
  const packages = catalog?.packages || [];

  const filteredProducts = useMemo(() => {
    if (tab === 'all') return products;
    if (tab === 'packages') return [];
    const mapSlug: Record<typeof tab, string> = {
      all: 'all',
      sound: 'sound',
      lighting: 'lighting',
      bild: 'bild',
      access: 'access',
      packages: 'packages',
    };
    const want = mapSlug[tab];
    return products.filter((p) => (p.category?.slug ?? 'uncategorized') === want);
  }, [tab, products]);

  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-3 mt-6">
      <div className="flex items-center justify-between">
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
                  },
                });
                const total = p.qtyOnHand ?? 0;
                const avail = Math.max(p.available ?? total, 0);
                return (
                  <tr key={p.id} className="border-b">
                    <td className="py-2">{p.name}</td>
                    <td>{unitPrice ?? '—'}</td>
                    <td>
                      {avail}/{total}
                    </td>
                    <td>{p.storageUnit || '—'}</td>
                    <td className="text-right">
                      <button
                        className="text-xs px-2 py-1 border rounded hover:bg-blue-50"
                        onClick={() => onAddProduct(p.id)}
                        disabled={total > 0 && avail <= 0 && p.type === 'COUNTED'}
                        title={total > 0 && avail <= 0 && p.type === 'COUNTED' ? 'No stock available' : 'Add'}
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
                  },
                });
                return (
                  <tr key={pk.id} className="border-b align-top">
                    <td className="py-2">{pk.name}</td>
                    <td>{unitPrice ?? '—'}</td>
                    <td>
                      <ul className="list-disc ml-5">
                        {pk.items.map((it, i) => (
                          <li key={i}>
                            {it.product.name} × {it.qty}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="text-right">
                      <button
                        className="text-xs px-2 py-1 border rounded hover:bg-blue-50"
                        onClick={() => onAddPackage(pk.id)}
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
