import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Check, CreditCard, FileText, ChevronLeft } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';

export default async function ReturnCompletePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      customer: true,
      lines: { include: { product: true, package: true } },
    },
  });

  const damageRecords = await (prisma as any).damageRecord.findMany({
    where: { bookingId: id },
    orderBy: { createdAt: 'desc' },
  });

  if (!booking) notFound();

  const totalDamage = damageRecords.reduce((s: number, r: any) => s + r.costCents, 0);
  const originalDeposit = booking.paymentMethod === 'CARD' ? ((booking as any).depositAmount || 0) : 0;
  const depositReturn = booking.paymentMethod === 'CARD' ? Math.max(0, originalDeposit - totalDamage) : 0;
  const excessCharge = booking.paymentMethod === 'CARD' && totalDamage > originalDeposit
    ? totalDamage - originalDeposit
    : 0;

  const REPAIR_LABELS: Record<string, string> = {
    needs_assessment: 'Needs assessment',
    repairable: 'Repairable',
    needs_repair: 'Needs repair',
    total_loss: 'Total loss',
  };

  const REPAIR_CLASSES: Record<string, string> = {
    needs_assessment: 'bg-red-100 text-red-800',
    repairable:       'bg-blue-100 text-blue-800',
    needs_repair:     'bg-yellow-100 text-yellow-800',
    total_loss:       'bg-red-200 text-red-900',
  };

  return (
    <div className="space-y-4 max-w-2xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href={`/bookings/${booking.id}/fulfill`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
        >
          <ChevronLeft size={14} />
          Booking
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-gray-900">Return complete</h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
              <Check size={11} /> Returned
            </span>
          </div>
          <p className="text-xs text-gray-500">
            {booking.customer?.name || '—'}
            {(booking as any).returnedAt && ` · ${formatDateHuman((booking as any).returnedAt)}`}
          </p>
        </div>
      </div>

      {/* Payment summary */}
      <section className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
          {booking.paymentMethod === 'CARD'
            ? <CreditCard size={14} className="text-blue-600" />
            : <FileText size={14} className="text-gray-500" />
          }
          <h2 className="text-sm font-semibold text-gray-900">
            {booking.paymentMethod === 'CARD' ? 'Deposit summary' : 'Invoice summary'}
          </h2>
        </div>
        <div className="p-4">
          {booking.paymentMethod === 'CARD' ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Original deposit</span>
                <span className="font-medium text-gray-900">{(originalDeposit / 100).toFixed(2)} SEK</span>
              </div>
              {totalDamage > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Damage deducted</span>
                  <span className="font-medium text-red-600">−{(totalDamage / 100).toFixed(2)} SEK</span>
                </div>
              )}
              <div className="pt-2 border-t border-gray-100">
                {depositReturn > 0 && (
                  <div className="flex justify-between font-semibold">
                    <span className="text-gray-900">Return to customer</span>
                    <span className="text-green-700">{(depositReturn / 100).toFixed(2)} SEK</span>
                  </div>
                )}
                {excessCharge > 0 && (
                  <div className="flex justify-between font-semibold">
                    <span className="text-gray-900">Additional charge</span>
                    <span className="text-red-600">{(excessCharge / 100).toFixed(2)} SEK</span>
                  </div>
                )}
                {depositReturn === 0 && excessCharge === 0 && (
                  <div className="text-sm text-gray-500">Damage equals deposit — no refund or extra charge.</div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-sm space-y-2">
              {totalDamage > 0 ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Damage added to invoice</span>
                    <span className="font-medium text-red-600">{(totalDamage / 100).toFixed(2)} SEK</span>
                  </div>
                  <div className="flex gap-2 items-start p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
                    Damage costs appear as "Avdrag deposition" line items on the invoice.
                  </div>
                </>
              ) : (
                <div className="text-gray-500">No damage costs — invoice unchanged.</div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Damage report */}
      {damageRecords.length > 0 && (
        <section className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Damage report</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {damageRecords.map((damage: any) => (
              <div key={damage.id} className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900 capitalize">
                    {damage.damageType} damage
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">{damage.description}</div>
                  <div className="mt-1.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${REPAIR_CLASSES[damage.repairStatus] ?? 'bg-gray-100 text-gray-700'}`}>
                      {REPAIR_LABELS[damage.repairStatus] ?? damage.repairStatus}
                    </span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-red-600 shrink-0">
                  {(damage.costCents / 100).toFixed(2)} SEK
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Navigation */}
      <div className="flex gap-2">
        <Link href="/bookings" className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">
          All bookings
        </Link>
        <Link
          href={`/bookings/${booking.id}/fulfill`}
          className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          View booking
        </Link>
      </div>
    </div>
  );
}
