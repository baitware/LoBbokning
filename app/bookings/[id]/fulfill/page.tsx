// app/bookings/[id]/fulfill/page.tsx
import Link from 'next/link';
import { ChevronLeft, Printer, FileText, Send } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import BookingMetaClient from '../BookingMetaClient';
import FulfillmentLinesClient from './FulfillmentLinesClient';
import FulfillStatusButtons from './FulfillStatusButtons';
import { STATUS_CLASSES } from '@/lib/constants';

export const runtime = 'nodejs';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      customer: true,
      lines: {
        include: {
          product: { include: { category: true } },
          package: { include: { items: { include: { product: { include: { category: true } } } } } },
        },
      },
    },
  });

  if (!booking) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-gray-500">Booking not found.</p>
        <Link href="/bookings" className="text-sm text-blue-600 hover:underline">← Back to bookings</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/bookings"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50 shrink-0"
          >
            <ChevronLeft size={14} />
            Bookings
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold text-gray-900 truncate">
                {booking.title || booking.customer?.name || booking.id}
              </h1>
              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium shrink-0 ${STATUS_CLASSES[booking.status] ?? 'bg-gray-100 text-gray-700'}`}>
                {booking.status}
              </span>
            </div>
            {booking.customer && (
              <p className="text-xs text-gray-500 truncate">
                {booking.customer.name}{booking.customer.email && ` · ${booking.customer.email}`}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`/bookings/${booking.id}/fulfill/print/picklist`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            <Printer size={14} />
            Picklist
          </a>
          <a
            href={`/bookings/${booking.id}/fulfill/print/contract`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            <FileText size={14} />
            Contract
          </a>
          <a
            href={`/api/invoice/${booking.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            <Send size={14} />
            Invoice
          </a>
        </div>
      </div>

      {/* Status workflow */}
      <FulfillStatusButtons bookingId={booking.id} currentStatus={booking.status} />

      {/* Editable meta (customer, dates, title, notes) */}
      <BookingMetaClient
        bookingId={booking.id}
        customer={booking.customer}
        pickupAt={booking.pickupAt as unknown as string}
        returnAt={booking.returnAt as unknown as string}
        notesCustomer={booking.notesCustomer}
        title={booking.title}
        paymentMethod={booking.paymentMethod as 'CARD' | 'INVOICE'}
        depositAmount={booking.depositAmount}
      />

      {/* Items + Catalog */}
      <FulfillmentLinesClient bookingId={booking.id} />
    </div>
  );
}
