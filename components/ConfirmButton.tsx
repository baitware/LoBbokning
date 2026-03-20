'use client';
import { useState } from 'react';

export default function ConfirmButton({
  onConfirm, children, confirmText = 'Are you sure?', className = '',
}: {
  onConfirm: () => Promise<void> | void;
  children: React.ReactNode;
  confirmText?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      setError('An error occurred. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function handleOpen() {
    setError(null);
    setOpen(true);
  }

  return (
    <>
      <button className={className} onClick={handleOpen}>{children}</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => !busy && setOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative bg-white border border-gray-200 rounded-md shadow-md w-full max-w-md"
               onClick={e => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-gray-200">
              <p className="text-sm font-semibold text-gray-900">Please confirm</p>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-gray-600">{confirmText}</p>
              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
              <button
                className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50 disabled:opacity-50"
                onClick={() => !busy && setOpen(false)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                className="inline-flex items-center px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                disabled={busy}
                onClick={go}
              >
                {busy ? 'Working…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
