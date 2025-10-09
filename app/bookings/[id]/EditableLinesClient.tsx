'use client';

import useSWR from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

type UIProduct = {
  id: string;
  name: string;
  sku: string;
  type: 'UNTRACKED' | 'COUNTED' | string;
  defaultPrice?: number | null;
};
type UILine = {
  id: string;
  qty: number;
  rawLabel?: string | null;
  product?: UIProduct | null;
};
type UIBooking = {
  id: string;
  pickupAt: string;
  returnAt: string;
  lines: UILine[];
};

const fetcher = (u: string) => fetch(u).then((r) => r.json());

function daysExcludingSundays(pickupAt?: string, returnAt?: string) {
  if (!pickupAt || !returnAt) return 1;
  const start = new Date(pickupAt);
  const end = new Date(returnAt);
  const d0 = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const d1 = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  let days = 0;
  for (let d = new Date(d0); d < d1; d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== 0) days++;
  }
  return Math.max(days, 1);
}

export default function EditableLinesClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const { data, mutate, isLoading } = useSWR(`/api/ui/bookings/${bookingId}`, fetcher);

  // ---- All hooks at the top, never conditional ----
  const [adding, setAdding] = useState<{ productId: string; rawLabel: string; qty: number }>({
    productId: '',
    rawLabel: '',
    qty: 1,
  });
  const [err, setErr] = useState<string | null>(null);
  const [busyAdd, setBusyAdd] = useState(false);
  const [busyLine, setBusyLine] = useState<string | null>(null); // lineId when updating/deleting

  // ---- Safe derived data with fallbacks (not hooks) ----
  const products: UIProduct[] = data?.products || [];
  const booking: UIBooking | undefined = data?.booking;
  const lines: UILine[] = booking?.lines || [];
  const rentalDays = daysExcludingSundays(booking?.pickupAt, booking?.returnAt);
  const totalExVat = lines.reduce((sum, l) => {
    const unit = l.product?.defaultPrice ?? 0;
    return sum + unit * l.qty * rentalDays;
  }, 0);

  // ---- Actions ----
  async function addProductLine() {
    setErr(null);
    if (!adding.productId && !adding.rawLabel.trim()) {
      setErr('Pick a product or enter a free-text label.');
      return;
    }
    setBusyAdd(true);
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: adding.productId || undefined,
        rawLabel: adding.productId ? undefined : adding.rawLabel.trim() || undefined,
        qty: adding.qty,
      }),
    });
    setBusyAdd(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error ?? 'Failed to add line'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    setAdding({ productId: '', rawLabel: '', qty: 1 });
    await mutate();
    router.refresh(); // keep server-side pricing/availability in sync
  }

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
      setErr(`(${res.status}) ${j?.error ?? 'Failed to update qty'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    await mutate();
    router.refresh();
  }

  async function remove(lineId: string) {
    setErr(null);
    setBusyLine(lineId);
    const res = await fetch(`/api/bookings/${bookingId}/lines?lineId=${encodeURIComponent(lineId)}`, {
      method: 'DELETE',
    });
    setBusyLine(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setErr(`(${res.status}) ${j?.error ?? 'Failed to remove line'}${j?.detail ? `: ${j.detail}` : ''}`);
      return;
    }
    await mutate();
    router.refresh();
  }

  // ---- Render ----
  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Items</h2>
      </div>


      {err && <div className="p-2 rounded border border-red-200 bg-red-50 text-red-700 text-sm">{err}</div>}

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
                <th>Price (ex VAT)</th>
                <th className="w-px"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id} className="border-b">
                  <td className="py-2">{l.product?.name || l.rawLabel}</td>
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
                  <td>{l.product?.sku || '—'}</td>
                  <td>{l.product?.defaultPrice ?? '—'}</td>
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
              ))}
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

      {/* Add line */}
      <div className="grid grid-cols-12 gap-2 items-end">
        <div className="col-span-6">
          <label className="text-xs">Product (optional)</label>
          <select
            value={adding.productId}
            onChange={(e) => setAdding((a) => ({ ...a, productId: e.target.value, rawLabel: '' }))}
            className="border rounded px-2 py-1 w-full"
          >
            <option value="">—</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku}) {p.defaultPrice != null ? `– ${p.defaultPrice}` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-4">
          <label className="text-xs">Free text label (if no product)</label>
          <input
            value={adding.rawLabel}
            onChange={(e) => setAdding((a) => ({ ...a, rawLabel: e.target.value, productId: '' }))}
            placeholder="e.g. ‘Wireless Handheld Kit’"
            className="border rounded px-2 py-1 w-full"
          />
        </div>
        <div className="col-span-1">
          <label className="text-xs">Qty</label>
          <input
            type="number"
            min={1}
            value={adding.qty}
            onChange={(e) => setAdding((a) => ({ ...a, qty: Number(e.target.value || '1') }))}
            className="border rounded px-2 py-1 w-full"
          />
        </div>
        <div className="col-span-1">
          <button
            onClick={addProductLine}
            className="px-3 py-2 bg-blue-600 text-white rounded w-full disabled:opacity-60"
            disabled={busyAdd}
          >
            {busyAdd ? 'Adding…' : 'Add'}
          </button>
        </div>
      </div>

      {/* Footer total (mirrors header) */}
      {!isLoading && (
        <div className="flex justify-end text-sm text-gray-700">
          <div>
            Days billed: <span className="font-medium">{rentalDays}</span> • Total (ex VAT):{' '}
            <span className="font-semibold">{totalExVat}</span>
          </div>
        </div>
      )}
    </section>
  );
}
