import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatDateHuman } from '@/lib/date-format';
import { Package, User, Clock, ArrowRight } from 'lucide-react';
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function PickingListPage() {
  // Get today's date range (start and end of day)
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);

  // Fetch bookings that are ready for picking today
  const readyForPicking = await prisma.booking.findMany({
    where: {
      status: BookingStatus.APPROVED, // Only approved bookings
      pickupAt: {
        gte: startOfDay,
        lte: endOfDay
      }
    },
    include: {
      customer: {
        select: {
          id: true,
          name: true,
          email: true,
          isStudent: true,
          section: { select: { name: true } },
          committee: { select: { name: true } }
        }
      },
      lines: {
        include: {
          product: { select: { name: true, category: { select: { name: true } } } },
          package: { 
            select: { 
              name: true,
              items: { 
                include: { 
                  product: { select: { name: true } } 
                } 
              } 
            } 
          }
        }
      }
    },
    orderBy: [
      { pickupAt: 'asc' },
      { createdAt: 'asc' }
    ]
  });

  // Also get bookings currently being picked (OUT status) for reference
  const currentlyOut = await prisma.booking.findMany({
    where: {
      status: BookingStatus.OUT,
      pickupAt: {
        gte: startOfDay,
        lte: endOfDay
      }
    },
    include: {
      customer: { select: { name: true } }
    },
    orderBy: [{ updatedAt: 'desc' }]
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Picking Queue</h1>
          <p className="text-gray-600">Bookings ready for pickup today</p>
        </div>
        <div className="text-sm text-gray-500">
          {formatDateHuman(today)}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <Package className="w-5 h-5 text-blue-600" />
            <span className="font-medium text-blue-900">Ready to Pick</span>
          </div>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {readyForPicking.length}
          </div>
        </div>
        
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-orange-600" />
            <span className="font-medium text-orange-900">Currently Out</span>
          </div>
          <div className="text-2xl font-bold text-orange-600 mt-1">
            {currentlyOut.length}
          </div>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <User className="w-5 h-5 text-gray-600" />
            <span className="font-medium text-gray-900">Total Customers</span>
          </div>
          <div className="text-2xl font-bold text-gray-600 mt-1">
            {new Set([...readyForPicking.filter(b => b.customer).map(b => b.customer!.id), ...currentlyOut.map(b => b.customerId)]).size}
          </div>
        </div>
      </div>

      {/* Ready for Picking */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">Ready for Picking</h2>
          <p className="text-sm text-gray-600">Approved bookings scheduled for pickup today</p>
        </div>

        {readyForPicking.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="font-medium">No bookings ready for picking</p>
            <p className="text-sm">All today's pickups have been completed or there are no scheduled pickups.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {readyForPicking.filter(booking => booking.customer).map((booking) => {
              const totalItems = booking.lines.reduce((sum, line) => {
                if (line.product) return sum + line.qty;
                if (line.package) {
                  return sum + line.package.items.reduce((packageSum, item) => packageSum + (item.qty * line.qty), 0);
                }
                return sum;
              }, 0);

              return (
                <div key={booking.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="font-medium text-gray-900">
                          {booking.customer!.name}
                        </h3>
                        {booking.customer!.isStudent && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                            Student
                          </span>
                        )}
                        {(booking.customer!.section || booking.customer!.committee) && (
                          <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded-full">
                            {booking.customer!.section?.name || booking.customer!.committee?.name}
                          </span>
                        )}
                      </div>
                      
                      <div className="text-sm text-gray-600 mb-2">
                        <div>Email: {booking.customer!.email}</div>
                        <div>Pickup: {formatDateHuman(booking.pickupAt)} • Return: {formatDateHuman(booking.returnAt)}</div>
                        {booking.title && (
                          <div>Event: {booking.title}</div>
                        )}
                      </div>

                      <div className="flex items-center space-x-4 text-xs text-gray-500">
                        <span>{booking.lines.length} line{booking.lines.length !== 1 ? 's' : ''}</span>
                        <span>{totalItems} item{totalItems !== 1 ? 's' : ''}</span>
                        <span>Booking #{booking.id.slice(-6)}</span>
                      </div>

                      {/* Quick preview of items */}
                      <div className="mt-2 text-xs text-gray-500">
                        Items: {booking.lines.slice(0, 3).map(line => 
                          line.product ? line.product.name : line.package?.name
                        ).join(', ')}
                        {booking.lines.length > 3 && ` +${booking.lines.length - 3} more`}
                      </div>
                    </div>

                    <div className="flex flex-col items-end space-y-2">
                      <Link
                        href={`/bookings/${booking.id}/pick`}
                        className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <Package className="w-4 h-4" />
                        <span>Start Picking</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      
                      <Link
                        href={`/bookings/${booking.id}/fulfill`}
                        className="text-xs text-gray-500 hover:text-gray-700"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Currently Out (for reference) */}
      {currentlyOut.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900">Currently Out</h2>
            <p className="text-sm text-gray-600">Bookings picked today, waiting for return</p>
          </div>
          
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {currentlyOut.filter(booking => booking.customer).map((booking) => (
                <div key={booking.id} className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-sm text-gray-900">
                      {booking.customer!.name}
                    </div>
                    <Link
                      href={`/bookings/${booking.id}/fulfill`}
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      View →
                    </Link>
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    #{booking.id.slice(-6)} • Return: {formatDateHuman(booking.returnAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick navigation */}
      <div className="flex justify-center">
        <Link
          href="/bookings"
          className="inline-flex items-center space-x-2 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
        >
          <span>← Back to All Bookings</span>
        </Link>
      </div>
    </div>
  );
}