// app/bookings/[id]/page.tsx
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { checkBookingAvailability, rebuildAllocationsForBooking } from '@/lib/availability';
import { BookingStatus } from '@prisma/client';
import ConfirmButton from '@/components/ConfirmButton';
import BookingMetaClient from './BookingMetaClient';
import EditableLinesClient from './EditableLinesClient';
import { formatDateHuman } from '@/lib/date-format';

export const runtime = 'nodejs';

export default async function Page({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { [k: string]: string };
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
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
  if (!booking) return <div className="p-6">Not found.</div>;

  const availability = await checkBookingAvailability(booking.id);
  const blocked = availability.issues.length > 0 && !searchParams?.force;

  // ---------- server actions ----------
  async function approve() {
    'use server';
    const { issues } = await checkBookingAvailability(params.id);
    if (issues.length > 0) {
      redirect(`/bookings/${params.id}?force=1&warn=availability`);
    }
    await prisma.booking.update({ where:{ id: params.id }, data:{ status: BookingStatus.APPROVED } });
    await rebuildAllocationsForBooking(params.id);
    revalidatePath('/bookings');
    redirect('/bookings');
  }

  async function decline() {
    'use server';
    await prisma.$transaction(async (tx) => {
      await tx.allocation.deleteMany({ where: { bookingId: params.id } });
      await tx.booking.update({ where: { id: params.id }, data: { status: BookingStatus.CANCELLED } });
    });
    revalidatePath('/bookings');
    redirect('/bookings');
  }
  async function removeBooking() {
    'use server';
    await prisma.$transaction(async (tx) => {
      await tx.allocation.deleteMany({ where: { bookingId: params.id } });
      await tx.bookingLine.deleteMany({ where: { bookingId: params.id } });
      await tx.booking.delete({ where: { id: params.id } });
    });
    revalidatePath('/bookings');
    redirect('/bookings');
  }
  // ------------------------------------

  const statusLabel = booking.status.toLowerCase();
  const summary = [
    { label: 'Pickup', value: formatDateHuman(booking.pickupAt!) },
    { label: 'Return', value: formatDateHuman(booking.returnAt!) },
    { label: 'Customer', value: booking.customer?.name || '—' },
    { label: 'Payment', value: booking.paymentMethod || '—' },
  ];

  return (
    <div className="space-y-8 px-6 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/bookings"
          className="inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
        >
          Back to calendar
        </Link>
        <h1 className="text-3xl font-semibold text-gray-900">{booking.title || 'Booking'}</h1>
        <span className="rounded-full border px-3 py-1 text-sm capitalize text-gray-700">{statusLabel}</span>
        <div className="ml-auto flex flex-wrap gap-2 text-sm">
          {booking.status === BookingStatus.OUT && (
            <Link
              href={`/bookings/${booking.id}/return`}
              className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
            >
              Process return
            </Link>
          )}
          <form action={approve}>
            <button
              className={`inline-flex items-center rounded-full px-4 py-2 font-medium text-white ${
                blocked ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
              }`}
              disabled={blocked}
            >
              Approve
            </button>
          </form>
          <form action={decline}>
            <button className="inline-flex items-center rounded-full bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700">
              Decline
            </button>
          </form>
          <ConfirmButton
            confirmText="Delete this booking and all its lines? This cannot be undone."
            onConfirm={async () => {
              'use server';
              await removeBooking();
            }}
          >
            <span className="inline-flex items-center rounded-full border border-red-200 px-4 py-2 font-medium text-red-700 hover:border-red-400">
              Delete
            </span>
          </ConfirmButton>
        </div>
      </div>

      <section className="rounded-xl border bg-white px-5 py-4 shadow-sm">
        <dl className="grid grid-cols-1 gap-4 text-sm text-gray-700 sm:grid-cols-4">
          {summary.map((item) => (
            <div key={item.label} className="space-y-1">
              <dt className="text-xs uppercase tracking-wide text-gray-500">{item.label}</dt>
              <dd className="text-base font-semibold text-gray-900">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {searchParams?.warn === 'availability' && (
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Availability issues detected. Review the list below or approve anyway to override.
        </div>
      )}

      <section className="rounded-xl border bg-white px-5 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Availability</h2>
          {availability.issues.length === 0 && <span className="text-sm text-green-600">Ready</span>}
        </div>
        {availability.issues.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-700">
            {availability.issues.map((issue, idx) => (
              <li key={idx}>
                {issue.label}: need {issue.need}, have {issue.have}
              </li>
            ))}
          </ul>
        )}
      </section>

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

      <EditableLinesClient bookingId={booking.id} />
    </div>
  );
}
