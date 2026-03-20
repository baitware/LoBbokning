import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatDateHuman } from '@/lib/date-format';
import { ArrowRight, Undo2 } from 'lucide-react';
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function WarehouseOperationsPage() {
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);

  const readyForPicking = await prisma.booking.findMany({
    where: {
      status: BookingStatus.APPROVED,
      pickupAt: { gte: startOfDay, lte: endOfDay }
    },
    include: {
      customer: {
        select: {
          id: true, name: true, email: true, isStudent: true,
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
              items: { include: { product: { select: { name: true } } } }
            }
          }
        }
      }
    },
    orderBy: [{ pickupAt: 'asc' }, { createdAt: 'asc' }]
  });

  const currentlyOut = await prisma.booking.findMany({
    where: { status: BookingStatus.OUT },
    include: {
      customer: {
        select: {
          id: true, name: true, email: true,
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
    orderBy: [{ returnAt: 'asc' }, { updatedAt: 'desc' }]
  });

  const overdueReturns = currentlyOut.filter(b => b.returnAt && new Date(b.returnAt) < today);
  const upcomingReturns = currentlyOut.filter(b => !b.returnAt || new Date(b.returnAt) >= today);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Warehouse</h1>
          <p className="text-sm text-gray-500">Equipment pickup and return — {formatDateHuman(today)}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/damage-reports"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            Damage Reports
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Ready to Pick</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{readyForPicking.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Currently Out</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{currentlyOut.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Overdue</p>
          <p className={`text-xl font-semibold mt-1 ${overdueReturns.length > 0 ? 'text-red-600' : 'text-gray-900'}`}>
            {overdueReturns.length}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Due Today/Later</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{upcomingReturns.length}</p>
        </div>
      </div>

      {/* Ready for Picking */}
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">
            Ready for Pickup Today ({readyForPicking.length})
          </h2>
        </div>
        {readyForPicking.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-gray-500">
            No bookings ready for pickup today.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {readyForPicking.map((booking) => {
              const itemCount = booking.lines.reduce((sum, line) => sum + line.qty, 0);
              const customerOrg = booking.customer?.section?.name || booking.customer?.committee?.name;
              return (
                <div key={booking.id} className="px-4 py-3 hover:bg-gray-50 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-mono text-xs text-gray-500">#{booking.id.slice(-6)}</span>
                      <span className="text-sm font-medium text-gray-900">
                        {booking.customer?.name || 'No customer'}
                      </span>
                      {customerOrg && <span className="text-xs text-gray-400">({customerOrg})</span>}
                      {booking.customer?.isStudent && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                          Student
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      {formatDateHuman(booking.pickupAt)} → {formatDateHuman(booking.returnAt)}
                      {' · '}{itemCount} item{itemCount !== 1 ? 's' : ''}
                      {' · '}{booking.paymentMethod}
                      {booking.title && <> · <span className="text-gray-700">{booking.title}</span></>}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {booking.lines.slice(0, 3).map(l => l.product?.name || l.package?.name || l.rawLabel).join(', ')}
                      {booking.lines.length > 3 && ` +${booking.lines.length - 3} more`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/bookings/${booking.id}/fulfill`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
                    >
                      Details
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/pick`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
                    >
                      Pick
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Overdue Returns */}
      {overdueReturns.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200 bg-red-50">
            <h2 className="text-sm font-semibold text-red-800 flex items-center gap-1.5">
              <Undo2 size={14} />
              Overdue Returns ({overdueReturns.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-100">
            {overdueReturns.map((booking) => {
              const daysOverdue = Math.ceil((today.getTime() - new Date(booking.returnAt!).getTime()) / (1000 * 60 * 60 * 24));
              return (
                <div key={booking.id} className="px-4 py-3 hover:bg-gray-50 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-mono text-xs text-gray-500">#{booking.id.slice(-6)}</span>
                      <span className="text-sm font-medium text-gray-900">
                        {booking.customer?.name || 'No customer'}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                        {daysOverdue}d overdue
                      </span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Due {formatDateHuman(booking.returnAt)}
                      {booking.title && <> · {booking.title}</>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/bookings/${booking.id}/fulfill`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
                    >
                      Details
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/return`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded hover:bg-red-700"
                    >
                      Return
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Current Rentals */}
      {upcomingReturns.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Current Rentals ({upcomingReturns.length})</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {upcomingReturns.map((booking) => {
              const isToday = booking.returnAt &&
                new Date(booking.returnAt).toDateString() === today.toDateString();
              return (
                <div key={booking.id} className="px-4 py-3 hover:bg-gray-50 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-mono text-xs text-gray-500">#{booking.id.slice(-6)}</span>
                      <span className="text-sm font-medium text-gray-900">
                        {booking.customer?.name || 'No customer'}
                      </span>
                      {isToday && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                          Due today
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      Return due {formatDateHuman(booking.returnAt)}
                      {' · '}{booking.paymentMethod}
                      {booking.title && <> · {booking.title}</>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/bookings/${booking.id}/fulfill`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
                    >
                      Details
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/return`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
                    >
                      Return
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
