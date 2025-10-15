'use client';

import Link from 'next/link';
import { useState } from 'react';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/bookings', label: 'Bookings' },
  { href: '/warehouse', label: 'Warehouse Ops' },
  { href: '/customers', label: 'Customers' },
  { href: '/inventory', label: 'Inventory' },
  // { href: '/reports', label: 'Reports' }, // future
  // { href: '/settings', label: 'Settings' }, // future
];

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
          <button
            aria-label="Open menu"
            className="p-2 -ml-2 rounded hover:bg-gray-100"
            onClick={() => setOpen(true)}
          >
            {/* hamburger icon */}
            <div className="w-6 h-[2px] bg-gray-800 mb-1.5" />
            <div className="w-6 h-[2px] bg-gray-800 mb-1.5" />
            <div className="w-6 h-[2px] bg-gray-800" />
          </button>
          <Link href="/" className="font-semibold">Ljud & Bild — Console</Link>
          <div className="text-sm text-gray-500">v0.1</div>
        </div>
      </header>

      {/* Slide-out menu (from left) */}
      <div
        className={`fixed inset-0 z-50 transition ${open ? 'visible' : 'invisible'}`}
        aria-hidden={!open}
        onClick={() => setOpen(false)}
      >
        {/* backdrop */}
        <div className={`absolute inset-0 bg-black/30 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} />
        {/* panel */}
        <nav
          className={`absolute left-0 top-0 h-full w-72 bg-white shadow-xl p-4 transition-transform ${open ? 'translate-x-0' : '-translate-x-full'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="font-semibold">Menu</div>
            <button
              aria-label="Close menu"
              className="p-2 rounded hover:bg-gray-100"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
          </div>
          <ul className="space-y-1">
            {NAV.map(item => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block px-3 py-2 rounded hover:bg-gray-100"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t pt-4 text-xs text-gray-500">
            <div>Quick links</div>
            <ul className="mt-2 space-y-1">
              <li><Link href="/bookings" className="px-3 py-1 rounded hover:bg-gray-100" onClick={() => setOpen(false)}>Today’s bookings</Link></li>
              <li><Link href="/inventory" className="px-3 py-1 rounded hover:bg-gray-100" onClick={() => setOpen(false)}>Manage stock</Link></li>
            </ul>
          </div>
        </nav>
      </div>

      {/* Page content container */}
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
