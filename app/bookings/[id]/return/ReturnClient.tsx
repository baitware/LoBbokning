'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Check, AlertTriangle, ChevronLeft, AlertCircle } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';

interface Product {
  id: string;
  name: string;
  sku: string;
  type: string;
  storageUnit?: string | null;
  category?: { id: string; name: string; slug: string } | null;
}

interface PackageItem { qty: number; product: Product }
interface Package {
  id: string;
  name: string;
  sku: string | null;
  items: PackageItem[];
}

interface BookingLine {
  id: string;
  qty: number;
  rawLabel?: string | null;
  product?: Product | null;
  package?: Package | null;
  qtyReturned: number;
  isDamaged: boolean;
  damageNotes?: string | null;
  damageCost?: number | null;
}

interface BookingAccessory {
  id: string;
  accessoryId: string;
  name: string;
  variant?: string | null;
  qty: number;
  qtyPicked: number;
  qtyReturned: number;
}

interface Booking {
  id: string;
  status: string;
  title: string | null;
  returnAt: string | Date | null;
  customer: { id: string; name: string; email: string } | null;
  lines: BookingLine[];
  accessories?: BookingAccessory[];
}

function ReturnStatusBadge({ returned, total }: { returned: number; total: number }) {
  if (returned >= total) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
        <Check size={10} /> OK
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-700">
      <AlertTriangle size={10} /> {returned}/{total}
    </span>
  );
}

export default function ReturnClient({ booking }: { booking: Booking }) {
  const router = useRouter();
  const [returnItems, setReturnItems] = useState<Record<string, number>>({});
  const [damageItems, setDamageItems] = useState<Record<string, { isDamaged: boolean; notes: string; cost: number }>>({});
  const [accessoryReturns, setAccessoryReturns] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const items: Record<string, number> = {};
    const damages: Record<string, { isDamaged: boolean; notes: string; cost: number }> = {};
    const accessories: Record<string, number> = {};
    booking.lines.forEach((line) => {
      items[line.id] = line.qtyReturned || 0;
      damages[line.id] = { isDamaged: line.isDamaged || false, notes: line.damageNotes || '', cost: line.damageCost || 0 };
    });
    booking.accessories?.forEach((a) => { accessories[a.id] = a.qtyReturned || 0; });
    setReturnItems(items);
    setDamageItems(damages);
    setAccessoryReturns(accessories);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalDamageCost = Object.values(damageItems).reduce((s, d) => s + (d.isDamaged ? d.cost : 0), 0);
  const allReturned = booking.lines.every((l) => (returnItems[l.id] || 0) >= l.qty);

  async function handleSubmit() {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnItems, damageItems, accessoryReturns, totalDamageCost }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setSubmitError(data?.detail || data?.error || 'Failed to process return');
        return;
      }
      const result = await res.json();
      router.push(result.redirectTo || `/bookings/${booking.id}/fulfill`);
    } catch {
      setSubmitError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  // Separate package lines from standalone
  const packageLines = booking.lines.filter((l) => l.package);
  const standaloneLines = booking.lines.filter((l) => !l.package);

  // Group package lines by line ID (each package booking line is one line with a package)
  const packageGroups = packageLines.reduce<Record<string, { name: string; lines: BookingLine[] }>>((acc, line) => {
    const key = line.id;
    if (!acc[key]) acc[key] = { name: line.package!.name, lines: [] };
    acc[key].lines.push(line);
    return acc;
  }, {});

  function LineRow({ line }: { line: BookingLine }) {
    const returnQty = returnItems[line.id] || 0;
    const damageInfo = damageItems[line.id] || { isDamaged: false, notes: '', cost: 0 };
    const name = line.product?.name || line.rawLabel || '—';

    return (
      <div className="p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-gray-900 truncate">{name}</div>
            {line.product?.sku && (
              <div className="font-mono text-xs text-gray-400">{line.product.sku}</div>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-xs text-gray-500">Out: <span className="font-medium text-gray-700">{line.qty}</span></div>
            <div className="space-y-0.5">
              <label className="block text-xs text-gray-500">Returned</label>
              <input
                type="number"
                min={0}
                max={line.qty}
                value={returnQty}
                onChange={(e) => setReturnItems((p) => ({ ...p, [line.id]: Math.max(0, parseInt(e.target.value) || 0) }))}
                className="w-16 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <ReturnStatusBadge returned={returnQty} total={line.qty} />
            <button
              onClick={() => setDamageItems((p) => ({ ...p, [line.id]: { ...p[line.id], isDamaged: !p[line.id]?.isDamaged } }))}
              className={`px-2.5 py-1 text-xs font-medium rounded border ${
                damageInfo.isDamaged
                  ? 'bg-red-100 text-red-700 border-red-300'
                  : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {damageInfo.isDamaged ? 'Damaged' : 'No damage'}
            </button>
          </div>
        </div>

        {damageInfo.isDamaged && (
          <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Damage notes</label>
              <textarea
                rows={2}
                value={damageInfo.notes}
                onChange={(e) => setDamageItems((p) => ({ ...p, [line.id]: { ...p[line.id], notes: e.target.value } }))}
                placeholder="Describe the damage…"
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Cost (SEK)</label>
              <input
                type="number"
                min={0}
                step={0.01}
                value={damageInfo.cost / 100}
                onChange={(e) => setDamageItems((p) => ({
                  ...p,
                  [line.id]: { ...p[line.id], cost: Math.round((parseFloat(e.target.value) || 0) * 100) },
                }))}
                placeholder="0.00"
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50 shrink-0"
          >
            <ChevronLeft size={14} />
            Back
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-gray-900">Return equipment</h1>
            <p className="text-xs text-gray-500">
              {booking.customer?.name || '—'}
              {booking.returnAt && ` · Due ${formatDateHuman(booking.returnAt)}`}
            </p>
          </div>
        </div>
      </div>

      {/* Package groups */}
      {Object.entries(packageGroups).map(([key, group]) => (
        <section key={key} className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
            <h2 className="text-sm font-semibold text-gray-900">{group.name}</h2>
            <span className="text-xs text-gray-400">Package</span>
          </div>
          <div className="divide-y divide-gray-100">
            {group.lines.map((line) => <LineRow key={line.id} line={line} />)}
          </div>
        </section>
      ))}

      {/* Standalone items */}
      {standaloneLines.length > 0 && (
        <section className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Items</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {standaloneLines.map((line) => <LineRow key={line.id} line={line} />)}
          </div>
        </section>
      )}

      {/* Accessories */}
      {booking.accessories && booking.accessories.length > 0 && (
        <section className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Accessories</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Accessory</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Picked</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Returned</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {booking.accessories.map((acc) => {
                  const returnedQty = accessoryReturns[acc.id] || 0;
                  return (
                    <tr key={acc.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-900">
                        {acc.name}
                        {acc.variant && <span className="ml-1.5 text-xs text-gray-400">({acc.variant})</span>}
                      </td>
                      <td className="px-4 py-2 text-gray-700">{acc.qtyPicked}</td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setAccessoryReturns((p) => ({ ...p, [acc.id]: Math.max(0, returnedQty - 1) }))}
                            disabled={returnedQty === 0}
                            className="w-6 h-6 flex items-center justify-center border border-gray-300 rounded text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="w-6 text-center text-sm font-medium">{returnedQty}</span>
                          <button
                            onClick={() => setAccessoryReturns((p) => ({ ...p, [acc.id]: Math.min(acc.qtyPicked, returnedQty + 1) }))}
                            disabled={returnedQty >= acc.qtyPicked}
                            className="w-6 h-6 flex items-center justify-center border border-gray-300 rounded text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <ReturnStatusBadge returned={returnedQty} total={acc.qtyPicked} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Submit bar */}
      <div className="bg-white border border-gray-200 rounded-md px-4 py-3 flex items-center justify-between gap-4">
        <div className="text-sm text-gray-700 space-y-0.5">
          <div>
            {allReturned
              ? <span className="text-green-700 font-medium flex items-center gap-1"><Check size={13} /> All items accounted for</span>
              : <span className="text-yellow-700">Some items still missing</span>
            }
          </div>
          {totalDamageCost > 0 && (
            <div className="text-xs text-red-600">
              Damage total: <span className="font-semibold">{(totalDamageCost / 100).toFixed(2)} SEK</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          {submitError && (
            <div className="flex gap-1.5 items-center text-xs text-red-600">
              <AlertCircle size={13} />
              {submitError}
            </div>
          )}
          <button
            onClick={() => router.back()}
            className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white font-medium rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Processing…' : 'Complete return'}
          </button>
        </div>
      </div>
    </div>
  );
}
