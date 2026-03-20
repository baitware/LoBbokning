'use client';

import { useState } from 'react';
import { formatDateHuman } from '@/lib/date-format';
import { X, Wrench } from 'lucide-react';

interface RepairStatusModalProps {
  record: any;
  onClose: () => void;
  onUpdateStatus: (recordId: string, status: string, notes?: string) => void;
}

function RepairStatusModal({ record, onClose, onUpdateStatus }: RepairStatusModalProps) {
  const [newStatus, setNewStatus] = useState(record.repairStatus || 'needs_assessment');
  const [repairNotes, setRepairNotes] = useState(record.repairNotes || '');

  const statusOptions = [
    { value: 'needs_assessment', label: 'Needs Assessment', cls: 'bg-red-100 text-red-800' },
    { value: 'repairable',       label: 'Repairable',       cls: 'bg-blue-100 text-blue-800' },
    { value: 'needs_repair',     label: 'Needs Repair',     cls: 'bg-yellow-100 text-yellow-800' },
    { value: 'total_loss',       label: 'Total Loss',       cls: 'bg-red-100 text-red-800' },
    { value: 'repaired',         label: 'Repaired',         cls: 'bg-green-100 text-green-800' },
  ];

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-gray-200 rounded-md shadow-md w-full max-w-md max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
            <Wrench size={14} />
            Damage Record Details
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Record info */}
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Booking</span>
              <span className="font-mono text-gray-700">#{record.bookingId.slice(-6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Customer</span>
              <span className="text-gray-900">{record.booking?.customer?.name || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Item</span>
              <span className="text-gray-900">
                {record.bookingLine?.product?.name ||
                  record.bookingLine?.package?.name ||
                  record.bookingLine?.rawLabel ||
                  'Unknown Item'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Cost</span>
              <span className="text-gray-900 font-medium">{(record.costCents / 100).toFixed(2)} SEK</span>
            </div>
            {record.description && (
              <div>
                <span className="text-gray-500 block mb-1">Description</span>
                <p className="text-gray-700 bg-gray-50 border border-gray-200 rounded px-2.5 py-1.5 text-xs">
                  {record.description}
                </p>
              </div>
            )}
          </div>

          {/* Repair status */}
          <div className="border-t border-gray-100 pt-4 space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">
                Repair Status
              </label>
              <div className="space-y-1.5">
                {statusOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setNewStatus(opt.value)}
                    className={`w-full text-left px-3 py-2 rounded border text-sm ${
                      newStatus === opt.value
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${opt.cls}`}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">
                Repair Notes
              </label>
              <textarea
                value={repairNotes}
                onChange={(e) => setRepairNotes(e.target.value)}
                rows={3}
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Notes about repair status, actions taken, etc."
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => { onUpdateStatus(record.id, newStatus, repairNotes); onClose(); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
          >
            Update Status
          </button>
        </div>
      </div>
    </div>
  );
}

const DAMAGE_TYPE_CLS: Record<string, string> = {
  lost:   'bg-red-100 text-red-800',
  broken: 'bg-yellow-100 text-yellow-800',
  worn:   'bg-gray-100 text-gray-700',
};

const REPAIR_STATUS_CLS: Record<string, string> = {
  needs_assessment: 'bg-red-100 text-red-800',
  repairable:       'bg-blue-100 text-blue-800',
  needs_repair:     'bg-yellow-100 text-yellow-800',
  total_loss:       'bg-red-100 text-red-800',
  repaired:         'bg-green-100 text-green-800',
};

const REPAIR_STATUS_LABEL: Record<string, string> = {
  needs_assessment: 'Needs Assessment',
  repairable:       'Repairable',
  needs_repair:     'Needs Repair',
  total_loss:       'Total Loss',
  repaired:         'Repaired',
};

type FilterKey = 'all' | 'needs_assessment' | 'needs_repair' | 'repaired';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all',              label: 'All' },
  { key: 'needs_assessment', label: 'Needs Assessment' },
  { key: 'needs_repair',     label: 'Needs Repair' },
  { key: 'repaired',         label: 'Repaired' },
];

interface DamageManagementClientProps {
  damageRecords: any[];
}

export default function DamageManagementClient({ damageRecords }: DamageManagementClientProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  const filteredRecords = filter === 'all'
    ? damageRecords
    : damageRecords.filter(r => r.repairStatus === filter);

  const handleRepairStatusUpdate = async (recordId: string, status: string, notes?: string) => {
    try {
      const res = await fetch(`/api/damage-records/${recordId}/repair-status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repairStatus: status, repairNotes: notes }),
      });
      if (!res.ok) throw new Error('Failed to update repair status');
      window.location.reload();
    } catch {
      alert('Failed to update repair status. Please try again.');
    }
  };

  return (
    <div>
      {/* Filters */}
      <div className="px-4 py-2.5 border-b border-gray-200 flex gap-1.5 flex-wrap">
        {FILTERS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-2.5 py-1 rounded text-xs font-medium ${
              filter === key
                ? 'bg-blue-100 text-blue-800'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {label} ({key === 'all' ? damageRecords.length : damageRecords.filter(r => r.repairStatus === key).length})
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Booking</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cost</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Repair Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredRecords.map((record) => (
              <tr key={record.id} className="hover:bg-gray-50">
                <td className="px-3 py-2 text-gray-500 whitespace-nowrap">
                  {formatDateHuman(record.createdAt)}
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <a
                    href={`/bookings/${record.bookingId}/fulfill`}
                    className="font-mono text-xs text-blue-600 hover:underline"
                  >
                    #{record.bookingId.slice(-6)}
                  </a>
                </td>
                <td className="px-3 py-2 text-gray-900 whitespace-nowrap">
                  {record.booking?.customer?.name || 'Unknown'}
                </td>
                <td className="px-3 py-2 text-gray-900">
                  {record.bookingLine?.product?.name ||
                    record.bookingLine?.package?.name ||
                    record.bookingLine?.rawLabel ||
                    'Unknown Item'}
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${DAMAGE_TYPE_CLS[record.damageType] ?? 'bg-gray-100 text-gray-700'}`}>
                    {record.damageType}
                  </span>
                </td>
                <td className="px-3 py-2 text-gray-900 font-medium whitespace-nowrap">
                  {(record.costCents / 100).toFixed(2)} SEK
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${REPAIR_STATUS_CLS[record.repairStatus ?? 'needs_assessment'] ?? 'bg-gray-100 text-gray-700'}`}>
                    {REPAIR_STATUS_LABEL[record.repairStatus ?? 'needs_assessment'] ?? record.repairStatus}
                  </span>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <button
                    onClick={() => setSelectedRecord(record)}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedRecord && (
        <RepairStatusModal
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
          onUpdateStatus={handleRepairStatusUpdate}
        />
      )}
    </div>
  );
}
