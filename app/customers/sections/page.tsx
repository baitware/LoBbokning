import SectionsCommitteesClient from '@/components/SectionsCommitteesClient';
import Link from 'next/link';

export default function SectionsCommitteesPage() {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <Link
          href="/customers"
          className="inline-flex items-center text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          ← Back to customers
        </Link>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Sections & Committees</h1>
          <p className="text-sm text-gray-500">Keep the student union organization list tidy.</p>
        </div>
      </section>

      <SectionsCommitteesClient />
    </div>
  );
}
