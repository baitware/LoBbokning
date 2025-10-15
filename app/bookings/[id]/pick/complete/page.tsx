// Picking completion page with contract printing
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import { formatDateHuman } from '@/lib/date-format';
import { daysExclSundays, computeLinePrice } from '@/lib/pricing';
import { CheckCircle, Printer, User, Calendar, Package, CreditCard, FileText } from 'lucide-react';

export const runtime = 'nodejs';

export default async function PickingCompletePage({ params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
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

  // Calculate total rental cost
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

    // Check if this is a gaffatejp product (purchase, not rental)
    const isGaffatejp = line.product?.name?.toLowerCase().includes('gaffatejp');
    
    // For gaffatejp products: no multi-day billing (purchase price)
    // For other products: multiply by number of days (rental price)
    return sum + (isGaffatejp ? linePrice : linePrice * days);
  }, 0);

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-md mx-auto space-y-6">
        {/* Success header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 text-center">
          <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-gray-900 mb-2">
            Picking Complete!
          </h1>
          <p className="text-gray-600">
            All items have been successfully picked for booking #{booking.id.slice(-8)}
          </p>
        </div>

        {/* Customer summary */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center space-x-2 mb-3">
            <User className="w-5 h-5 text-gray-600" />
            <h2 className="font-semibold text-gray-900">Customer Information</h2>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Name:</span>
              <span className="font-medium">{booking.customer.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Email:</span>
              <span className="text-sm">{booking.customer.email}</span>
            </div>
            {booking.customer.phone && (
              <div className="flex justify-between">
                <span className="text-gray-600">Phone:</span>
                <span className="text-sm">{booking.customer.phone}</span>
              </div>
            )}
            {(booking.customer.section || booking.customer.committee) && (
              <div className="flex justify-between">
                <span className="text-gray-600">Organization:</span>
                <span className="text-sm">
                  {booking.customer.section?.name} {booking.customer.committee?.name}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Booking details */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center space-x-2 mb-3">
            <Calendar className="w-5 h-5 text-gray-600" />
            <h2 className="font-semibold text-gray-900">Booking Details</h2>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Pickup Date:</span>
              <span className="font-medium">{formatDateHuman(booking.pickupAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Return Date:</span>
              <span className="font-medium">{formatDateHuman(booking.returnAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Status:</span>
              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                OUT
              </span>
            </div>
          </div>
        </div>

        {/* Items summary */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center space-x-2 mb-3">
            <Package className="w-5 h-5 text-gray-600" />
            <h2 className="font-semibold text-gray-900">Picked Items</h2>
          </div>
          <div className="space-y-2">
            {booking.lines.map((line) => {
              if (line.product) {
                return (
                  <div key={line.id} className="flex justify-between text-sm">
                    <span className="text-gray-600">{line.product.name}</span>
                    <span className="font-medium">×{line.qty}</span>
                  </div>
                );
              }
              if (line.package) {
                return (
                  <div key={line.id} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600 font-medium">{line.package.name}</span>
                      <span className="font-medium">×{line.qty}</span>
                    </div>
                    {line.package.items.map((item) => (
                      <div key={item.product.id} className="flex justify-between text-xs text-gray-500 ml-4">
                        <span>• {item.product.name}</span>
                        <span>×{item.qty * line.qty}</span>
                      </div>
                    ))}
                  </div>
                );
              }
              if (line.rawLabel) {
                return (
                  <div key={line.id} className="flex justify-between text-sm">
                    <span className="text-gray-600">{line.rawLabel}</span>
                    <span className="font-medium">×{line.qty}</span>
                  </div>
                );
              }
              return null;
            })}
          </div>
        </div>

        {/* Payment & Deposit Information */}
        {booking.paymentMethod === 'CARD' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center space-x-2 mb-3">
              <CreditCard className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">Payment Information - Register Entry</h2>
            </div>
            <div className="space-y-3">
              <div className="bg-yellow-50 border border-yellow-200 p-3 rounded">
                <h3 className="font-medium text-yellow-800 mb-2">💳 Card Payment Details</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-yellow-700">Rental Cost:</span>
                    <span className="font-medium">{totalCost.toFixed(2)} SEK</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-yellow-700">+ Deposit (refundable):</span>
                    <span className="font-medium">{(((booking as any).depositAmount || 0) / 100).toFixed(2)} SEK</span>
                  </div>
                  <hr className="border-yellow-300" />
                  <div className="flex justify-between font-semibold text-lg">
                    <span className="text-yellow-800">💳 COLLECT FROM CUSTOMER:</span>
                    <span className="text-green-600">{(totalCost + (((booking as any).depositAmount || 0) / 100)).toFixed(2)} SEK</span>
                  </div>
                </div>
              </div>
              
              <div className="text-xs text-gray-500 bg-blue-50 p-2 rounded">
                <strong>Register Entry:</strong> Record {(totalCost + (((booking as any).depositAmount || 0) / 100)).toFixed(2)} SEK received. 
                Breakdown: {totalCost.toFixed(2)} SEK rental income + {(((booking as any).depositAmount || 0) / 100).toFixed(2)} SEK deposit (liability).
                <span className="block mt-1 font-medium text-green-600">
                  Deposit will be refunded at return if no damage.
                </span>
              </div>
            </div>
          </div>
        )}

        {booking.paymentMethod === 'INVOICE' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center space-x-2 mb-3">
              <FileText className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">Payment Information - Register Entry</h2>
            </div>
            <div className="space-y-3">
              <div className="bg-orange-50 border border-orange-200 p-3 rounded">
                <h3 className="font-medium text-orange-800 mb-2">📄 Invoice Payment Details</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-orange-700">Rental Cost:</span>
                    <span className="font-medium">{totalCost.toFixed(2)} SEK</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-orange-700">Payment Method:</span>
                    <span className="font-medium">Invoice (No upfront payment)</span>
                  </div>
                </div>
              </div>
              
              <div className="text-xs text-gray-500 bg-blue-50 p-2 rounded">
                <strong>Register Entry:</strong> No cash received now. Record {totalCost.toFixed(2)} SEK as accounts receivable.
                Invoice will be sent after return. Any damage costs will be added as "Avdrag deposition" line items.
              </div>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="space-y-3">
          <a
            href={`/bookings/${booking.id}/fulfill/print/contract`}
            target="_blank"
            className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
          >
            <Printer className="w-5 h-5" />
            <span>Print Contract</span>
          </a>

          <Link
            href="/warehouse"
            className="w-full flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
          >
            Back to Warehouse Operations
          </Link>

          <Link
            href="/bookings"
            className="w-full flex items-center justify-center px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
          >
            Back to Calendar
          </Link>

          <Link
            href={`/bookings/${booking.id}/fulfill`}
            className="w-full flex items-center justify-center px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            View Fulfillment
          </Link>
        </div>

        {/* Next steps */}
        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
          <h3 className="font-medium text-blue-900 mb-2">Next Steps</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Print contract for customer signature</li>
            <li>• Hand over items to customer</li>
            <li>• Customer keeps one copy of the contract</li>
            <li>• File signed contract for records</li>
          </ul>
        </div>
      </div>
    </div>
  );
}