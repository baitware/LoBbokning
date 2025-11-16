'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Search, User, Users } from 'lucide-react';
import DateRangePicker from '@/components/DateRangePicker';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isStudent: boolean;
  totalBookings: number;
  section?: { name: string } | null;
  committee?: { name: string } | null;
}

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
  
  // Customer search and selection
  const [customerSearch, setCustomerSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Search customers as user types
  useEffect(() => {
    if (customerSearch.length < 2) {
      setCustomers([]);
      setShowCustomerDropdown(false);
      return;
    }

    const searchCustomers = async () => {
      try {
        const res = await fetch(`/api/customers?search=${encodeURIComponent(customerSearch)}`);
        if (res.ok) {
          const data = await res.json();
          setCustomers(data.customers || []);
          setShowCustomerDropdown(true);
        }
      } catch (error) {
        console.error('Error searching customers:', error);
      }
    };

    const timeoutId = setTimeout(searchCustomers, 300);
    return () => clearTimeout(timeoutId);
  }, [customerSearch]);

  // Hide dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setShowCustomerDropdown(false);
    if (showCustomerDropdown) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showCustomerDropdown]);

  const selectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerName(customer.name);
    setCustomerEmail(customer.email);
    setCustomerPhone(customer.phone || '');
    setCustomerSearch(customer.name);
    setShowCustomerDropdown(false);
  };

  const clearCustomerSelection = () => {
    setSelectedCustomer(null);
    setCustomerName('');
    setCustomerEmail('');
    setCustomerPhone('');
    setCustomerSearch('');
  };

  // Handle manual email changes
  const handleEmailChange = (email: string) => {
    setCustomerEmail(email);
    // If manually editing email, clear the selected customer
    if (selectedCustomer && email !== selectedCustomer.email) {
      setSelectedCustomer(null);
    }
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(undefined);
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title')||'').trim();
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
        title,
        customerName,
        customerEmail,
        customerPhone,
        notesCustomer,
        pickupAt: atNoonLocalISO(pickupDate),
        returnAt: atNoonLocalISO(returnDate),
      })
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch (parseErr) {
      json = null;
    }
    setBusy(false);
    if (!res.ok || !json?.ok) {
      const message = json?.error || `Failed (${res.status})`;
      setErr(message);
      return;
    }
    // New bookings should go directly to preparation for editing
    r.push(`/bookings/${json.booking.id}/prep`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/bookings"
          className="inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
        >
          Back to calendar
        </Link>
        <h1 className="text-3xl font-semibold text-gray-900">New booking</h1>
      </div>

      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>
      )}

      <form onSubmit={submit} className="space-y-6 rounded-xl border bg-white px-5 py-4 shadow-sm max-w-3xl">
        <div>
          <label className="text-xs text-gray-600">Title</label>
          <input name="title" className="mt-1 w-full rounded border px-3 py-2" placeholder="Internal name" />
        </div>

        {/* Customer Search Section */}
        <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-gray-600" />
            <h3 className="font-medium">Customer Information</h3>
          </div>
          
          {/* Customer Search */}
          <div className="relative">
            <label className="text-xs text-gray-600">Search existing customer</label>
            <div className="relative">
              <Search className="absolute left-2 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                onFocus={() => customerSearch.length >= 2 && setShowCustomerDropdown(true)}
                className="border rounded px-8 py-2 w-full"
              />
              {selectedCustomer && (
                <button
                  type="button"
                  onClick={clearCustomerSelection}
                  className="absolute right-2 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              )}
            </div>
            
            {/* Customer Dropdown */}
            {showCustomerDropdown && customers.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {customers.map((customer) => (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => selectCustomer(customer)}
                    className="w-full px-3 py-2 text-left hover:bg-gray-50 border-b last:border-b-0"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{customer.name}</div>
                        <div className="text-sm text-gray-600">{customer.email}</div>
                        {(customer.section || customer.committee) && (
                          <div className="text-xs text-blue-600">
                            {customer.section?.name} {customer.committee?.name}
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        {customer.totalBookings} bookings
                        {customer.isStudent && <span className="ml-1 text-blue-600">Student</span>}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected Customer Display */}
          {selectedCustomer && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded">
              <User className="w-4 h-4 text-blue-600" />
              <div className="flex-1">
                <div className="font-medium text-blue-900">{selectedCustomer.name}</div>
                <div className="text-sm text-blue-700">{selectedCustomer.email}</div>
                {(selectedCustomer.section || selectedCustomer.committee) && (
                  <div className="text-xs text-blue-600">
                    {selectedCustomer.section?.name} {selectedCustomer.committee?.name}
                  </div>
                )}
              </div>
              <div className="text-xs text-blue-600">
                {selectedCustomer.totalBookings} previous bookings
                {selectedCustomer.isStudent && <div>Student pricing</div>}
              </div>
            </div>
          )}

          {/* Customer Input Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs">Customer name</label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="border rounded px-2 py-1 w-full"
                placeholder="Full name"
              />
            </div>
            <div>
              <label className="text-xs">Customer email *</label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => handleEmailChange(e.target.value)}
                className="border rounded px-2 py-1 w-full"
                placeholder="email@example.com"
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs">Phone</label>
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="border rounded px-2 py-1 w-full"
                placeholder="Phone number"
              />
            </div>
          </div>
        </div>

        {/* Booking Dates */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">Booking dates *</label>
          <DateRangePicker
            pickupDate={pickupDate}
            returnDate={returnDate}
            onPickupChange={(date) => setPickupDate(date)}
            onReturnChange={(date) => setReturnDate(date)}
          />
          <div className="text-xs text-gray-500">Pickup/return at 12:00. Closed Sundays.</div>
        </div>

        <div>
          <label className="text-xs text-gray-600">Notes</label>
          <textarea name="notes" rows={3} className="mt-1 w-full rounded border px-3 py-2" placeholder="Internal notes" />
        </div>
        
        <div className="flex justify-end gap-3">
          <Link href="/bookings" className="inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400">
            Cancel
          </Link>
          <button
            className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            disabled={busy}
          >
            {busy ? 'Creating…' : 'Create booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
