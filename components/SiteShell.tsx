'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/bookings', label: 'Bookings' },
  { href: '/warehouse', label: 'Warehouse Ops' },
  { href: '/customers', label: 'Customers' },
  { href: '/inventory', label: 'Inventory' },
  // { href: '/reports', label: 'Reports' }, // future
  // { href: '/settings', label: 'Settings' }, // future
];

const THEME_KEY = 'lob-theme';

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem(THEME_KEY) as 'light' | 'dark' | null;
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const nextTheme = stored ?? (prefersDark ? 'dark' : 'light');
    setTheme(nextTheme);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_KEY, theme);
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const isDark = theme === 'dark';

  return (
    <div className="min-h-screen transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur dark:border-gray-800 dark:bg-gray-900/80">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
          <button
            aria-label="Open menu"
            className="p-2 -ml-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
            onClick={() => setOpen(true)}
          >
            {/* hamburger icon */}
            <div className="w-6 h-[2px] bg-gray-800 dark:bg-gray-100 mb-1.5" />
            <div className="w-6 h-[2px] bg-gray-800 dark:bg-gray-100 mb-1.5" />
            <div className="w-6 h-[2px] bg-gray-800 dark:bg-gray-100" />
          </button>
          <Link href="/" className="font-semibold">
            Ljud & Bild — Console
          </Link>
          <div className="text-sm text-gray-500 dark:text-gray-400">v0.1</div>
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
          className={`absolute left-0 top-0 h-full w-72 border-r bg-white shadow-xl p-4 transition-transform dark:border-gray-800 dark:bg-gray-900 ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="font-semibold">Menu</div>
            <button
              aria-label="Close menu"
              className="p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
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
                  className="block px-3 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t pt-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
            <div>Quick links</div>
            <ul className="mt-2 space-y-1">
              <li>
                <Link
                  href="/bookings"
                  className="block px-3 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => setOpen(false)}
                >
                  Today’s bookings
                </Link>
              </li>
              <li>
                <Link
                  href="/inventory"
                  className="block px-3 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => setOpen(false)}
                >
                  Manage stock
                </Link>
              </li>
            </ul>
          </div>
          <div className="mt-4 border-t pt-4 text-sm text-gray-600 dark:border-gray-800 dark:text-gray-300">
            <div className="flex items-center justify-between">
              <span>Theme</span>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:text-gray-200 dark:hover:border-gray-500"
              >
                {isDark ? 'Use light mode' : 'Use dark mode'}
              </button>
            </div>
          </div>
        </nav>
      </div>

      {/* Page content container */}
      <main className="mx-auto max-w-6xl px-4 py-6 transition-colors">{children}</main>
    </div>
  );
}
