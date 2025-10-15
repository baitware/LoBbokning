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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={()=>!busy && setOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div className="relative bg-white rounded-xl shadow-lg p-6 w-full max-w-md text-center"
               onClick={e=>e.stopPropagation()}>
            <div className="text-lg font-semibold mb-3">Please confirm</div>
            <p className="text-sm text-gray-600 mb-6">{confirmText}</p>
            <div className="flex justify-center items-center gap-3">
              <button 
                className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50" 
                onClick={()=>!busy && setOpen(false)}
                disabled={busy}
              >
                Cancel
              </button>
              <button 
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50" 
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
