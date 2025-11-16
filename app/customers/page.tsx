import CustomerManagementClient from './CustomerManagementClient';
import Link from 'next/link';

export const metadata = {
  title: 'Customer Management - LoB Booking',
  description: 'Manage the customer directory and organization links'
};

export default function CustomersPage() {
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Customers</h1>
          <div className="ml-auto flex flex-wrap gap-2 text-sm">
            <Link
              href="/customers/sections"
              className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 shadow-sm hover:border-gray-400 hover:text-gray-900"
            >
              <span>Sections & Committees</span>
            </Link>
          </div>
        </div>
      </section>

      <CustomerManagementClient />
    </div>
  );
}
