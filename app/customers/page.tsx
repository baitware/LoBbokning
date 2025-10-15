import CustomerManagementClient from './CustomerManagementClient';
import Link from 'next/link';

export const metadata = {
  title: 'Customer Management - LoB Booking',
  description: 'Manage customer database, booking history, and student union committees'
};

export default function CustomersPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Customer Management</h1>
                <p className="text-gray-600">Manage customers, booking history, and student union committees</p>
              </div>
              <Link 
                href="/customers/sections"
                className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 flex items-center space-x-2"
              >
                <span>🏛️</span>
                <span>Manage Sections & Committees</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <CustomerManagementClient />
      </div>
    </div>
  );
}