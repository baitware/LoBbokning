'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toDate } from '@/lib/date';
import DateRangePicker from '@/components/DateRangePicker';

export default function BookingMetaClient({
  bookingId,
  customer,
  pickupAt,
  returnAt,
  notesCustomer,
  title,
  paymentMethod,
  depositAmount,
}:{
  bookingId: string;
  customer?: { name?:string|null; email?:string|null; phone?:string|null; isStudent?: boolean } | null;
  pickupAt: string;
  returnAt: string;
  notesCustomer?: string | null;
  title?: string | null;
  paymentMethod?: 'CARD' | 'INVOICE' | null;
  depositAmount?: number | null;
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
    isStudent: !!customer?.isStudent,  // ← NEW
    pickupDate: toDate(pickupAt),
    returnDate: toDate(returnAt),
    notesCustomer: notesCustomer||'',
    paymentMethod: paymentMethod || 'INVOICE' as 'CARD' | 'INVOICE',
  });

  function broadcastStudent(v:boolean) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('booking-student-changed', { detail: v }));
    }
  }

  function broadcastDateChange() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('booking-dates-changed', { 
        detail: { pickupDate: form.pickupDate, returnDate: form.returnDate }
      }));
    }
  }

  function isSunday(dateStr: string): boolean {
    if (!dateStr) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getDay() === 0;
  }

  function set<K extends keyof typeof form>(k: K, v: typeof form[K]) {
    // Validate Sunday dates
    if ((k === 'pickupDate' || k === 'returnDate') && typeof v === 'string' && v) {
      if (isSunday(v)) {
        setErr('Pickup/return cannot be on Sundays. Closed Sundays.');
        return;
      }
    }
    
    // Special handling for return date validation
    if (k === 'returnDate' && typeof v === 'string' && v && form.pickupDate) {
      const pickup = new Date(form.pickupDate);
      const returnDate = new Date(v);
      if (returnDate <= pickup) {
        // Auto-adjust return date to 1 day after pickup
        const nextDay = new Date(pickup);
        nextDay.setDate(nextDay.getDate() + 1);
        // Skip Sundays
        if (nextDay.getDay() === 0) {
          nextDay.setDate(nextDay.getDate() + 1);
        }
        const adjustedDate = nextDay.toISOString().slice(0, 10);
        setForm(prev => ({ ...prev, [k]: adjustedDate as any }));
        broadcastDateChange();
        setErr(undefined);
        return;
      }
    }

    // Special handling for pickup date validation
    if (k === 'pickupDate' && typeof v === 'string' && v && form.returnDate) {
      const pickup = new Date(v);
      const returnDate = new Date(form.returnDate);
      if (returnDate <= pickup) {
        // Auto-adjust return date to 1 day after pickup
        const nextDay = new Date(pickup);
        nextDay.setDate(nextDay.getDate() + 1);
        // Skip Sundays
        if (nextDay.getDay() === 0) {
          nextDay.setDate(nextDay.getDate() + 1);
        }
        const adjustedReturnDate = nextDay.toISOString().slice(0, 10);
        setForm(prev => ({ ...prev, [k]: v, returnDate: adjustedReturnDate }));
        broadcastDateChange();
        setErr(undefined);
        return;
      }
    }
    
    setErr(undefined);
    setForm(prev => ({ ...prev, [k]: v }));
    
    // Broadcast date changes for live price updates
    if (k === 'pickupDate' || k === 'returnDate') {
      broadcastDateChange();
    }
    
    // Broadcast payment method changes for deposit calculation
    if (k === 'paymentMethod') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('booking-payment-changed', { detail: v }));
      }
    }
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
        isStudent: form.isStudent,
        pickupDate:form.pickupDate,
        returnDate:form.returnDate,
        notesCustomer:form.notesCustomer,
        paymentMethod: form.paymentMethod,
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
        <DateRangePicker
          pickupDate={form.pickupDate}
          returnDate={form.returnDate}
          onPickupChange={(date) => set('pickupDate', date)}
          onReturnChange={(date) => set('returnDate', date)}
        />
        <div className="text-[11px] text-gray-500 mt-2">
          Pickup/return at 12:00. Closed Sundays. Click dates to select range.
        </div>
      </section>

      {/* Notes / Title / Payment */}
      <section className="bg-white rounded-xl shadow p-4 space-y-2">
        <h2 className="font-bold">Booking</h2>
        <div>
          <label className="text-xs">Title</label>
          <input value={form.title} onChange={e=>set('title', e.target.value)} className="border rounded px-2 py-1 w-full" />
        </div>
        <div>
          <label className="text-xs">Payment Method</label>
          <select 
            value={form.paymentMethod} 
            onChange={e=>set('paymentMethod', e.target.value as 'CARD' | 'INVOICE')} 
            className="border rounded px-2 py-1 w-full"
          >
            <option value="INVOICE">Invoice</option>
            <option value="CARD">Card (with deposit)</option>
          </select>
          {form.paymentMethod === 'CARD' && (
            <div className="text-[11px] text-blue-600 mt-1">
              A deposit equal to 1 day's cost will be added to the booking.
            </div>
          )}
        </div>
        <div>
          <label className="text-xs">Notes</label>
          <textarea rows={3} value={form.notesCustomer} onChange={e=>set('notesCustomer', e.target.value)} className="border rounded px-2 py-1 w-full" />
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
