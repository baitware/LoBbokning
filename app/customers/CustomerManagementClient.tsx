'use client';

import { useState } from 'react';
import useSWR from 'swr';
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

const PAGE_SIZE = 100;

export default function CustomerManagementClient() {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data, error, mutate } = useSWR<{ customers: Customer[] }>(
    searchQuery.length >= 2 ? `/api/customers?q=${encodeURIComponent(searchQuery)}&limit=50` : null,
    fetcher
  );

  const { data: allCustomers, mutate: mutateAll } = useSWR<{ customers: Customer[]; total: number; page: number; limit: number }>(
    searchQuery.length < 2 ? `/api/customers/all?page=${page}&limit=${PAGE_SIZE}` : null,
    fetcher
  );

  const customers = data?.customers || allCustomers?.customers || [];
  const isLoading = (!data && !allCustomers && !error);
  const totalCustomers = allCustomers?.total ?? 0;
  const totalPages = Math.ceil(totalCustomers / PAGE_SIZE);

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
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-1 max-w-lg">
          <input
            type="text"
            placeholder="Search customers by name, email, section, or committee..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(0); }}
            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
          {searchQuery.length > 0 && searchQuery.length < 2 && (
            <p className="text-sm text-gray-500 mt-1">Type at least 2 characters to search</p>
          )}
        </div>
        
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Add Customer
        </button>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-8">
          <div className="text-gray-500">Loading customers...</div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="text-red-800">Failed to load customers. Please try again.</div>
        </div>
      )}

      {/* No Results */}
      {!isLoading && !error && customers.length === 0 && searchQuery.length >= 2 && (
        <div className="text-center py-8">
          <div className="text-gray-500">No customers found matching "{searchQuery}"</div>
        </div>
      )}

      {/* Customer Table */}
      {!isLoading && customers.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/4">
                    Customer
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                    Contact
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Status
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                    Organization
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                    Bookings
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Revenue
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Last Booking
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">{customer.name}</div>
                        <div className="text-sm text-gray-500 truncate">{customer.email}</div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-sm text-gray-900 truncate">
                        {customer.phone || 'No phone'}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded ${
                        customer.isStudent
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {customer.isStudent ? 'Student' : 'Regular'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {customer.isStudent && (customer.section || customer.committee) ? (
                        <div className="text-sm min-w-0">
                          {customer.section && (
                            <div className="text-gray-900 truncate">{customer.section.name}</div>
                          )}
                          {customer.committee && (
                            <div className="text-gray-500 text-xs truncate">{customer.committee.name}</div>
                          )}
                        </div>
                      ) : customer.isStudent ? (
                        <span className="text-xs text-gray-400">No assignment</span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-sm text-gray-900">
                      {customer.totalBookings || customer._count.bookings}
                    </td>
                    <td className="px-3 py-2 text-sm text-gray-900">
                      {formatCurrency(customer.totalRevenue || 0)}
                    </td>
                    <td className="px-3 py-2 text-sm text-gray-500">
                      {formatDate(customer.lastBookingAt || null)}
                    </td>
                    <td className="px-3 py-2 text-sm text-gray-500">
                      <button
                        onClick={() => setEditingCustomer(customer)}
                        className="text-blue-600 hover:text-blue-900 mr-3"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setHistoryCustomer(customer)}
                        className="text-gray-600 hover:text-gray-900"
                      >
                        History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Count / Pagination */}
      {!isLoading && customers.length > 0 && (
        <div className="flex items-center justify-between text-sm text-gray-500">
          {searchQuery.length >= 2 ? (
            <span>Found {customers.length} customers</span>
          ) : (
            <>
              <span>
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCustomers)} of {totalCustomers} customers
              </span>
              {totalPages > 1 && (
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded disabled:opacity-40 hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <span className="px-2 py-1">Page {page + 1} / {totalPages}</span>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                    className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded disabled:opacity-40 hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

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