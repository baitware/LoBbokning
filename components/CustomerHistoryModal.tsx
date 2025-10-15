'use client';

import { useState, useEffect } from 'react';
import useSWR from 'swr';
import { X, ExternalLink, Clock, User, Mail, Phone, Calendar } from 'lucide-react';
import { formatDateHuman, formatDateRange } from '@/lib/date-format';

interface BookingHistoryModalProps {
  customerId: string;
  customerName: string;
  onClose: () => void;
}

interface BookingHistoryItem {
  id: string;
  status: string;
  title?: string | null;
  pickupAt: string;
  returnAt: string;
  paymentMethod: string;
  depositAmount?: number | null;
  createdAt: string;
  lines: Array<{
    id: string;
    qty: number;
    rawLabel: string;
    product?: { name: string; sku: string } | null;
    package?: { name: string } | null;
  }>;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function CustomerHistoryModal({ customerId, customerName, onClose }: BookingHistoryModalProps) {
  const { data, error, isLoading } = useSWR<{ customer: { bookings: BookingHistoryItem[] } }>(
    `/api/customers/${customerId}`,
    fetcher
  );

  const bookings = data?.customer?.bookings || [];

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const formatDate = (dateString: string) => {
    return formatDateHuman(dateString);
  };

  const formatCurrency = (cents: number) => {
    return `${(cents / 100).toFixed(2)} kr`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'APPROVED': return 'bg-blue-100 text-blue-800';
      case 'OUT': return 'bg-green-100 text-green-800';
      case 'RETURNED': return 'bg-gray-100 text-gray-800';
      case 'CANCELLED': return 'bg-red-100 text-red-800';
      case 'DISCARDED': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={handleOverlayClick}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-900">
              Booking History - {customerName}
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

          {isLoading && (
            <div className="text-center py-8">
              <div className="text-gray-500">Loading booking history...</div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <div className="text-red-800">Failed to load booking history. Please try again.</div>
            </div>
          )}

          {!isLoading && !error && bookings.length === 0 && (
            <div className="text-center py-8">
              <div className="text-gray-500">No bookings found for this customer.</div>
            </div>
          )}

          {!isLoading && !error && bookings.length > 0 && (
            <div className="space-y-4">
              {bookings.map((booking: BookingHistoryItem) => (
                <div key={booking.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="font-medium text-gray-900">
                          {booking.title || `Booking #${booking.id.slice(-8)}`}
                        </h3>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(booking.status)}`}>
                          {booking.status}
                        </span>
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        {formatDate(booking.pickupAt)} - {formatDate(booking.returnAt)}
                      </div>
                    </div>
                    <div className="text-right text-sm text-gray-600">
                      <div>Payment: {booking.paymentMethod}</div>
                      {booking.depositAmount && (
                        <div>Deposit: {formatCurrency(booking.depositAmount)}</div>
                      )}
                      <div>Created: {formatDate(booking.createdAt)}</div>
                    </div>
                  </div>

                  {booking.lines.length > 0 && (
                    <div>
                      <div className="text-sm font-medium text-gray-700 mb-2">Items:</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {booking.lines.map((line: any) => (
                          <div key={line.id} className="text-sm text-gray-600 bg-gray-50 rounded p-2">
                            <span className="font-medium">{line.qty}x</span>{' '}
                            {line.product?.name || line.package?.name || line.rawLabel}
                            {line.product?.sku && (
                              <span className="text-gray-400 ml-1">({line.product.sku})</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-6">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}