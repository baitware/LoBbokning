'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const STATUS_CONFIG = {
  APPROVED: { label: 'Approved', activeClass: 'bg-blue-600 text-white', endpoint: 'approve' },
  OUT: { label: 'Out', activeClass: 'bg-amber-600 text-white', endpoint: 'complete-picking' },
  RETURNED: { label: 'Returned', activeClass: 'bg-green-600 text-white', endpoint: 'return' },
} as const;

export default function FulfillStatusButtons({ bookingId, currentStatus }: { bookingId: string; currentStatus: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleStatusChange(targetStatus: keyof typeof STATUS_CONFIG) {
    setBusy(true);
    setError('');
    try {
      const config = STATUS_CONFIG[targetStatus];
      const res = await fetch(`/api/bookings/${bookingId}/${config.endpoint}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || data.error || 'Failed to update status');
        return;
      }
      router.refresh();
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2 items-center">
      {(Object.entries(STATUS_CONFIG) as [keyof typeof STATUS_CONFIG, typeof STATUS_CONFIG[keyof typeof STATUS_CONFIG]][]).map(([status, config]) => (
        <button
          key={status}
          disabled={busy}
          onClick={() => handleStatusChange(status)}
          className={`px-3 py-2 rounded ${
            currentStatus === status ? config.activeClass : 'border bg-white'
          } ${busy ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {config.label}
        </button>
      ))}
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </div>
  );
}
