import SectionsCommitteesClient from '@/components/SectionsCommitteesClient';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

export default function SectionsCommitteesPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/customers"
          className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 mb-2"
        >
          <ChevronLeft size={12} />
          Customers
        </Link>
        <h1 className="text-lg font-semibold text-gray-900">Sections &amp; Committees</h1>
        <p className="text-sm text-gray-500">Manage student union organization structure and committee assignments</p>
      </div>
      <SectionsCommitteesClient />
    </div>
  );
}
