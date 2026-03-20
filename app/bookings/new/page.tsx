'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Search, User, Users } from 'lucide-react';
import DateRangePicker from '@/components/DateRangePicker';
import { createNoonISO, isSunday } from '@/lib/api-utils';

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
        pickupAt: createNoonISO(pickupDate),
        returnAt: createNoonISO(returnDate),
      })
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) { setErr(json.error || 'Failed'); return; }
    // New bookings should go directly to fulfillment for editing
    r.push(`/bookings/${json.booking.id}/fulfill`);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-gray-900">New booking</h1>
      {err && <div className="p-3 bg-red-50 text-red-700 rounded border border-red-200 text-sm">{err}</div>}
      <form onSubmit={submit} className="bg-white border border-gray-200 rounded-md p-4 space-y-4 max-w-3xl">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Title</label>
          <input name="title" className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
        </div>

        {/* Customer Search Section */}
        <div className="space-y-3 p-4 bg-gray-50 border border-gray-200 rounded-md">
          <div className="flex items-center gap-2">
            <Users size={14} className="text-gray-500" />
            <h3 className="text-sm font-semibold text-gray-900">Customer Information</h3>
          </div>
          
          {/* Customer Search */}
          <div className="relative">
            <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Search existing customer</label>
            <div className="relative mt-1">
              <Search className="absolute left-2 top-2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                onFocus={() => customerSearch.length >= 2 && setShowCustomerDropdown(true)}
                className="w-full pl-8 pr-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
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
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-md max-h-60 overflow-y-auto">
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Customer name</label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Full name"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Customer email *</label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => handleEmailChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                placeholder="email@example.com"
              />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Phone</label>
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Phone number"
              />
            </div>
          </div>
        </div>

        {/* Booking Dates */}
        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Booking Dates *</label>
          <DateRangePicker
            pickupDate={pickupDate}
            returnDate={returnDate}
            onPickupChange={(date) => setPickupDate(date)}
            onReturnChange={(date) => setReturnDate(date)}
          />
          <div className="text-xs text-gray-500">We pick up/return at 12:00. Closed Sundays.</div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Notes</label>
          <textarea name="notes" rows={3} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
        </div>

        <div className="flex justify-end gap-2">
          <a href="/bookings" className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">Cancel</a>
          <button className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50" disabled={busy}>
            {busy ? 'Creating…' : 'Create booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
