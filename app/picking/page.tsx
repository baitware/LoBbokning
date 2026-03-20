import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatDateHuman } from '@/lib/date-format';
import { ArrowRight } from 'lucide-react';
import { BookingStatus } from '@prisma/client';

export const runtime = 'nodejs';

export default async function PickingListPage() {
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
    where: {
      status: BookingStatus.OUT,
      pickupAt: { gte: startOfDay, lte: endOfDay }
    },
    include: {
      customer: { select: { name: true } }
    },
    orderBy: [{ updatedAt: 'desc' }]
  });

  const uniqueCustomers = new Set([
    ...readyForPicking.filter(b => b.customer).map(b => b.customer!.id),
    ...currentlyOut.map(b => b.customerId)
  ]).size;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Picking Queue</h1>
          <p className="text-sm text-gray-500">Approved bookings scheduled for pickup today — {formatDateHuman(today)}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Ready to Pick</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{readyForPicking.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Currently Out</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{currentlyOut.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Customers</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{uniqueCustomers}</p>
        </div>
      </div>

      {/* Ready for Picking */}
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Ready for Picking ({readyForPicking.length})</h2>
        </div>

        {readyForPicking.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-gray-500">
            No bookings ready for picking today.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {readyForPicking.filter(b => b.customer).map((booking) => {
              const totalItems = booking.lines.reduce((sum, line) => {
                if (line.product) return sum + line.qty;
                if (line.package) return sum + line.package.items.reduce((s, i) => s + i.qty * line.qty, 0);
                return sum;
              }, 0);

              return (
                <div key={booking.id} className="px-4 py-3 hover:bg-gray-50 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-medium text-gray-900">{booking.customer!.name}</span>
                      {booking.customer!.isStudent && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                          Student
                        </span>
                      )}
                      {(booking.customer!.section || booking.customer!.committee) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                          {booking.customer!.section?.name || booking.customer!.committee?.name}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      {booking.customer!.email}
                      {' · '}{formatDateHuman(booking.pickupAt)} → {formatDateHuman(booking.returnAt)}
                      {booking.title && <> · {booking.title}</>}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      <span className="font-mono">#{booking.id.slice(-6)}</span>
                      {' · '}{booking.lines.length} line{booking.lines.length !== 1 ? 's' : ''}
                      {' · '}{totalItems} item{totalItems !== 1 ? 's' : ''}
                      {' · '}
                      {booking.lines.slice(0, 3).map(l => l.product?.name || l.package?.name).join(', ')}
                      {booking.lines.length > 3 && ` +${booking.lines.length - 3} more`}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Link
                      href={`/bookings/${booking.id}/pick`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
                    >
                      Start Picking
                      <ArrowRight size={14} />
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/fulfill`}
                      className="text-xs text-gray-400 hover:text-gray-600"
                    >
                      View details
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Currently Out */}
      {currentlyOut.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Currently Out ({currentlyOut.length})</h2>
            <p className="text-xs text-gray-500">Picked today, awaiting return</p>
          </div>
          <div className="divide-y divide-gray-100">
            {currentlyOut.filter(b => b.customer).map((booking) => (
              <div key={booking.id} className="px-4 py-2.5 flex items-center justify-between">
                <div>
                  <span className="text-sm text-gray-900">{booking.customer!.name}</span>
                  <span className="text-xs text-gray-400 ml-2 font-mono">#{booking.id.slice(-6)}</span>
                  <span className="text-xs text-gray-400 ml-2">Return: {formatDateHuman(booking.returnAt)}</span>
                </div>
                <Link
                  href={`/bookings/${booking.id}/fulfill`}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  View →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
        >
          ← All Bookings
        </Link>
      </div>
    </div>
  );
}
