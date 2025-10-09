'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toDate } from '@/lib/date';

export default function BookingMetaClient({
  bookingId,
  customer,
  pickupAt,
  returnAt,
  notesCustomer,
  title,
}:{
  bookingId: string;
  customer?: { name?:string|null; email?:string|null; phone?:string|null } | null;
  pickupAt: string;
  returnAt: string;
  notesCustomer?: string | null;
  title?: string | null;
}) {
  const r = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string|undefined>();

  // helpers to prefill date-only from DateTime
  function toDateInput(s?: string) {
    if (!s) return '';
    const d = new Date(s);
    const y = d.getFullYear();
    const m = String(d.getMonth()+1).padStart(2,'0');
    const da = String(d.getDate()).padStart(2,'0');
    return `${y}-${m}-${da}`;
  }

  const [form, setForm] = useState({
    title: title||'',
    customerName: customer?.name||'',
    customerEmail: customer?.email||'',
    customerPhone: customer?.phone||'',
    isStudent: !!(customer as any)?.isStudent,  // ← NEW
    pickupDate: toDate(pickupAt),
    returnDate: toDate(returnAt),
    notesCustomer: notesCustomer||''
  });

  function broadcastStudent(v:boolean) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('booking-student-changed', { detail: v }));
    }
  }

  function set<K extends keyof typeof form>(k: K, v: typeof form[K]) {
    setForm(prev => ({ ...prev, [k]: v }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr(undefined);
    setBusy(true);
    const res = await fetch(`/api/bookings/${bookingId}/meta`, {
      method:'PATCH',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        title:form.title,
        customerName:form.customerName,
        customerEmail:form.customerEmail,
        customerPhone:form.customerPhone,
        isStudent: form.isStudent,              // ← NEW
        pickupDate:form.pickupDate,
        returnDate:form.returnDate,
        notesCustomer:form.notesCustomer
      })
    });
    const j = await res.json().catch(()=> ({}));
    setBusy(false);
    if (!res.ok) { setErr(j?.error || 'Failed to save'); return; }
    r.refresh();
  }

  return (
    <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Customer */}
      <section className="bg-white rounded-xl shadow p-4 space-y-2">
        <h2 className="font-bold">Customer</h2>
        <div>
          <label className="text-xs">Name</label>
          <input value={form.customerName} onChange={e=>set('customerName', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Email</label>
          <input type="email" value={form.customerEmail} onChange={e=>set('customerEmail', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Phone</label>
          <input value={form.customerPhone} onChange={e=>set('customerPhone', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
        <div className="flex items-center gap-2 mt-1">
          <input
            id="isStudent"
            type="checkbox"
            checked={form.isStudent}
            onChange={e => { set('isStudent', e.target.checked); broadcastStudent(e.target.checked); }}
          />
          <label htmlFor="isStudent" className="text-sm">Student</label>
        </div>
      </section>

      {/* Dates */}
      <section className="bg-white rounded-xl shadow p-4 space-y-2">
        <h2 className="font-bold">Dates</h2>
        <div>
          <label className="text-xs">Pickup date</label>
          <input type="date" value={form.pickupDate} onChange={e=>set('pickupDate', e.target.value)} className="border rounded px-2 py-1 w-full" />
          <div className="text-[11px] text-gray-500 mt-1">Pickup/return at 12:00. Closed Sundays.</div>
        </div>
        <div>
          <label className="text-xs">Return date</label>
          <input type="date" value={form.returnDate} onChange={e=>set('returnDate', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
      </section>

      {/* Notes / Title */}
      <section className="bg-white rounded-xl shadow p-4 space-y-2">
        <h2 className="font-bold">Booking</h2>
        <div>
          <label className="text-xs">Title</label>
          <input value={form.title} onChange={e=>set('title', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Notes</label>
          <textarea rows={5} value={form.notesCustomer} onChange={e=>set('notesCustomer', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
      </section>

      {/* Error + Save */}
      <div className="md:col-span-3 flex justify-end items-center gap-3">
        {err && <div className="px-3 py-2 text-sm bg-red-50 text-red-700 border border-red-200 rounded">{err}</div>}
        <button disabled={busy} className="px-3 py-2 bg-blue-600 text-white rounded">{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  );
}
