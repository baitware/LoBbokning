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

  return <ReturnClient booking={booking} />;
}