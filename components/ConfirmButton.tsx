'use client';
import { useState } from 'react';

export default function ConfirmButton({
  onConfirm, children, confirmText = 'Are you sure?', className = '',
}:{
  onConfirm: ()=>Promise<void>|void,
  children: React.ReactNode,
  confirmText?: string,
  className?: string
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    await onConfirm();
    setBusy(false);
    setOpen(false);
  }
  return (
    <>
      <button className={className} onClick={()=>setOpen(true)}>{children}</button>
      {open && (
        <div className="fixed inset-0 z-50" onClick={()=>!busy && setOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow p-5 w-[440px]"
               onClick={e=>e.stopPropagation()}>
            <div className="text-base font-semibold mb-2">Please confirm</div>
            <p className="text-sm text-gray-600 mb-4">{confirmText}</p>
            <div className="flex justify-end gap-2">
              <button className="px-3 py-2 border rounded" onClick={()=>!busy && setOpen(false)}>Cancel</button>
              <button className="px-3 py-2 bg-red-600 text-white rounded" disabled={busy} onClick={go}>
                {busy ? 'Working…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
