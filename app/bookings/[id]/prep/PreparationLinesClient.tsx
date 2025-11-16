'use client';
import useSWR, { mutate } from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';
import { ACCESSORY_DEFINITIONS, getAccessoryVariantLabel } from '@/lib/accessories';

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

type UIAccessory = {
  id: string;
  accessoryId: string;
  name: string;
  variant?: string | null;
  qty: number;
  qtyPicked: number;
  qtyReturned: number;
};

type UICustomer = { isStudent?: boolean; name?: string | null; email?: string | null; phone?: string | null };
type UIBooking = {
  id: string;
  pickupAt: string;
  returnAt: string;
  lines: UILine[];
  customer?: UICustomer | null;
  paymentMethod?: 'CARD' | 'INVOICE' | null;
  accessories?: UIAccessory[];
};

type CatalogResponse = {
  categories: { id: string; slug: string; name: string }[];
  products: UIProduct[];
  packages: UIPackage[];
};

const fetcher = (u: string) => fetch(u).then((r) => r.json());

export default function PreparationLinesClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const prepApiKey = `/api/ui/prep/${bookingId}`;

  // Fetch booking data
  const { data, isLoading } = useSWR(prepApiKey, fetcher);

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
  const [accessoryError, setAccessoryError] = useState<string | null>(null);
  const [accessoryBusy, setAccessoryBusy] = useState<string | null>(null);
  const [accessoryDrafts, setAccessoryDrafts] = useState<Record<string, { qty?: number; qtyPicked?: number }>>({});
  const accessoryDefinitions = ACCESSORY_DEFINITIONS;
  const [newAccessoryId, setNewAccessoryId] = useState(accessoryDefinitions[0]?.id ?? '');
  const [newAccessoryVariant, setNewAccessoryVariant] = useState(accessoryDefinitions[0]?.variants[0]?.id ?? '');
  const [newAccessoryQty, setNewAccessoryQty] = useState(1);

  // Derived data
  const booking: UIBooking | undefined = data?.booking;
  const lines: UILine[] = booking?.lines || [];
  const accessories: UIAccessory[] = booking?.accessories || [];
  const newVariantOptions = variantOptionsFor(newAccessoryId);
  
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

  useEffect(() => {
    const variants = accessoryDefinitions.find((def) => def.id === newAccessoryId)?.variants || [];
    if (variants.length === 0) {
      setNewAccessoryVariant('');
    } else if (!variants.find((v) => v.id === newAccessoryVariant)) {
      setNewAccessoryVariant(variants[0].id);
    }
  }, [newAccessoryId, newAccessoryVariant]);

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
    await mutate(prepApiKey);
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
    await mutate(prepApiKey);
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
    await mutate(prepApiKey);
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
    await mutate(prepApiKey);
    await mutate(`/api/ui/catalog?bookingId=${encodeURIComponent(bookingId)}`);
    router.refresh();
  }

  const setAccessoryDraftValue = (id: string, key: 'qty' | 'qtyPicked', value: number) => {
    setAccessoryDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [key]: value,
      },
    }));
  };

  const clearAccessoryDraftValue = (id: string, keys?: ('qty' | 'qtyPicked')[]) => {
    setAccessoryDrafts((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      if (keys && keys.length > 0) {
        keys.forEach((key) => {
          if (next[id]) delete next[id][key];
        });
        if (next[id] && Object.keys(next[id]).length === 0) {
          delete next[id];
        }
      } else {
        delete next[id];
      }
      return next;
    });
  };

  const getAccessoryDraftValue = (id: string, key: 'qty' | 'qtyPicked', fallback: number) => {
    return accessoryDrafts[id]?.[key] ?? fallback;
  };

  async function persistAccessoryUpdate(id: string, patch: { qty?: number; qtyPicked?: number }) {
    if (patch.qty === undefined && patch.qtyPicked === undefined) return;
    setAccessoryError(null);
    setAccessoryBusy(id);
    const res = await fetch(`/api/bookings/${bookingId}/accessories`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accessoryRecordId: id,
        ...(patch.qty !== undefined ? { qty: patch.qty } : {}),
        ...(patch.qtyPicked !== undefined ? { qtyPicked: patch.qtyPicked } : {}),
      }),
    });
    setAccessoryBusy(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setAccessoryError(j?.error || 'Failed to update accessory');
      return;
    }
    const cleared: ('qty' | 'qtyPicked')[] = [];
    if (patch.qty !== undefined) cleared.push('qty');
    if (patch.qtyPicked !== undefined) cleared.push('qtyPicked');
    clearAccessoryDraftValue(id, cleared);
    await mutate(prepApiKey);
    router.refresh();
  }

  const handleAccessoryFieldBlur = (id: string, field: 'qty' | 'qtyPicked', original: number) => {
    const draftVal = accessoryDrafts[id]?.[field];
    if (draftVal === undefined || draftVal === original) {
      clearAccessoryDraftValue(id, [field]);
      return;
    }
    persistAccessoryUpdate(id, field === 'qty' ? { qty: draftVal } : { qtyPicked: draftVal });
  };

  async function handleAccessoryRemoval(id: string) {
    setAccessoryError(null);
    setAccessoryBusy(id);
    const res = await fetch(`/api/bookings/${bookingId}/accessories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setAccessoryBusy(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setAccessoryError(j?.error || 'Failed to remove accessory');
      return;
    }
    clearAccessoryDraftValue(id);
    await mutate(prepApiKey);
    router.refresh();
  }

  async function handleAddAccessory() {
    if (!newAccessoryId) return;
    setAccessoryError(null);
    setAccessoryBusy('add');
    const res = await fetch(`/api/bookings/${bookingId}/accessories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accessoryId: newAccessoryId,
        variant: newAccessoryVariant || null,
        qty: newAccessoryQty,
      }),
    });
    setAccessoryBusy(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setAccessoryError(j?.error || 'Failed to add accessory');
      return;
    }
    setNewAccessoryQty(1);
    await mutate(prepApiKey);
    router.refresh();
  }

  function variantOptionsFor(id: string) {
    return accessoryDefinitions.find((def) => def.id === id)?.variants || [];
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

      {/* Accessories */}
      <section className="bg-white rounded-xl shadow p-4 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-bold">Accessories</h2>
            <p className="text-sm text-gray-600">
              Track cables and extras even after the booking has been marked OUT.
            </p>
          </div>
          <div className="text-sm text-gray-500">{accessories.length} tracked</div>
        </div>

        {accessoryError && (
          <div className="p-2 text-sm bg-red-50 border border-red-200 text-red-700 rounded">
            {accessoryError}
          </div>
        )}

        {accessories.length > 0 ? (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2">Accessory</th>
                  <th>Reserved Qty</th>
                  <th>Picked Qty</th>
                  <th className="w-px"></th>
                </tr>
              </thead>
              <tbody>
                {accessories.map((acc) => {
                  const variantLabel = acc.variant ? getAccessoryVariantLabel(acc.accessoryId, acc.variant) : null;
                  const qtyValue = getAccessoryDraftValue(acc.id, 'qty', acc.qty);
                  const pickedValue = getAccessoryDraftValue(acc.id, 'qtyPicked', acc.qtyPicked);
                  return (
                    <tr key={acc.id} className="border-b">
                      <td className="py-2">
                        <div className="font-medium">{acc.name}</div>
                        {variantLabel && <div className="text-xs text-gray-500">{variantLabel}</div>}
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          value={qtyValue}
                          disabled={accessoryBusy === acc.id}
                          onChange={(e) =>
                            setAccessoryDraftValue(
                              acc.id,
                              'qty',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          onBlur={() => handleAccessoryFieldBlur(acc.id, 'qty', acc.qty)}
                          className="border rounded px-2 py-1 w-24"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          value={pickedValue}
                          disabled={accessoryBusy === acc.id}
                          onChange={(e) =>
                            setAccessoryDraftValue(
                              acc.id,
                              'qtyPicked',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          onBlur={() => handleAccessoryFieldBlur(acc.id, 'qtyPicked', acc.qtyPicked)}
                          className="border rounded px-2 py-1 w-24"
                        />
                      </td>
                      <td className="text-right">
                        <ConfirmButton confirmText="Remove this accessory?" onConfirm={() => handleAccessoryRemoval(acc.id)}>
                          <span
                            className={`text-xs px-2 py-1 cursor-pointer ${
                              accessoryBusy === acc.id ? 'text-gray-400' : 'text-red-600 hover:underline'
                            }`}
                          >
                            {accessoryBusy === acc.id ? 'Working…' : 'Remove'}
                          </span>
                        </ConfirmButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-sm text-gray-500 border border-dashed rounded p-4 text-center">
            No accessories tracked yet.
          </div>
        )}

        <div className="border-t border-gray-100 pt-4 space-y-3">
          <h3 className="font-semibold text-gray-900">Add accessory</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Accessory</label>
              <select
                value={newAccessoryId}
                onChange={(e) => setNewAccessoryId(e.target.value)}
                className="border rounded px-2 py-1 w-full"
              >
                {accessoryDefinitions.map((def) => (
                  <option key={def.id} value={def.id}>
                    {def.name}
                  </option>
                ))}
              </select>
            </div>
            {newVariantOptions.length > 0 && (
              <div>
                <label className="block text-xs text-gray-500 mb-1">Variant</label>
                <select
                  value={newAccessoryVariant}
                  onChange={(e) => setNewAccessoryVariant(e.target.value)}
                  className="border rounded px-2 py-1 w-full"
                >
                  {newVariantOptions.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs text-gray-500 mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                value={newAccessoryQty}
                onChange={(e) => setNewAccessoryQty(Math.max(1, Number(e.target.value) || 1))}
                className="border rounded px-2 py-1 w-full"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={handleAddAccessory}
                disabled={!newAccessoryId || newAccessoryQty < 1 || accessoryBusy === 'add'}
                className="w-full px-3 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
              >
                {accessoryBusy === 'add' ? 'Adding…' : 'Add accessory'}
              </button>
            </div>
          </div>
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
