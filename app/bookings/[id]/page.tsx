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

  return (
    <div className="p-6 space-y-6">
      {/* Header + actions */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{booking.title || 'Booking'}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {booking.status === BookingStatus.OUT && (
            <Link 
              href={`/bookings/${booking.id}/return`}
              className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Process Return
            </Link>
          )}
          <form action={approve}>
            <button
              className={`px-3 py-2 rounded text-white ${
                blocked ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600'
              }`}
              disabled={blocked}
            >
              Approve
            </button>
          </form>
          <form action={decline}>
            <button className="px-3 py-2 bg-red-600 text-white rounded">Decline</button>
          </form>
          <Link href="/bookings" className="px-3 py-2 bg-gray-100 rounded border">
            Back
          </Link>
          <ConfirmButton
            confirmText="Delete this booking and all its lines? This cannot be undone."
            onConfirm={async () => {
              'use server';
              await removeBooking();
            }}
          >
            <span className="px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded cursor-pointer">
              Delete
            </span>
          </ConfirmButton>
        </div>
      </div>

      {/* Availability warning (when Approve was blocked) */}
      {searchParams?.warn === 'availability' && (
        <div className="p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded text-sm">
          Availability issues detected. Review the list below or click <strong>Approve anyway</strong> to override.
        </div>
      )}

      {/* Availability card */}
      <section className="bg-white rounded-xl shadow p-4">
        <h2 className="font-bold mb-2">Availability</h2>
        {availability.issues.length === 0 ? (
          <div className="text-green-700">Ready ✔</div>
        ) : (
          <ul className="list-disc ml-5 text-red-700">
            {availability.issues.map((i, idx) => (
              <li key={idx}>
                {i.label}: need {i.need}, have {i.have}
              </li>
            ))}
          </ul>
        )}
      </section>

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

      {/* Editable lines (items table + footer total) */}
      <EditableLinesClient bookingId={booking.id} />
    </div>
  );
}
