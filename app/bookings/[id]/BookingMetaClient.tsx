'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toDate } from '@/lib/date';
import DateRangePicker from '@/components/DateRangePicker';
import CustomerSearch from '@/components/CustomerSearch';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  isStudent: boolean;
  _count: {
    bookings: number;
  };
}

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
  customer?: { id: string; name?:string|null; email?:string|null; phone?:string|null; isStudent?: boolean; _count?: { bookings: number } } | null;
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

  // Convert customer to the format expected by CustomerSearch
  const initialCustomer: Customer | null = customer ? {
    id: customer.id,
    name: customer.name || '',
    email: customer.email || '',
    phone: customer.phone,
    isStudent: customer.isStudent || false,
    _count: customer._count || { bookings: 0 }
  } : null;

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(initialCustomer);

  const [form, setForm] = useState({
    title: title||'',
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
    if (busy) return;
    
    if (!selectedCustomer) {
      setErr('Please select a customer');
      return;
    }

    setBusy(true);
    setErr(undefined);
    
    const res = await fetch(`/api/bookings/${bookingId}/meta`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        customerId: selectedCustomer.id,
        pickupDate: form.pickupDate,
        returnDate: form.returnDate,
        notesCustomer: form.notesCustomer,
        paymentMethod: form.paymentMethod,
      })
    });
    const j = await res.json().catch(()=> ({}));
    setBusy(false);
    if (!res.ok) { setErr(j?.error || 'Failed to save'); return; }
    r.refresh();
  }

  return (
    <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Customer */}
      <section className="bg-white border border-gray-200 rounded-md p-4 space-y-3">
        <h2 className="text-sm font-semibold text-gray-900">Customer</h2>
        <CustomerSearch
          selectedCustomer={selectedCustomer}
          onCustomerSelect={(customer) => {
            setSelectedCustomer(customer);
            if (customer) broadcastStudent(customer.isStudent);
          }}
          onCustomerCreate={() => {}}
        />
      </section>

      {/* Dates */}
      <section className="bg-white border border-gray-200 rounded-md p-4 space-y-3">
        <h2 className="text-sm font-semibold text-gray-900">Dates</h2>
        <DateRangePicker
          pickupDate={form.pickupDate}
          returnDate={form.returnDate}
          onPickupChange={(date) => set('pickupDate', date)}
          onReturnChange={(date) => set('returnDate', date)}
        />
        <p className="text-xs text-gray-400">Pickup/return at 12:00. Closed Sundays.</p>
      </section>

      {/* Details */}
      <section className="bg-white border border-gray-200 rounded-md p-4 space-y-3">
        <h2 className="text-sm font-semibold text-gray-900">Details</h2>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Title</label>
          <input
            value={form.title}
            onChange={e => set('title', e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Payment method</label>
          <select
            value={form.paymentMethod}
            onChange={e => set('paymentMethod', e.target.value as 'CARD' | 'INVOICE')}
            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="INVOICE">Invoice</option>
            <option value="CARD">Card (with deposit)</option>
          </select>
          {form.paymentMethod === 'CARD' && (
            <p className="text-xs text-blue-600">Deposit = 1 day's rental cost.</p>
          )}
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Notes</label>
          <textarea
            rows={3}
            value={form.notesCustomer}
            onChange={e => set('notesCustomer', e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </section>

      {/* Error + Save */}
      <div className="md:col-span-3 flex justify-end items-center gap-3">
        {err && (
          <div className="flex-1 px-3 py-1.5 text-sm bg-red-50 text-red-700 border border-red-200 rounded">{err}</div>
        )}
        <button
          disabled={busy}
          className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
