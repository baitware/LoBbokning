// Picking completion page with contract printing
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import { formatDateHuman } from '@/lib/date-format';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';
import { Printer, CreditCard, FileText } from 'lucide-react';

export const runtime = 'nodejs';

export default async function PickingCompletePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      customer: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isStudent: true,
          section: { select: { name: true } },
          committee: { select: { name: true } }
        }
      },
      lines: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              defaultPrice: true,
              studentPrice: true,
              dealX: true,
              dealPrice: true,
              studentDealPrice: true,
              category: { select: { id: true, name: true, slug: true } }
            }
          },
          package: {
            select: {
              id: true,
              name: true,
              defaultPrice: true,
              studentPrice: true,
              dealX: true,
              dealPrice: true,
              studentDealPrice: true,
              items: {
                include: {
                  product: {
                    select: {
                      id: true,
                      name: true,
                      category: { select: { id: true, name: true, slug: true } }
                    }
                  }
                }
              }
            }
          },
        },
      },
    },
  });

  if (!booking || !booking.customer) {
    notFound();
  }

  const days = daysExclSundays(booking.pickupAt, booking.returnAt);
  const isStudent = booking.customer.isStudent;

  const totalCost = booking.lines.reduce((sum, line) => {
    const linePrice = computeLinePrice({
      qty: line.qty,
      isStudent,
      product: line.product ? {
        defaultPrice: line.product.defaultPrice,
        studentPrice: line.product.studentPrice,
        dealX: line.product.dealX,
        dealPrice: line.product.dealPrice,
        studentDealPrice: line.product.studentDealPrice,
      } : undefined,
      pkg: line.package ? {
        defaultPrice: line.package.defaultPrice,
        studentPrice: line.package.studentPrice,
        dealX: line.package.dealX,
        dealPrice: line.package.dealPrice,
        studentDealPrice: line.package.studentDealPrice,
      } : undefined,
    });
    const isGaffatejp = line.product?.name?.toLowerCase().includes('gaffatejp');
    return sum + (isGaffatejp ? linePrice : linePrice * days);
  }, 0);

  const depositSEK = ((booking as any).depositAmount || 0) / 100;
  const totalDue = totalCost + depositSEK;

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-md mx-auto space-y-4">

        {/* Status header */}
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
              OUT
            </span>
            <span className="text-sm font-semibold text-gray-900">Picking complete</span>
          </div>
          <p className="text-xs text-gray-500">
            Booking <span className="font-mono">#{booking.id.slice(-8)}</span> — all items picked
          </p>
        </div>

        {/* Customer */}
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Customer</h2>
          </div>
          <div className="px-4 py-3 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Name</span>
              <span className="font-medium text-gray-900">{booking.customer.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Email</span>
              <span className="text-gray-700">{booking.customer.email}</span>
            </div>
            {booking.customer.phone && (
              <div className="flex justify-between">
                <span className="text-gray-500">Phone</span>
                <span className="text-gray-700">{booking.customer.phone}</span>
              </div>
            )}
            {(booking.customer.section || booking.customer.committee) && (
              <div className="flex justify-between">
                <span className="text-gray-500">Org</span>
                <span className="text-gray-700">
                  {booking.customer.section?.name} {booking.customer.committee?.name}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Booking details */}
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Booking</h2>
          </div>
          <div className="px-4 py-3 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Pickup</span>
              <span className="text-gray-900">{formatDateHuman(booking.pickupAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Return</span>
              <span className="text-gray-900">{formatDateHuman(booking.returnAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Payment</span>
              <span className="text-gray-900">{booking.paymentMethod}</span>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Picked Items</h2>
          </div>
          <div className="px-4 py-3 space-y-1.5">
            {booking.lines.map((line) => {
              if (line.product) {
                return (
                  <div key={line.id} className="flex justify-between text-sm">
                    <span className="text-gray-700">{line.product.name}</span>
                    <span className="text-gray-900 font-medium">×{line.qty}</span>
                  </div>
                );
              }
              if (line.package) {
                return (
                  <div key={line.id} className="space-y-0.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-700 font-medium">{line.package.name}</span>
                      <span className="text-gray-900 font-medium">×{line.qty}</span>
                    </div>
                    {line.package.items.map((item) => (
                      <div key={item.product.id} className="flex justify-between text-xs text-gray-400 ml-3">
                        <span>{item.product.name}</span>
                        <span>×{item.qty * line.qty}</span>
                      </div>
                    ))}
                  </div>
                );
              }
              if (line.rawLabel) {
                return (
                  <div key={line.id} className="flex justify-between text-sm">
                    <span className="text-gray-700">{line.rawLabel}</span>
                    <span className="text-gray-900 font-medium">×{line.qty}</span>
                  </div>
                );
              }
              return null;
            })}
          </div>
        </div>

        {/* Payment — CARD */}
        {booking.paymentMethod === 'CARD' && (
          <div className="bg-white border border-gray-200 rounded-md">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
              <CreditCard size={14} className="text-gray-500" />
              <h2 className="text-sm font-semibold text-gray-900">Payment — Register Entry</h2>
            </div>
            <div className="px-4 py-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Rental cost</span>
                <span className="text-gray-900">{totalCost.toFixed(2)} SEK</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Deposit (refundable)</span>
                <span className="text-gray-900">{depositSEK.toFixed(2)} SEK</span>
              </div>
              <div className="flex justify-between border-t border-gray-100 pt-1.5 font-semibold">
                <span className="text-gray-900">Collect from customer</span>
                <span className="text-gray-900">{totalDue.toFixed(2)} SEK</span>
              </div>
              <p className="text-xs text-gray-400 pt-1">
                Record {totalCost.toFixed(2)} SEK rental income + {depositSEK.toFixed(2)} SEK deposit (liability). Deposit refunded at return if no damage.
              </p>
            </div>
          </div>
        )}

        {/* Payment — INVOICE */}
        {booking.paymentMethod === 'INVOICE' && (
          <div className="bg-white border border-gray-200 rounded-md">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
              <FileText size={14} className="text-gray-500" />
              <h2 className="text-sm font-semibold text-gray-900">Payment — Register Entry</h2>
            </div>
            <div className="px-4 py-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Rental cost</span>
                <span className="text-gray-900">{totalCost.toFixed(2)} SEK</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Payment method</span>
                <span className="text-gray-900">Invoice — no upfront payment</span>
              </div>
              <p className="text-xs text-gray-400 pt-1">
                No cash received now. Record {totalCost.toFixed(2)} SEK as accounts receivable. Invoice sent after return.
              </p>
            </div>
          </div>
        )}

        {/* Next steps */}
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Next Steps</h2>
          </div>
          <ul className="px-4 py-3 space-y-1 text-sm text-gray-600">
            <li>1. Print contract for customer signature</li>
            <li>2. Hand over items to customer</li>
            <li>3. Customer keeps one copy of the contract</li>
            <li>4. File signed contract for records</li>
          </ul>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <a
            href={`/bookings/${booking.id}/fulfill/print/contract`}
            target="_blank"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
          >
            <Printer size={14} />
            Print Contract
          </a>
          <Link
            href="/warehouse"
            className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            Back to Warehouse
          </Link>
          <Link
            href={`/bookings/${booking.id}/fulfill`}
            className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            View Booking Details
          </Link>
        </div>

      </div>
    </div>
  );
}
