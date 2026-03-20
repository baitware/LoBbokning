import Link from 'next/link';
import { Calendar, Users, Package, Warehouse } from 'lucide-react';

const NAV_ITEMS = [
  {
    href: '/bookings',
    title: 'Bookings',
    desc: 'Calendar view, booking management, approval workflow, pricing.',
    icon: Calendar,
  },
  {
    href: '/customers',
    title: 'Customers',
    desc: 'Customer database, booking history, section/committee assignments.',
    icon: Users,
  },
  {
    href: '/inventory',
    title: 'Inventory',
    desc: 'Product catalog, packages, stock tracking, deal pricing.',
    icon: Package,
  },
  {
    href: '/warehouse',
    title: 'Warehouse',
    desc: 'Pickup queue, return management, damage reports.',
    icon: Warehouse,
  },
];

export default function Home() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">LoB Booking Console</h1>
        <p className="text-sm text-gray-500">AV equipment rental system for Ljud &amp; Bild. Use the ☰ menu for navigation.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {NAV_ITEMS.map(({ href, title, desc, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="bg-white border border-gray-200 rounded-md p-4 hover:border-blue-500 hover:bg-blue-50/30 group"
          >
            <div className="flex items-center gap-2 mb-1">
              <Icon size={15} className="text-gray-500 group-hover:text-blue-600" />
              <span className="text-sm font-semibold text-gray-900 group-hover:text-blue-700">{title}</span>
            </div>
            <p className="text-xs text-gray-500">{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
