import Link from 'next/link';

export default function Home() {
  const cards = [
    {
      href: '/bookings',
      title: 'Bookings',
      desc: 'Pending → Approved → Declined. Approve/Decline and see availability.',
    },
    {
      href: '/inventory',
      title: 'Inventory',
      desc: 'Manage Sound, Lighting, Misc. Add serials, adjust bulk, create packages.',
    },
    // Future:
    // { href: '/pick', title: 'Pick/Return', desc: 'Tablet-friendly picking and returns.' },
    // { href: '/reports', title: 'Reports', desc: 'Export summaries & utilization.' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Home</h1>
      <p className="text-gray-600 text-sm">Jump into your work. Use the ☰ menu (top-left) anytime.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map(c => (
          <Link key={c.href} href={c.href} className="group">
            <div className="bg-white rounded-xl shadow p-5 border group-hover:border-blue-500 transition">
              <div className="text-lg font-semibold">{c.title}</div>
              <div className="text-gray-600 text-sm mt-1">{c.desc}</div>
              <div className="mt-3 text-blue-600 text-sm">Open →</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
