'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';

const STEPS = [
  { status: 'APPROVED', label: 'Approved', endpoint: 'approve' },
  { status: 'OUT',      label: 'Out',      endpoint: 'complete-picking' },
  { status: 'RETURNED', label: 'Returned', endpoint: 'return' },
] as const;

const TRANSITION_LABELS: Record<string, string> = {
  APPROVED: 'Mark as Out',
  OUT:      'Mark as Returned',
};

export default function FulfillStatusButtons({
  bookingId,
  currentStatus,
}: {
  bookingId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const currentIdx = STEPS.findIndex((s) => s.status === currentStatus);
  const nextStep = currentIdx >= 0 && currentIdx < STEPS.length - 1 ? STEPS[currentIdx + 1] : null;

  async function advance() {
    if (!nextStep) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings/${bookingId}/${nextStep.endpoint}`, { method: 'POST' });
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
    <div className="bg-white border border-gray-200 rounded-md px-4 py-3 flex items-center justify-between gap-4">
      {/* Step pipeline */}
      <div className="flex items-center">
        {STEPS.map((step, i) => {
          const isDone    = currentIdx > i;
          const isCurrent = currentIdx === i;
          return (
            <div key={step.status} className="flex items-center">
              <div
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                  isCurrent ? 'bg-blue-100 text-blue-800' :
                  isDone    ? 'bg-green-100 text-green-700' :
                              'text-gray-400'
                }`}
              >
                {isDone && <Check size={11} />}
                {step.label}
              </div>
              {i < STEPS.length - 1 && (
                <ArrowRight size={13} className="mx-1.5 text-gray-300 shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      {/* Action + error */}
      <div className="flex items-center gap-3">
        {error && <span className="text-xs text-red-600">{error}</span>}
        {nextStep && (
          <button
            onClick={advance}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Updating…' : (TRANSITION_LABELS[currentStatus] ?? `Advance to ${nextStep.label}`)}
          </button>
        )}
        {!nextStep && currentStatus === 'RETURNED' && (
          <span className="text-xs text-green-700 font-medium flex items-center gap-1">
            <Check size={13} />
            Complete
          </span>
        )}
      </div>
    </div>
  );
}
