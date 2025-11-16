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
  const todayLabel = formatDateHuman(today);
  const statCards = [
    {
      label: 'Ready to pick',
      value: readyForPicking.length,
      chip: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200',
      icon: Package,
    },
    {
      label: 'Currently out',
      value: currentlyOut.length,
      chip: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-200',
      icon: Clock,
    },
    {
      label: 'Overdue returns',
      value: overdueReturns.length,
      chip: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-200',
      icon: Undo2,
    },
    {
      label: 'Due later',
      value: upcomingReturns.length,
      chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200',
      icon: CheckCircle,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-start gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Warehouse</p>
            <h1 className="text-3xl font-semibold text-gray-900 dark:text-gray-50">Warehouse Operations</h1>
            <p className="text-sm text-gray-600 dark:text-gray-300">Equipment pickup and return management.</p>
          </div>
          <div className="ml-auto flex flex-col gap-3 text-sm sm:flex-row sm:items-center">
            <Link
              href="/damage-reports"
              className="inline-flex items-center justify-center rounded-full border border-red-200 px-4 py-2 font-medium text-red-700 hover:border-red-300 dark:border-red-500/30 dark:text-red-200"
            >
              Damage Reports
            </Link>
            <div className="inline-flex items-center justify-center rounded-full border border-gray-200 px-4 py-2 text-gray-600 dark:border-gray-700 dark:text-gray-300">
              {todayLabel}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
            >
              <div className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${card.chip}`}>
                <Icon className="mr-2 h-4 w-4" />
                {card.label}
              </div>
              <p className="mt-3 text-3xl font-semibold text-gray-900 dark:text-gray-50">{card.value}</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-gray-800">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-gray-50">
            <Package className="h-5 w-5 text-blue-600" />
            Ready for Pickup Today
          </h2>
          <span className="text-sm text-gray-500 dark:text-gray-300">{readyForPicking.length} bookings</span>
        </div>
        {readyForPicking.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-gray-500 dark:text-gray-300">
            <Package className="mx-auto mb-3 h-10 w-10 text-gray-400" />
            Nothing queued for today.
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-800">
            {readyForPicking.map((booking) => {
              const itemCount = booking.lines.reduce((sum, line) => sum + line.qty, 0);
              const customerOrg = booking.customer?.section?.name || booking.customer?.committee?.name;
              return (
                <article key={booking.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                      <span className="rounded-full bg-blue-100 px-2 py-1 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200">
                        #{booking.id.slice(-6)}
                      </span>
                      {booking.customer?.isStudent && (
                        <span className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
                          Student
                        </span>
                      )}
                      <span className="text-gray-500 dark:text-gray-300">
                        Pickup {formatDateHuman(booking.pickupAt)} · Return {formatDateHuman(booking.returnAt)}
                      </span>
                    </div>
                    <p className="font-medium text-gray-900 dark:text-gray-50">
                      <User className="mr-1 inline h-4 w-4 text-gray-400" />
                      {booking.customer?.name || 'No customer'}
                      {customerOrg && <span className="ml-2 text-gray-500 dark:text-gray-300">({customerOrg})</span>}
                    </p>
                    {booking.title && <p className="text-gray-700 dark:text-gray-200">{booking.title}</p>}
                    <p className="text-gray-500 dark:text-gray-300">
                      {itemCount} items · Payment {booking.paymentMethod ?? '—'}
                    </p>
                    <div className="space-y-1 text-gray-600 dark:text-gray-300">
                      {booking.lines.slice(0, 3).map((line, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-gray-100 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-200">
                            {line.qty}
                          </span>
                          <span>{line.product?.name || line.package?.name || line.rawLabel}</span>
                        </div>
                      ))}
                      {booking.lines.length > 3 && (
                        <span className="text-xs text-gray-400 dark:text-gray-400">
                          +{booking.lines.length - 3} additional lines
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/bookings/${booking.id}/prep`}
                      className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:text-gray-200"
                    >
                      Review
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/pick`}
                      className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
                    >
                      Start picking
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {overdueReturns.length > 0 && (
        <section className="rounded-2xl border border-red-200 bg-white shadow-sm dark:border-red-500/30 dark:bg-gray-900">
          <div className="flex items-center justify-between border-b border-red-200 px-5 py-4 dark:border-red-500/30">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-red-700 dark:text-red-200">
              <Undo2 className="h-5 w-5" />
              Overdue Returns
            </h2>
            <span className="text-sm text-red-600 dark:text-red-200">{overdueReturns.length}</span>
          </div>
          <div className="divide-y divide-red-100 dark:divide-red-500/20">
            {overdueReturns.map((booking) => {
              const overdueDays = booking.returnAt
                ? Math.ceil((today.getTime() - new Date(booking.returnAt).getTime()) / (1000 * 60 * 60 * 24))
                : 0;
              return (
                <article key={booking.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                      <span className="rounded-full bg-red-100 px-2 py-1 text-red-700 dark:bg-red-500/20 dark:text-red-200">
                        #{booking.id.slice(-6)}
                      </span>
                      <span className="rounded-full bg-red-100 px-2 py-1 text-red-700 dark:bg-red-500/20 dark:text-red-200">
                        {overdueDays} day{overdueDays === 1 ? '' : 's'} overdue
                      </span>
                    </div>
                    <p className="font-medium text-gray-900 dark:text-gray-50">
                      <User className="mr-1 inline h-4 w-4 text-gray-400" />
                      {booking.customer?.name || 'No customer'}
                    </p>
                    {booking.title && <p className="text-gray-700 dark:text-gray-200">{booking.title}</p>}
                    <p className="text-gray-500 dark:text-gray-300">Due {formatDateHuman(booking.returnAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/bookings/${booking.id}/prep`}
                      className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:text-gray-200"
                    >
                      Review
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/return`}
                      className="inline-flex items-center rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-700"
                    >
                      Process return
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {upcomingReturns.length > 0 && (
        <section className="rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-800">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-gray-50">
              <Clock className="h-5 w-5 text-orange-500" />
              Current Rentals
            </h2>
            <span className="text-sm text-gray-500 dark:text-gray-300">{upcomingReturns.length}</span>
          </div>
          <div className="divide-y divide-gray-200 dark:divide-gray-800">
            {upcomingReturns.map((booking) => {
              const isToday =
                booking.returnAt && new Date(booking.returnAt).toDateString() === today.toDateString();
              return (
                <article key={booking.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                      <span className="rounded-full bg-orange-100 px-2 py-1 text-orange-700 dark:bg-orange-500/20 dark:text-orange-200">
                        #{booking.id.slice(-6)}
                      </span>
                      {isToday && (
                        <span className="rounded-full bg-yellow-100 px-2 py-1 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-100">
                          Due today
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-gray-900 dark:text-gray-50">
                      <User className="mr-1 inline h-4 w-4 text-gray-400" />
                      {booking.customer?.name || 'No customer'}
                    </p>
                    {booking.title && <p className="text-gray-700 dark:text-gray-200">{booking.title}</p>}
                    <p className="text-gray-500 dark:text-gray-300">
                      Return {formatDateHuman(booking.returnAt)} · Payment {booking.paymentMethod ?? '—'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/bookings/${booking.id}/prep`}
                      className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:text-gray-200"
                    >
                      Review
                    </Link>
                    <Link
                      href={`/bookings/${booking.id}/return`}
                      className={`inline-flex items-center rounded-full px-4 py-2 text-sm font-medium text-white shadow-sm ${
                        isToday ? 'bg-yellow-500 hover:bg-yellow-600' : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      Process return
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
