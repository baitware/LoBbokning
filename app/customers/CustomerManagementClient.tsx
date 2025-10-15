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
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-1 max-w-lg">
          <input
            type="text"
            placeholder="Search customers by name, email, section, or committee..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {searchQuery.length > 0 && searchQuery.length < 2 && (
            <p className="text-sm text-gray-500 mt-1">Type at least 2 characters to search</p>
          )}
        </div>
        
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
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
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/4">
                    Customer
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                    Contact
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                    Organization
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                    Bookings
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Revenue
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Last Booking
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/8">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-gray-50">
                    <td className="px-4 py-4">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">{customer.name}</div>
                        <div className="text-sm text-gray-500 truncate">{customer.email}</div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="text-sm text-gray-900 truncate">
                        {customer.phone || 'No phone'}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        customer.isStudent 
                          ? 'bg-blue-100 text-blue-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {customer.isStudent ? 'Student' : 'Regular'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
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
                    <td className="px-4 py-4 text-sm text-gray-900">
                      {customer.totalBookings || customer._count.bookings}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-900">
                      {formatCurrency(customer.totalRevenue || 0)}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {formatDate(customer.lastBookingAt || null)}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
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

      {/* Show total count */}
      {!isLoading && customers.length > 0 && (
        <div className="text-sm text-gray-500 text-center">
          {searchQuery.length >= 2 ? `Found ${customers.length} customers` : `Total: ${customers.length} customers`}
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