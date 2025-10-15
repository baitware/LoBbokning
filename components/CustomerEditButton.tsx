'use client';

import { useState } from 'react';
import CustomerEditModal from './CustomerEditModal';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  isStudent: boolean;
  totalBookings?: number;
  totalRevenue?: number;
  lastBookingAt?: string | null;
  createdAt?: string;
}

interface CustomerEditButtonProps {
  customer: Customer;
  onCustomerUpdate?: () => void;
  variant?: 'button' | 'link';
  className?: string;
}

export default function CustomerEditButton({ 
  customer, 
  onCustomerUpdate, 
  variant = 'link',
  className = '' 
}: CustomerEditButtonProps) {
  const [showEditModal, setShowEditModal] = useState(false);

  const handleCustomerSave = () => {
    setShowEditModal(false);
    onCustomerUpdate?.();
  };

  const buttonClasses = variant === 'button' 
    ? `px-3 py-1 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 text-sm ${className}`
    : `text-blue-600 hover:text-blue-800 underline ${className}`;

  return (
    <>
      <button
        onClick={() => setShowEditModal(true)}
        className={buttonClasses}
      >
        {variant === 'button' ? 'Edit Customer' : 'Edit'}
      </button>

      {showEditModal && (
        <CustomerEditModal
          customer={customer}
          onClose={() => setShowEditModal(false)}
          onSave={handleCustomerSave}
        />
      )}
    </>
  );
}