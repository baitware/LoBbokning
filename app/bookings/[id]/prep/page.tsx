// app/bookings/[id]/prep/page.tsx
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@prisma/client';
import BookingMetaClient from '../BookingMetaClient';
import PreparationLinesClient from './PreparationLinesClient';
import { revalidatePath } from 'next/cache';
import { formatDateHuman } from '@/lib/date-format';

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
    revalidatePath(`/bookings/${params.id}/prep`);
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
    
    revalidatePath(`/bookings/${params.id}/prep`);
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
    
    revalidatePath(`/bookings/${params.id}/prep`);
    revalidatePath('/bookings');
  }
  // ----------------------------------------------------------------

  const summary = [
    { label: 'Pickup', value: formatDateHuman(booking.pickupAt!) },
    { label: 'Return', value: formatDateHuman(booking.returnAt!) },
    { label: 'Status', value: booking.status.toLowerCase() },
    { label: 'Customer', value: booking.customer?.name || '—' },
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
        <h1 className="text-3xl font-semibold text-gray-900">Preparation</h1>
        <span className="rounded-full border px-3 py-1 text-sm capitalize text-gray-700">
          {booking.status.toLowerCase()}
        </span>
        <div className="ml-auto flex flex-wrap gap-2 text-sm">
          <a
            className="inline-flex items-center rounded-full border px-4 py-2 font-medium text-gray-700 hover:border-gray-400"
            href={`/bookings/${booking.id}/prep/print/picklist`}
            target="_blank"
          >
            Print picklist
          </a>
          <a
            className="inline-flex items-center rounded-full border px-4 py-2 font-medium text-gray-700 hover:border-gray-400"
            href={`/bookings/${booking.id}/prep/print/contract`}
            target="_blank"
          >
            Print contract
          </a>
          <a
            className="inline-flex items-center rounded-full border px-4 py-2 font-medium text-gray-700 hover:border-gray-400"
            href={`/api/invoice/${booking.id}`}
          >
            Send invoice
          </a>
          <form action={setApproved}>
            <button
              className={`inline-flex items-center rounded-full px-4 py-2 font-medium ${
                booking.status === BookingStatus.APPROVED
                  ? 'border border-blue-200 bg-blue-50 text-blue-700'
                  : 'border text-gray-700 hover:border-gray-400'
              }`}
            >
              Approved
            </button>
          </form>
          <form action={setOut}>
            <button
              className={`inline-flex items-center rounded-full px-4 py-2 font-medium ${
                booking.status === BookingStatus.OUT
                  ? 'border border-amber-200 bg-amber-50 text-amber-700'
                  : 'border text-gray-700 hover:border-gray-400'
              }`}
            >
              Out
            </button>
          </form>
          <form action={setReturned}>
            <button
              className={`inline-flex items-center rounded-full px-4 py-2 font-medium ${
                booking.status === BookingStatus.RETURNED
                  ? 'border border-green-200 bg-green-50 text-green-700'
                  : 'border text-gray-700 hover:border-gray-400'
              }`}
            >
              Returned
            </button>
          </form>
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

      <PreparationLinesClient bookingId={booking.id} />
    </div>
  );
}
