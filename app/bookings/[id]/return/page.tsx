import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import ReturnClient from './ReturnClient';

export default async function ReturnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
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