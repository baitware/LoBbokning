import SectionsCommitteesClient from '@/components/SectionsCommitteesClient'
import Link from 'next/link'

export default function SectionsCommitteesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4">
            <div className="flex items-center space-x-3 mb-2">
              <Link 
                href="/customers"
                className="text-blue-600 hover:text-blue-800 flex items-center space-x-1"
              >
                <span>←</span>
                <span>Back to Customers</span>
              </Link>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Sections & Committees</h1>
            <p className="text-gray-600">Manage student union organization structure and committee assignments</p>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <SectionsCommitteesClient />
      </div>
    </div>
  )
}