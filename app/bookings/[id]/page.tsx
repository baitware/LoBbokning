// app/bookings/[id]/page.tsx
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ChevronLeft, AlertTriangle, CheckCircle } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { checkBookingAvailability, rebuildAllocationsForBooking } from '@/lib/availability';
import { BookingStatus } from '@prisma/client';
import ConfirmButton from '@/components/ConfirmButton';
import BookingMetaClient from './BookingMetaClient';
import EditableLinesClient from './EditableLinesClient';
import { STATUS_CLASSES } from '@/lib/constants';

export const runtime = 'nodejs';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ [k: string]: string }>;
}) {
  const { id } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      customer: true,
      lines: {
        include: {
          product: true,
          package: { include: { items: { include: { product: true } } } },
        },
      },
    },
  });
  if (!booking) return <div className="text-sm text-gray-500">Booking not found.</div>;

  const availability = await checkBookingAvailability(booking.id);
  const blocked = availability.issues.length > 0 && !resolvedSearchParams?.force;

  async function approve() {
    'use server';
    const { issues } = await checkBookingAvailability(id);
    if (issues.length > 0) redirect(`/bookings/${id}?force=1&warn=availability`);
    await prisma.booking.update({ where: { id }, data: { status: BookingStatus.APPROVED } });
    await rebuildAllocationsForBooking(id);
    revalidatePath('/bookings');
    redirect('/bookings');
  }

  async function decline() {
    'use server';
    await prisma.$transaction(async (tx) => {
      await tx.allocation.deleteMany({ where: { bookingId: id } });
      await tx.booking.update({ where: { id }, data: { status: BookingStatus.CANCELLED } });
    });
    revalidatePath('/bookings');
    redirect('/bookings');
  }

  async function removeBooking() {
    'use server';
    await prisma.$transaction(async (tx) => {
      await tx.allocation.deleteMany({ where: { bookingId: id } });
      await tx.bookingLine.deleteMany({ where: { bookingId: id } });
      await tx.booking.delete({ where: { id } });
    });
    revalidatePath('/bookings');
    redirect('/bookings');
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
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
                {booking.title || booking.customer?.name || 'Booking'}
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {booking.status === BookingStatus.OUT && (
            <Link
              href={`/bookings/${booking.id}/return`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Process return
            </Link>
          )}
          <form action={approve}>
            <button
              disabled={blocked}
              title={blocked ? 'Resolve availability issues first, or click to override' : undefined}
              className={`inline-flex items-center px-3 py-1.5 text-sm font-medium rounded text-white ${
                blocked ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
              }`}
            >
              Approve
            </button>
          </form>
          <form action={decline}>
            <button className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50">
              Decline
            </button>
          </form>
          <ConfirmButton
            confirmText="Delete this booking and all its lines? This cannot be undone."
            onConfirm={async () => { 'use server'; await removeBooking(); }}
          >
            <span className="inline-flex items-center px-3 py-1.5 text-sm border border-red-200 text-red-600 rounded hover:bg-red-50 cursor-pointer">
              Delete
            </span>
          </ConfirmButton>
        </div>
      </div>

      {/* Availability warning */}
      {resolvedSearchParams?.warn === 'availability' && (
        <div className="flex gap-2 items-start p-3 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-800">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>Availability issues detected. Review below or click <strong>Approve</strong> to override.</span>
        </div>
      )}

      {/* Availability */}
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Availability</h2>
        </div>
        <div className="p-4">
          {availability.issues.length === 0 ? (
            <div className="flex items-center gap-1.5 text-sm text-green-700">
              <CheckCircle size={14} />
              All items available
            </div>
          ) : (
            <ul className="space-y-1">
              {availability.issues.map((issue, idx) => (
                <li key={idx} className="text-sm text-red-600">
                  {issue.label}: need {issue.need}, have {issue.have}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Editable meta */}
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

      {/* Editable lines */}
      <EditableLinesClient bookingId={booking.id} />
    </div>
  );
}
