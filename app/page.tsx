import Link from 'next/link';

const sections = [
  {
    href: '/bookings',
    title: 'Bookings',
    summary: 'Calendar, approvals, pricing, and day-to-day changes live here.',
    details: 'Jump in to adjust dates, approve requests, or keep tabs on what is out.',
    eyebrow: 'Scheduling hub',
  },
  {
    href: '/customers',
    title: 'Customers',
    summary: 'Searchable database with booking history and student union links.',
    details: 'Keep contact info tidy and see who belongs to which committee.',
    eyebrow: 'People',
  },
  {
    href: '/inventory',
    title: 'Inventory',
    summary: 'Product catalog, packages, and current availability.',
    details: 'Update stock counts, pricing, and storage notes in one place.',
    eyebrow: 'Gear',
  },
  {
    href: '/warehouse',
    title: 'Warehouse operations',
    summary: 'Picking queue, returns, and damage tracking.',
    details: 'Follow what should be prepped today and what is coming back.',
    eyebrow: 'Floor view',
  },
];

const highlights = [
  { label: 'Pickups today', value: '3' },
  { label: 'Returns waiting', value: '2' },
  { label: 'Items flagged', value: '1 damage report' },
];

const updates = [
  'Preparation view now handles accessories directly.',
  'Damage dashboard shows monthly charge totals.',
  'Customer auto-assignment cleaned up for section/committee emails.',
];

export default function Home() {
  return (
    <div className="space-y-8 transition-colors">
      <section className="space-y-3">
        <p className="text-sm uppercase tracking-wide text-gray-500 dark:text-gray-400">Ljud & Bild</p>
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-50">Booking Console</h1>
        <p className="text-base text-gray-600 dark:text-gray-300 max-w-2xl">
          The tools we use every week—nothing more, nothing less. Start with the section you need,
          or use the menu to jump straight to today’s work.
        </p>
      </section>

      <section className="rounded-xl border bg-white shadow-sm divide-y dark:divide-gray-800 dark:border-gray-700 dark:bg-gray-800">
        <div className="px-6 py-4">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-200">Today at a glance</p>
        </div>
        <dl className="grid grid-cols-1 gap-y-4 px-6 py-4 sm:grid-cols-3 border-t text-sm text-gray-700 dark:border-gray-700 dark:text-gray-200">
          {highlights.map((item) => (
            <div key={item.label} className="space-y-1">
              <dt className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">{item.label}</dt>
              <dd className="text-lg font-semibold text-gray-900 dark:text-gray-50">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="group rounded-xl border bg-white px-5 py-4 shadow-sm transition hover:border-blue-400 hover:shadow dark:border-gray-700 dark:bg-gray-800"
          >
            <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">{section.eyebrow}</p>
            <h2 className="mt-1 text-xl font-semibold text-gray-900 dark:text-gray-50">{section.title}</h2>
            <p className="mt-2 text-sm text-gray-700 dark:text-gray-200">{section.summary}</p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{section.details}</p>
            <span className="mt-4 inline-flex items-center text-sm font-medium text-blue-600 group-hover:text-blue-700 dark:text-blue-300 dark:group-hover:text-blue-200">
              Open section
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="ml-1 h-4 w-4 stroke-current"
                strokeWidth={1.5}
              >
                <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </Link>
        ))}
      </section>

      <section className="rounded-xl border bg-gray-50 px-5 py-4 dark:border-gray-700 dark:bg-gray-800">
        <h3 className="text-sm font-medium text-gray-800 dark:text-gray-100">Recent adjustments</h3>
        <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
          {updates.map((update, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 rounded-full bg-gray-400 dark:bg-gray-500" />
              <span>{update}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
