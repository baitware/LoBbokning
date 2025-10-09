'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

function atNoonLocalISO(dateStr: string) {
  // dateStr = 'YYYY-MM-DD'
  const [y, m, d] = dateStr.split('-').map(Number);
  // construct in local time at 12:00
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
  return dt.toISOString();
}
function isSunday(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  return dt.getDay() === 0;
}

export default function NewBookingPage() {
  const r = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string|undefined>();
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(undefined);
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title')||'').trim();
    const customerName = String(fd.get('customerName')||'').trim();
    const customerEmail = String(fd.get('customerEmail')||'').trim();
    const customerPhone = String(fd.get('customerPhone')||'').trim();
    const notesCustomer = String(fd.get('notes')||'').trim();

    if (!customerEmail || !pickupDate || !returnDate) return setErr('Email, pickup and return are required.');
    if (isSunday(pickupDate) || isSunday(returnDate)) return setErr('We are closed on Sundays. Please choose other dates.');
    const p = new Date(pickupDate); const rdt = new Date(returnDate);
    if (rdt <= p) return setErr('Return must be after pickup.');

    setBusy(true);
    const res = await fetch('/api/bookings', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        title, customerName, customerEmail, customerPhone, notesCustomer,
        pickupAt: atNoonLocalISO(pickupDate),
        returnAt: atNoonLocalISO(returnDate),
      })
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) { setErr(json.error || 'Failed'); return; }
    r.push(`/bookings/${json.booking.id}`);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">New booking</h1>
      {err && <div className="p-3 bg-red-50 text-red-700 rounded border border-red-200 text-sm">{err}</div>}
      <form onSubmit={submit} className="bg-white rounded-xl shadow p-4 grid grid-cols-2 gap-4 max-w-3xl">
        <div className="col-span-2">
          <label className="text-xs">Title</label>
          <input name="title" className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Customer name</label>
          <input name="customerName" className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Customer email *</label>
          <input name="customerEmail" type="email" required className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Phone</label>
          <input name="customerPhone" className="border rounded px-2 py-1 w-full" />
        </div>

        <div>
          <label className="text-xs">Pickup date *</label>
          <input
            type="date"
            required
            value={pickupDate}
            onChange={(e)=>setPickupDate(e.target.value)}
            className="border rounded px-2 py-1 w-full"
          />
          <div className="text-[11px] text-gray-500 mt-1">We pick up/return at 12:00. Closed Sundays.</div>
        </div>
        <div>
          <label className="text-xs">Return date *</label>
          <input
            type="date"
            required
            value={returnDate}
            onChange={(e)=>setReturnDate(e.target.value)}
            className="border rounded px-2 py-1 w-full"
          />
        </div>

        <div className="col-span-2">
          <label className="text-xs">Notes</label>
          <textarea name="notes" rows={3} className="border rounded px-2 py-1 w-full" />
        </div>
        <div className="col-span-2 flex justify-end gap-2">
          <a href="/bookings" className="px-3 py-2 border rounded">Cancel</a>
          <button className="px-3 py-2 bg-blue-600 text-white rounded" disabled={busy}>
            {busy?'Creating…':'Create booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
