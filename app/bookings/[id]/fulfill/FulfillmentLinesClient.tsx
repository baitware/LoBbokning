'use client';

import useSWR from 'swr';
import ConfirmButton from '@/components/ConfirmButton';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

type UIProduct = { id:string; name:string; sku:string; defaultPrice:number|null; storageUnit?:string|null };
type UIPackage = { id:string; name:string; sku?:string|null; defaultPrice:number|null; items:{ product:UIProduct; qty:number }[] };
type UILine = { id:string; qty:number; rawLabel:string; product?:UIProduct|null; package?:UIPackage|null };
type UIBooking = { id:string; pickupAt:string; returnAt:string; lines:UILine[] };

const fetcher = (u:string)=>fetch(u).then(r=>r.json());

function daysExclSundays(pickupAt?: string, returnAt?: string) {
  if (!pickupAt || !returnAt) return 1;
  const s = new Date(pickupAt), e = new Date(returnAt);
  const s0 = new Date(s.getFullYear(), s.getMonth(), s.getDate());
  const e0 = new Date(e.getFullYear(), e.getMonth(), e.getDate());
  let n=0; for (let d=new Date(s0); d<e0; d.setDate(d.getDate()+1)) { if (d.getDay()!==0) n++; }
  return Math.max(n,1);
}

export default function FulfillmentLinesClient({ bookingId }:{ bookingId:string }) {
  const r = useRouter();
  const { data, mutate, isLoading } = useSWR(`/api/ui/fulfillment/${bookingId}`, fetcher);
  const [err, setErr] = useState<string|null>(null);
  const [busy, setBusy] = useState<string|false>(false);
  const [add, setAdd] = useState<{ productId:string; packageId:string; rawLabel:string; qty:number }>({ productId:'', packageId:'', rawLabel:'', qty:1 });

  const booking: UIBooking | undefined = data?.booking;
  const products: UIProduct[] = data?.products || [];
  const packages: UIPackage[] = data?.packages || [];
  const lines: UILine[] = booking?.lines || [];

  const days = daysExclSundays(booking?.pickupAt, booking?.returnAt);
  const total = lines.reduce((sum,l)=>{
    const unit = l.package?.defaultPrice ?? l.product?.defaultPrice ?? 0;
    return sum + unit * l.qty * days;
  },0);

  async function addLine() {
    setErr(null);
    if (!add.productId && !add.packageId && !add.rawLabel.trim()) { setErr('Select a product/package or enter a label.'); return; }
    setBusy('add');
    const res = await fetch(`/api/bookings/${bookingId}/lines`, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        productId: add.productId || undefined,
        packageId: add.packageId || undefined,
        rawLabel: (!add.productId && !add.packageId) ? add.rawLabel : undefined,
        qty: add.qty,
      })
    });
    setBusy(false);
    if (!res.ok) { const j = await res.json().catch(()=>null); setErr(`(${res.status}) ${j?.error||'Failed'}`); return;}
    setAdd({ productId:'', packageId:'', rawLabel:'', qty:1 });
    await mutate(); r.refresh();
  }
  async function setQty(id:string, qty:number) {
    setErr(null); if (qty<1) return;
    setBusy(id);
    const res = await fetch(`/api/bookings/${bookingId}/lines`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ lineId:id, qty }) });
    setBusy(false); if (!res.ok){ const j=await res.json().catch(()=>null); setErr(`(${res.status}) ${j?.error||'Failed'}`); return;}
    await mutate(); r.refresh();
  }
  async function remove(id:string) {
    setErr(null);
    setBusy(id);
    const res = await fetch(`/api/bookings/${bookingId}/lines?lineId=${encodeURIComponent(id)}`, { method:'DELETE' });
    setBusy(false); if (!res.ok){ const j=await res.json().catch(()=>null); setErr(`(${res.status}) ${j?.error||'Failed'}`); return;}
    await mutate(); r.refresh();
  }

  return (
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
                <th>Unit (ex VAT)</th>
                <th className="w-px"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map(l=>(
                <tr key={l.id} className="border-b align-top">
                  <td className="py-2">
                    {l.package ? (
                      <div>
                        <div className="font-medium">{l.package.name} (Package)</div>
                        <ul className="text-xs text-gray-600 list-disc ml-5">
                          {l.package.items.map((pi,i)=>(<li key={i}>{pi.product.name} × {pi.qty}</li>))}
                        </ul>
                      </div>
                    ) : (
                      <div>{l.product?.name || l.rawLabel}</div>
                    )}
                  </td>
                  <td>{l.product?.storageUnit || (l.package ? '—' : '—')}</td>
                  <td>{l.product?.sku || l.package?.sku || '—'}</td>
                  <td>
                    <input type="number" min={1} value={l.qty} disabled={busy===l.id}
                      onChange={e=>setQty(l.id, Number(e.target.value||'1'))}
                      className="border rounded px-2 py-1 w-20" />
                  </td>
                  <td>{(l.package?.defaultPrice ?? l.product?.defaultPrice) ?? '—'}</td>
                  <td className="text-right">
                    <ConfirmButton confirmText="Remove this line?" onConfirm={()=>remove(l.id)}>
                      <span className={`text-xs px-2 py-1 cursor-pointer ${busy===l.id?'text-gray-400':'text-red-600 hover:underline'}`}>{busy===l.id?'Working…':'Remove'}</span>
                    </ConfirmButton>
                  </td>
                </tr>
              ))}
              {lines.length===0 && <tr><td colSpan={6} className="py-6 text-center text-gray-500">No items.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* Add item/package */}
      <div className="grid grid-cols-12 gap-2 items-end">
        <div className="col-span-4">
          <label className="text-xs">Product</label>
          <select value={add.productId} onChange={e=>setAdd(a=>({ ...a, productId:e.target.value, packageId:'', rawLabel:''}))} className="border rounded px-2 py-1 w-full">
            <option value="">—</option>
            {products.map(p=>(
              <option key={p.id} value={p.id}>{p.name} ({p.sku}) {p.defaultPrice!=null?`– ${p.defaultPrice}`:''}</option>
            ))}
          </select>
        </div>
        <div className="col-span-4">
          <label className="text-xs">Package</label>
          <select value={add.packageId} onChange={e=>setAdd(a=>({ ...a, packageId:e.target.value, productId:'', rawLabel:''}))} className="border rounded px-2 py-1 w-full">
            <option value="">—</option>
            {packages.map(pk=>(
              <option key={pk.id} value={pk.id}>{pk.name} {pk.defaultPrice!=null?`– ${pk.defaultPrice}`:''}</option>
            ))}
          </select>
        </div>
        <div className="col-span-3">
          <label className="text-xs">Free text label</label>
          <input value={add.rawLabel} onChange={e=>setAdd(a=>({ ...a, rawLabel:e.target.value, productId:'', packageId:''}))} className="border rounded px-2 py-1 w-full" placeholder="Custom item name" />
        </div>
        <div className="col-span-1">
          <label className="text-xs">Qty</label>
          <input type="number" min={1} value={add.qty} onChange={e=>setAdd(a=>({ ...a, qty:Number(e.target.value||'1')}))} className="border rounded px-2 py-1 w-full" />
        </div>
        <div className="col-span-12 flex justify-end">
          <button onClick={addLine} disabled={!!busy} className="px-3 py-2 bg-blue-600 text-white rounded">{busy?'Adding…':'Add'}</button>
        </div>
      </div>

      {/* Footer total */}
      <div className="flex justify-end text-sm text-gray-700">
        <div>Days billed: <span className="font-medium">{days}</span> • Total (ex VAT): <span className="font-semibold">{total}</span></div>
      </div>
    </section>
  );
}
