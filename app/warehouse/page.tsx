import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatDateHuman } from '@/lib/date-format';
import { Package, User, Clock, ArrowRight, Undo2, CheckCircle } from 'lucide-react';
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function WarehouseOperationsPage() {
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

  // Get ALL bookings currently out (not just today's) that need to be returned
  const currentlyOut = await prisma.booking.findMany({
    where: {
      status: BookingStatus.OUT
    },
    include: {
      customer: { 
        select: { 
          id: true,
          name: true, 
          email: true,
          section: { select: { name: true } },
          committee: { select: { name: true } }
        } 
      },
      lines: {
        include: {
          product: { select: { name: true } },
          package: { select: { name: true } }
        }
      }
    },
    orderBy: [
      { returnAt: 'asc' }, // Sort by return date - overdue first
      { updatedAt: 'desc' }
    ]
  });

  // Separate overdue returns
  const overdueReturns = currentlyOut.filter(booking => 
    booking.returnAt && new Date(booking.returnAt) < today
  );

  const upcomingReturns = currentlyOut.filter(booking => 
    !booking.returnAt || new Date(booking.returnAt) >= today
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Warehouse Operations</h1>
          <p className="text-gray-600">Equipment pickup and return management</p>
        </div>
        <div className="flex items-center space-x-4">
          <Link
            href="/damage-reports"
            className="px-3 py-2 bg-red-100 text-red-800 rounded-md hover:bg-red-200 text-sm font-medium"
          >
            Damage Reports
          </Link>
          <div className="text-sm text-gray-500">
            {formatDateHuman(today)}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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

        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <Undo2 className="w-5 h-5 text-red-600" />
            <span className="font-medium text-red-900">Overdue Returns</span>
          </div>
          <div className="text-2xl font-bold text-red-600 mt-1">
            {overdueReturns.length}
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="font-medium text-green-900">Due Today/Later</span>
          </div>
          <div className="text-2xl font-bold text-green-600 mt-1">
            {upcomingReturns.length}
          </div>
        </div>
      </div>

      {/* Ready for Picking Section */}
      <section className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
            <Package className="w-5 h-5 text-blue-600" />
            <span>Ready for Pickup Today ({readyForPicking.length})</span>
          </h2>
        </div>
        
        {readyForPicking.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-2" />
            <p>No bookings ready for pickup today</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {readyForPicking.map((booking) => {
              const itemCount = booking.lines.reduce((sum, line) => sum + line.qty, 0);
              const customerOrg = booking.customer?.section?.name || booking.customer?.committee?.name;
              
              return (
                <div key={booking.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">
                          #{booking.id.slice(-6)}
                        </div>
                        <div className="text-sm text-gray-600">
                          <User className="w-4 h-4 inline mr-1" />
                          {booking.customer?.name || 'No customer'}
                          {customerOrg && <span className="ml-2 text-gray-400">({customerOrg})</span>}
                        </div>
                        {booking.customer?.isStudent && (
                          <div className="bg-green-100 text-green-800 text-xs font-medium px-2 py-1 rounded-full">
                            Student
                          </div>
                        )}
                      </div>
                      
                      <div className="text-gray-600 text-sm mb-2">
                        <div>Pickup: {formatDateHuman(booking.pickupAt)} • Return: {formatDateHuman(booking.returnAt)}</div>
                        <div>Items: {itemCount} • Payment: {booking.paymentMethod}</div>
                      </div>
                      
                      {booking.title && (
                        <div className="text-sm font-medium text-gray-900 mb-2">
                          {booking.title}
                        </div>
                      )}
                      
                      <div className="text-sm text-gray-600">
                        <div className="space-y-1">
                          {booking.lines.slice(0, 3).map((line, idx) => (
                            <div key={idx} className="flex items-center space-x-2">
                              <span className="w-6 h-6 bg-gray-100 text-gray-600 rounded text-xs flex items-center justify-center">
                                {line.qty}
                              </span>
                              <span>{line.product?.name || line.package?.name || line.rawLabel}</span>
                            </div>
                          ))}
                          {booking.lines.length > 3 && (
                            <div className="text-gray-400 text-xs">
                              +{booking.lines.length - 3} more items
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 ml-4">
                      <Link
                        href={`/bookings/${booking.id}/fulfill`}
                        className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                      >
                        View Details
                      </Link>
                      <Link
                        href={`/bookings/${booking.id}/pick`}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                      >
                        Start Picking
                        <ArrowRight className="ml-1 w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Overdue Returns Section */}
      {overdueReturns.length > 0 && (
        <section className="bg-white rounded-lg shadow border-l-4 border-red-500">
          <div className="px-6 py-4 border-b border-gray-200 bg-red-50">
            <h2 className="text-lg font-semibold text-red-900 flex items-center space-x-2">
              <Undo2 className="w-5 h-5 text-red-600" />
              <span>Overdue Returns ({overdueReturns.length})</span>
            </h2>
          </div>
          
          <div className="divide-y divide-gray-200">
            {overdueReturns.map((booking) => (
              <div key={booking.id} className="p-6 hover:bg-gray-50">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-3 mb-2">
                      <div className="bg-red-100 text-red-800 text-xs font-medium px-2 py-1 rounded-full">
                        #{booking.id.slice(-6)}
                      </div>
                      <div className="text-sm text-gray-600">
                        <User className="w-4 h-4 inline mr-1" />
                        {booking.customer?.name || 'No customer'}
                      </div>
                      <div className="bg-red-100 text-red-800 text-xs font-medium px-2 py-1 rounded-full">
                        OVERDUE
                      </div>
                    </div>
                    
                    <div className="text-red-600 text-sm mb-2 font-medium">
                      Due: {formatDateHuman(booking.returnAt)} • 
                      <span className="ml-1">
                        {Math.ceil((today.getTime() - new Date(booking.returnAt!).getTime()) / (1000 * 60 * 60 * 24))} days overdue
                      </span>
                    </div>
                    
                    {booking.title && (
                      <div className="text-sm font-medium text-gray-900 mb-2">
                        {booking.title}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2 ml-4">
                    <Link
                      href={`/bookings/${booking.id}/fulfill`}
                      className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                    >
                      View Details
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/return`}
                      className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700"
                    >
                      Process Return
                      <ArrowRight className="ml-1 w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Current Rentals Section */}
      {upcomingReturns.length > 0 && (
        <section className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
              <Clock className="w-5 h-5 text-orange-600" />
              <span>Current Rentals ({upcomingReturns.length})</span>
            </h2>
          </div>
          
          <div className="divide-y divide-gray-200">
            {upcomingReturns.map((booking) => {
              const isToday = booking.returnAt && 
                new Date(booking.returnAt).toDateString() === today.toDateString();
              
              return (
                <div key={booking.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-orange-100 text-orange-800 text-xs font-medium px-2 py-1 rounded-full">
                          #{booking.id.slice(-6)}
                        </div>
                        <div className="text-sm text-gray-600">
                          <User className="w-4 h-4 inline mr-1" />
                          {booking.customer?.name || 'No customer'}
                        </div>
                        {isToday && (
                          <div className="bg-yellow-100 text-yellow-800 text-xs font-medium px-2 py-1 rounded-full">
                            DUE TODAY
                          </div>
                        )}
                      </div>
                      
                      <div className="text-gray-600 text-sm mb-2">
                        Return due: {formatDateHuman(booking.returnAt)} • Payment: {booking.paymentMethod}
                      </div>
                      
                      {booking.title && (
                        <div className="text-sm font-medium text-gray-900 mb-2">
                          {booking.title}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2 ml-4">
                      <Link
                        href={`/bookings/${booking.id}/fulfill`}
                        className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                      >
                        View Details
                      </Link>
                      <Link
                        href={`/bookings/${booking.id}/return`}
                        className={`inline-flex items-center px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md ${
                          isToday 
                            ? 'bg-yellow-600 hover:bg-yellow-700' 
                            : 'bg-green-600 hover:bg-green-700'
                        }`}
                      >
                        Process Return
                        <ArrowRight className="ml-1 w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}