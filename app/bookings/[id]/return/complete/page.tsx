import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Check, ArrowLeft, CreditCard, FileText } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';

export default async function ReturnCompletePage({ params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      customer: true,
      lines: {
        include: {
          product: true,
          package: true
        }
      }
    }
  });

  // Get damage records separately
  const damageRecords = await (prisma as any).damageRecord.findMany({
    where: { bookingId: params.id },
    orderBy: { createdAt: 'desc' },
    include: {
      product: true,
      bookingLine: {
        include: {
          product: true,
          package: true,
        },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const totalDamage = damageRecords.reduce((sum: number, record: any) => sum + record.costCents, 0);
  const originalDeposit = booking.paymentMethod === 'CARD' ? ((booking as any).depositAmount || 0) : 0;
  
  // For card payments, calculate deposit return
  let depositReturn = 0;
  let excessCharge = 0;
  
  if (booking.paymentMethod === 'CARD') {
    const remainingAfterDamage = originalDeposit - totalDamage;
    if (remainingAfterDamage >= 0) {
      depositReturn = remainingAfterDamage;
    } else {
      excessCharge = Math.abs(remainingAfterDamage);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-green-100 p-3 rounded-full">
              <Check className="w-8 h-8 text-green-600" />
            </div>
          </div>
          
          <h1 className="text-2xl font-bold text-center text-gray-900 mb-2">
            Return Complete
          </h1>
          
          <p className="text-center text-gray-600 mb-4">
            All items have been successfully returned for booking #{booking.id.slice(-6)}
          </p>
          
          <div className="text-center text-sm text-gray-500">
            Customer: <strong>{booking.customer?.name || 'Unknown'}</strong><br />
            Returned: {formatDateHuman((booking as any).returnedAt || new Date())}
          </div>
        </div>

        {/* Payment Summary */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center mb-4">
            {booking.paymentMethod === 'CARD' ? (
              <CreditCard className="w-5 h-5 text-blue-600 mr-2" />
            ) : (
              <FileText className="w-5 h-5 text-orange-600 mr-2" />
            )}
            <h2 className="text-lg font-semibold text-gray-900">
              {booking.paymentMethod === 'CARD' ? 'Deposit Summary' : 'Invoice Summary'}
            </h2>
          </div>

          {booking.paymentMethod === 'CARD' ? (
            /* Card Payment Summary */
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Original Deposit:</span>
                <span className="font-medium">{(originalDeposit / 100).toFixed(2)} SEK</span>
              </div>
              
              {totalDamage > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Damage Charges:</span>
                  <span className="font-medium text-red-600">-{(totalDamage / 100).toFixed(2)} SEK</span>
                </div>
              )}
              
              <hr className="border-gray-200" />
              
              {depositReturn > 0 && (
                <div className="flex justify-between text-lg font-semibold">
                  <span className="text-gray-900">Deposit Return:</span>
                  <span className="text-green-600">{(depositReturn / 100).toFixed(2)} SEK</span>
                </div>
              )}
              
              {excessCharge > 0 && (
                <div className="flex justify-between text-lg font-semibold">
                  <span className="text-gray-900">Additional Charge:</span>
                  <span className="text-red-600">{(excessCharge / 100).toFixed(2)} SEK</span>
                </div>
              )}
              
              {depositReturn === 0 && excessCharge === 0 && (
                <div className="text-center text-gray-600">
                  No deposit return - damage costs equal deposit amount
                </div>
              )}
            </div>
          ) : (
            /* Invoice Payment Summary */
            <div className="space-y-3">
              {totalDamage > 0 ? (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Damage Charges Added:</span>
                    <span className="font-medium text-red-600">{(totalDamage / 100).toFixed(2)} SEK</span>
                  </div>
                  <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded">
                    <strong>Note:</strong> Charges have been added to the invoice as "Avdrag deposition" line items.
                  </div>
                </>
              ) : (
                <div className="text-center text-gray-600">
                  No damage costs - invoice remains unchanged
                </div>
              )}
            </div>
          )}
        </div>

        {/* Damage Summary */}
        {damageRecords.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Damage Report</h3>
            <div className="space-y-3">
              {damageRecords.map((damage: any) => (
                <div key={damage.id} className="border border-gray-200 rounded p-3">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-medium text-gray-900">
                      {damage.damageType.charAt(0).toUpperCase() + damage.damageType.slice(1)} Damage
                    </span>
                    <span className="text-red-600 font-semibold">
                      {(damage.costCents / 100).toFixed(2)} SEK
                    </span>
                  </div>
                  <div className="text-sm text-gray-600 mb-2">
                    <span className="font-medium">Item:</span>{' '}
                    {damage.product?.name ||
                     damage.bookingLine?.product?.name ||
                     damage.bookingLine?.package?.name ||
                     damage.bookingLine?.rawLabel ||
                     'Unknown'}
                    {damage.heldQty > 0 && (
                      <span className="ml-2 text-xs text-gray-500">
                        ({damage.inventoryReleased ? 'Back in inventory' : `Held (${damage.heldQty})`})
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">{damage.description}</p>
                  <div className="mt-2">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                      damage.repairStatus === 'needs_assessment' ? 'bg-red-100 text-red-800' :
                      damage.repairStatus === 'repairable' ? 'bg-blue-100 text-blue-800' :
                      damage.repairStatus === 'needs_repair' ? 'bg-orange-100 text-orange-800' :
                      damage.repairStatus === 'total_loss' ? 'bg-red-200 text-red-900' :
                      damage.repairStatus === 'replaced' ? 'bg-purple-100 text-purple-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {damage.repairStatus.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between">
          <Link 
            href="/warehouse"
            className="flex items-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Warehouse
          </Link>
          
          <Link 
            href={booking.source === 'email' ? `/bookings/${booking.id}` : `/bookings/${booking.id}/prep`}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            View Booking Details
          </Link>
        </div>
      </div>
    </div>
  );
}
