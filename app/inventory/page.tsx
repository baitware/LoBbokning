import { prisma } from '@/lib/prisma';
import InventoryClient from './ui/InventoryClient';

export const runtime = 'nodejs';

export default async function InventoryPage() {
  const [categories, products, packages] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
    prisma.product.findMany({
      where: { active: true },
      include: { category: true }, // ⬅️ removed serials
      orderBy: { name: 'asc' }
    }),
    prisma.package.findMany({
      where: { active: true },
      include: {
        items: {
          include: {
            product: { include: { category: true } } // product only; no serials
          }
        }
      },
      orderBy: { name: 'asc' }
    })
  ]);

  return (
    <InventoryClient
      categories={categories}
      products={products as any}
      packages={packages as any}
    />
  );
}
