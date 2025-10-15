// app/bookings/[id]/fulfill/page.tsx
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import BookingMetaClient from '../BookingMetaClient';
import FulfillmentLinesClient from './FulfillmentLinesClient';
import { revalidatePath } from 'next/cache';

export const runtime = 'nodejs';

export default async function Page({ params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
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
      <div className="p-6 space-y-4">
        <div className="text-lg font-semibold">Booking not found.</div>
        <Link href="/bookings" className="text-blue-600 underline">
          ← Back to calendar
        </Link>
      </div>
    );
  }

  // ----- Server actions (named, each marked with "use server") -----
  async function setApproved() {
    'use server';
    await prisma.booking.update({ where: { id: params.id }, data: { status: BookingStatus.APPROVED } });
    revalidatePath(`/bookings/${params.id}/fulfill`);
    revalidatePath('/bookings');
  }
  async function setOut() {
    'use server';
    const booking = await prisma.booking.update({ 
      where: { id: params.id }, 
      data: { status: BookingStatus.OUT },
      select: { customerId: true }
    });
    
    // Update customer stats when booking goes OUT
    if (booking.customerId) {
      const { updateCustomerStats } = await import('@/lib/customer-utils');
      await updateCustomerStats(booking.customerId);
    }
    
    revalidatePath(`/bookings/${params.id}/fulfill`);
    revalidatePath('/bookings');
  }
  async function setReturned() {
    'use server';
    const booking = await prisma.booking.update({ 
      where: { id: params.id }, 
      data: { status: BookingStatus.RETURNED },
      select: { customerId: true }
    });
    
    // Update customer stats when booking is RETURNED
    if (booking.customerId) {
      const { updateCustomerStats } = await import('@/lib/customer-utils');
      await updateCustomerStats(booking.customerId);
    }
    
    revalidatePath(`/bookings/${params.id}/fulfill`);
    revalidatePath('/bookings');
  }
  // ----------------------------------------------------------------

  return (
    <div className="p-6 space-y-6">
      {/* Header + actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Link href="/bookings" className="px-3 py-2 border rounded bg-white">
            ← Calendar
          </Link>
          <h1 className="text-2xl font-semibold">Fulfillment</h1>
          <span className="text-xs px-2 py-1 rounded border capitalize">
            {booking.status.toLowerCase()}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            className="px-3 py-2 border rounded bg-white"
            href={`/bookings/${booking.id}/fulfill/print/picklist`}
            target="_blank"
          >
            Print picklist
          </a>
          <a
            className="px-3 py-2 border rounded bg-white"
            href={`/bookings/${booking.id}/fulfill/print/contract`}
            target="_blank"
          >
            Print contract
          </a>
          <a className="px-3 py-2 border rounded bg-white" href={`/api/invoice/${booking.id}`}>
            Send invoice
          </a>

          {/* Status toggles (each uses a named server action) */}
          <form action={setApproved}>
            <button
              className={`px-3 py-2 rounded ${
                booking.status === BookingStatus.APPROVED ? 'bg-blue-600 text-white' : 'border bg-white'
              }`}
            >
              Approved
            </button>
          </form>
          <form action={setOut}>
            <button
              className={`px-3 py-2 rounded ${
                booking.status === BookingStatus.OUT ? 'bg-amber-600 text-white' : 'border bg-white'
              }`}
            >
              Out
            </button>
          </form>
          <form action={setReturned}>
            <button
              className={`px-3 py-2 rounded ${
                booking.status === BookingStatus.RETURNED ? 'bg-green-600 text-white' : 'border bg-white'
              }`}
            >
              Returned
            </button>
          </form>
        </div>
      </div>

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

      {/* Items (qty, price, storage) incl. packages, add items/packages, live total */}
      <FulfillmentLinesClient bookingId={booking.id} />
    </div>
  );
}
