'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Search } from 'lucide-react';
import CustomerEditModal from '@/components/CustomerEditModal';
import CustomerHistoryModal from '@/components/CustomerHistoryModal';
import { formatDateHuman } from '@/lib/date-format';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  isStudent: boolean;
  sectionId?: string | null;
  committeeId?: string | null;
  section?: {
    id: string;
    name: string;
  } | null;
  committee?: {
    id: string;
    name: string;
  } | null;
  totalBookings: number;
  totalRevenue: number;
  lastBookingAt?: string | null;
  createdAt: string;
  _count: {
    bookings: number;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function CustomerManagementClient() {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data, error, mutate } = useSWR<{ customers: Customer[] }>(
    searchQuery.length >= 2 ? `/api/customers?q=${encodeURIComponent(searchQuery)}&limit=50` : null,
    fetcher
  );

  const { data: allCustomers, mutate: mutateAll } = useSWR<{ customers: Customer[] }>(
    searchQuery.length < 2 ? '/api/customers/all' : null,
    fetcher
  );

  const customers = data?.customers || allCustomers?.customers || [];
  const isLoading = (!data && !allCustomers && !error);

  const handleCustomerUpdate = () => {
    mutate();
    mutateAll();
    setEditingCustomer(null);
  };

  const handleCustomerCreate = () => {
    mutate();
    mutateAll();
    setShowCreateModal(false);
  };

  const formatCurrency = (cents: number) => {
    return `${(cents / 100).toFixed(2)} kr`;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return formatDateHuman(dateString);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="w-full flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search customers by name, email, section, or committee"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-gray-200 bg-gray-50 px-9 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            {searchQuery.length > 0 && searchQuery.length < 2 && (
              <p className="mt-2 text-xs text-gray-500">Type at least 2 characters to search</p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              Add customer
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        {isLoading && (
          <div className="p-8 text-center text-sm text-gray-500">Loading customers…</div>
        )}

        {error && (
          <div className="border-b border-red-100 bg-red-50 p-4 text-sm text-red-700">
            Failed to load customers. Please try again.
          </div>
        )}

        {!isLoading && !error && customers.length === 0 && (
          <div className="p-8 text-center text-sm text-gray-500">
            {searchQuery.length >= 2
              ? <>No customers found matching “{searchQuery}”.</>
              : 'No customers yet.'}
          </div>
        )}

        {!isLoading && !error && customers.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100 text-sm">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Customer</th>
                  <th className="px-4 py-3 text-left font-semibold">Contact</th>
                  <th className="px-4 py-3 text-left font-semibold">Status</th>
                  <th className="px-4 py-3 text-left font-semibold">Organization</th>
                  <th className="px-4 py-3 text-left font-semibold">Bookings</th>
                  <th className="px-4 py-3 text-left font-semibold">Revenue</th>
                  <th className="px-4 py-3 text-left font-semibold">Last booking</th>
                  <th className="px-4 py-3 text-left font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-gray-900">
                {customers.map((customer) => (
                  <tr key={customer.id} className="transition hover:bg-gray-50">
                    <td className="px-4 py-4">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900">{customer.name}</p>
                        <p className="text-xs text-gray-500">{customer.email}</p>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-gray-600">
                      {customer.phone || <span className="text-xs text-gray-400">No phone</span>}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                          customer.isStudent
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {customer.isStudent ? 'Student' : 'Regular'}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600">
                      {customer.isStudent && (customer.section || customer.committee) ? (
                        <div className="space-y-0.5">
                          {customer.section && (
                            <p className="font-medium text-gray-900">{customer.section.name}</p>
                          )}
                          {customer.committee && (
                            <p className="text-xs text-gray-500">{customer.committee.name}</p>
                          )}
                        </div>
                      ) : customer.isStudent ? (
                        <span className="text-xs text-gray-400">No assignment</span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4 font-medium">
                      {customer.totalBookings || customer._count.bookings}
                    </td>
                    <td className="px-4 py-4 font-medium">{formatCurrency(customer.totalRevenue || 0)}</td>
                    <td className="px-4 py-4 text-gray-500">{formatDate(customer.lastBookingAt || null)}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setEditingCustomer(customer)}
                          className="inline-flex items-center rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-400"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setHistoryCustomer(customer)}
                          className="inline-flex items-center rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-600 hover:border-gray-300"
                        >
                          History
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && customers.length > 0 && (
          <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
            {searchQuery.length >= 2
              ? `Found ${customers.length} customers`
              : `Showing ${customers.length} customers`}
          </div>
        )}
      </section>

      {/* Customer History Modal */}
      {historyCustomer && (
        <CustomerHistoryModal
          customerId={historyCustomer.id}
          customerName={historyCustomer.name}
          onClose={() => setHistoryCustomer(null)}
        />
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <CustomerEditModal
          customer={editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSave={handleCustomerUpdate}
        />
      )}

      {/* Create Customer Modal */}
      {showCreateModal && (
        <CustomerEditModal
          customer={null}
          onClose={() => setShowCreateModal(false)}
          onSave={handleCustomerCreate}
        />
      )}
    </div>
  );
}
