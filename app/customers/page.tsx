import CustomerManagementClient from './CustomerManagementClient';
import Link from 'next/link';
import { Building2 } from 'lucide-react';

export const metadata = {
  title: 'Customers - LoB Booking',
};

export default function CustomersPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-500">Customer database, booking history, and committee assignments</p>
        </div>
        <Link
          href="/customers/sections"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
        >
          <Building2 size={14} />
          Sections &amp; Committees
        </Link>
      </div>
      <CustomerManagementClient />
    </div>
  );
}
