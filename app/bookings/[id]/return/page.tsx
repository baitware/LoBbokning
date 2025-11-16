import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import ReturnClient from './ReturnClient';

export default async function ReturnPage({ params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      customer: {
        include: {
          section: true,
          committee: true
        }
      },
      lines: {
        include: {
          product: true,
          package: {
            include: {
              items: {
                include: {
                  product: true
                }
              }
            }
          }
        }
      },
      accessories: true
    }
  });

  if (!booking) {
    notFound();
  }

  if (!booking.customer) {
    notFound();
  }

  const normalizedBooking: Parameters<typeof ReturnClient>[0]['booking'] = {
    id: booking.id,
    status: booking.status,
    title: booking.title,
    returnAt: booking.returnAt ? booking.returnAt.toISOString() : '',
    customer: booking.customer,
    lines: booking.lines,
    accessories: booking.accessories ?? [],
  };

  return <ReturnClient booking={normalizedBooking} />;
}
