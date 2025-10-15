import Link from 'next/link';

export default function Home() {
  const cards = [
    {
      href: '/bookings',
      title: 'Bookings',
      desc: 'Calendar view, advanced booking management, real-time pricing, payment methods, and approval workflow.',
      icon: '📅',
      features: ['Calendar Views', 'Real-time Pricing', 'Payment Processing', 'Approval Workflow']
    },
    {
      href: '/customers',
      title: 'Customers',
      desc: 'Customer database with booking history, search functionality, student union management, and relationship tracking.',
      icon: '👥',
      features: ['Customer Database', 'Booking History', 'Search & Filter', 'Student Union Integration']
    },
    {
      href: '/inventory',
      title: 'Inventory',
      desc: 'Product catalog, package management, stock tracking, pricing with student deals, and availability monitoring.',
      icon: '📦',
      features: ['Product Catalog', 'Package Management', 'Stock Tracking', 'Deal Pricing']
    },
    // Picking queue for warehouse operations
        // Warehouse operations for equipment management
    {
      href: '/warehouse', 
      title: 'Warehouse Operations', 
      desc: 'Equipment pickup and return management with mobile-friendly interface.',
      icon: '🏭'
    },
    // Future:
    // { href: '/reports', title: 'Reports', desc: 'Export summaries & utilization.' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">LoB Booking Console</h1>
      <p className="text-gray-600 text-sm">Professional booking management system for Ljud & Bild student union. Use the ☰ menu (top-left) for quick navigation.</p>

      {/* System Status */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-center space-x-2 mb-2">
          <span className="text-green-600">✓</span>
          <span className="font-medium text-green-800">System Status: Operational</span>
        </div>
        <div className="text-sm text-green-700">
          Customer database, booking management, inventory tracking, and payment processing are all active.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(c => (
          <Link key={c.href} href={c.href} className="group">
            <div className="bg-white rounded-xl shadow p-6 border group-hover:border-blue-500 group-hover:shadow-lg transition-all duration-200">
              <div className="flex items-center space-x-3 mb-3">
                <span className="text-2xl">{c.icon}</span>
                <div className="text-xl font-semibold">{c.title}</div>
              </div>
              <div className="text-gray-600 text-sm mb-4">{c.desc}</div>
              
              {c.features && (
                <div className="mb-4">
                  <div className="grid grid-cols-2 gap-1">
                    {c.features.map((feature, idx) => (
                      <div key={idx} className="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1">
                        {feature}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="text-blue-600 text-sm font-medium group-hover:text-blue-700">
                Open →
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent Updates */}
      <div className="bg-blue-50 rounded-lg p-4 mt-8">
        <h3 className="font-medium text-blue-800 mb-2">Recent Updates</h3>
        <div className="text-sm text-blue-700 space-y-1">
          <div>✓ Centralized warehouse operations with return tracking</div>
          <div>✓ Enhanced mobile picking with accessories management</div>
          <div>✓ Enhanced customer database with booking history and search</div>
          <div>✓ Student union sections & committees with email-based assignment</div>
          <div>✓ Real-time pricing updates and deal calculations</div>
          <div>✓ Payment method integration with deposit handling</div>
        </div>
      </div>
    </div>
  );
}
