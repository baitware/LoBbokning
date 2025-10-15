'use client';

import { useState } from 'react';
import { useSWRConfig } from 'swr';
import useSWR from 'swr';
import { formatDateHuman } from '@/lib/date-format';

interface Section {
  id: string;
  name: string;
  active: boolean;
  committees: Committee[];
}

interface Committee {
  id: string;
  name: string;
  active: boolean;
  sectionId: string;
}

interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  isStudent: boolean;
  sectionId?: string | null;
  committeeId?: string | null;
  totalBookings?: number;
  totalRevenue?: number;
  lastBookingAt?: string | null;
  createdAt?: string;
}

interface CustomerEditModalProps {
  customer: Customer | null; // null means create new customer
  onClose: () => void;
  onSave: () => void;
}

const fetcher = (url: string) => fetch(url).then(res => res.json())

export default function CustomerEditModal({ customer, onClose, onSave }: CustomerEditModalProps) {
  const [formData, setFormData] = useState({
    name: customer?.name || '',
    email: customer?.email || '',
    phone: customer?.phone || '',
    isStudent: customer?.isStudent || false,
    sectionId: customer?.sectionId || '',
    committeeId: customer?.committeeId || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { mutate } = useSWRConfig();

  // Fetch sections and committees
  const { data: sections } = useSWR<Section[]>('/api/sections', fetcher);

  // Get committees for selected section
  const selectedSection = sections?.find(s => s.id === formData.sectionId);
  const availableCommittees = selectedSection?.committees || [];

  // Reset committee when section changes
  const handleSectionChange = (sectionId: string) => {
    setFormData({ 
      ...formData, 
      sectionId, 
      committeeId: '' // Reset committee when section changes
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.name) {
      setError('Name and email are required');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const url = customer ? `/api/customers/${customer.id}` : '/api/customers';
      const method = customer ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone || null,
          isStudent: formData.isStudent,
          sectionId: formData.sectionId || null,
          committeeId: formData.committeeId || null,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Invalidate related caches
        mutate('/api/customers/all');
        mutate((key) => typeof key === 'string' && key.startsWith('/api/customers?q='));
        onSave();
      } else {
        setError(data.error || 'Failed to save customer');
      }
    } catch (err) {
      setError('Failed to save customer');
    } finally {
      setLoading(false);
    }
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={handleOverlayClick}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-900">
              {customer ? 'Edit Customer' : 'Create Customer'}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <div className="text-red-800 text-sm">{error}</div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="flex items-center">
              <input
                id="isStudent"
                type="checkbox"
                checked={formData.isStudent}
                onChange={(e) => setFormData({ ...formData, isStudent: e.target.checked })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="isStudent" className="ml-2 block text-sm text-gray-700">
                Student (for pricing discounts)
              </label>
            </div>

            {formData.isStudent && (
              <>
                <div>
                  <label htmlFor="section" className="block text-sm font-medium text-gray-700 mb-1">
                    Section
                  </label>
                  <select
                    id="section"
                    value={formData.sectionId}
                    onChange={(e) => handleSectionChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">No section</option>
                    {sections?.filter(s => s.active).map(section => (
                      <option key={section.id} value={section.id}>
                        {section.name}
                      </option>
                    ))}
                  </select>
                </div>

                {formData.sectionId && availableCommittees.length > 0 && (
                  <div>
                    <label htmlFor="committee" className="block text-sm font-medium text-gray-700 mb-1">
                      Committee
                    </label>
                    <select
                      id="committee"
                      value={formData.committeeId}
                      onChange={(e) => setFormData({ ...formData, committeeId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">No committee</option>
                      {availableCommittees.filter(c => c.active).map(committee => (
                        <option key={committee.id} value={committee.id}>
                          {committee.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            {customer && (
              <div className="bg-gray-50 rounded-md p-3">
                <div className="text-sm text-gray-600">
                  <div><strong>Total Bookings:</strong> {customer.totalBookings || 0}</div>
                  <div><strong>Total Revenue:</strong> {((customer.totalRevenue || 0) / 100).toFixed(2)} kr</div>
                  <div><strong>Member Since:</strong> {customer.createdAt ? formatDateHuman(customer.createdAt) : 'Unknown'}</div>
                  {customer.lastBookingAt && (
                    <div><strong>Last Booking:</strong> {formatDateHuman(customer.lastBookingAt)}</div>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
              >
                {loading ? 'Saving...' : customer ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}