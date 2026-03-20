'use client';

import Link from 'next/link';
import { useState } from 'react';
import { X, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/bookings', label: 'Bookings' },
  { href: '/warehouse', label: 'Warehouse Ops' },
  { href: '/customers', label: 'Customers' },
  { href: '/inventory', label: 'Inventory' },
];

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { dark, toggle } = useTheme();

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
        <div className="mx-auto max-w-6xl px-4 h-12 flex items-center justify-between">
          <button
            aria-label="Open menu"
            className="p-1.5 -ml-1.5 rounded hover:bg-gray-100"
            onClick={() => setOpen(true)}
          >
            <div className="w-5 h-[2px] bg-gray-700 mb-1" />
            <div className="w-5 h-[2px] bg-gray-700 mb-1" />
            <div className="w-5 h-[2px] bg-gray-700" />
          </button>
          <Link href="/" className="text-sm font-semibold text-gray-900">Ljud &amp; Bild — Console</Link>
          <div className="text-xs text-gray-400">v0.1</div>
        </div>
      </header>

      {/* Slide-out nav */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex"
          aria-modal
          onClick={() => setOpen(false)}
        >
          <div className="absolute inset-0 bg-black/40" />
          <nav
            className="relative w-64 bg-white border-r border-gray-200 h-full flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 h-12 border-b border-gray-200">
              <span className="text-sm font-semibold text-gray-900">Navigation</span>
              <button
                aria-label="Close menu"
                className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <ul className="p-2 space-y-0.5 flex-1">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block px-3 py-2 text-sm text-gray-700 rounded hover:bg-gray-100"
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="p-2 border-t border-gray-200">
              <button
                onClick={toggle}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 rounded hover:bg-gray-100"
                aria-label="Toggle dark mode"
              >
                {dark ? <Sun size={15} /> : <Moon size={15} />}
                {dark ? 'Light mode' : 'Dark mode'}
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Page content */}
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
