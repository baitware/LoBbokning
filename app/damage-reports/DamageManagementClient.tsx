'use client';

import { useState } from 'react';
import { formatDateHuman } from '@/lib/date-format';
import { Check, X, AlertTriangle, Eye, Wrench, FileText } from 'lucide-react';

interface RepairStatusModalProps {
  record: any;
  onClose: () => void;
  onUpdateStatus: (recordId: string, status: string, notes?: string) => void;
}

function RepairStatusModal({ record, onClose, onUpdateStatus }: RepairStatusModalProps) {
  const [newStatus, setNewStatus] = useState(record.repairStatus || 'needs_assessment');
  const [repairNotes, setRepairNotes] = useState(record.repairNotes || '');

  const statusOptions = [
    { value: 'needs_assessment', label: 'Needs Assessment', color: 'bg-red-100 text-red-800' },
    { value: 'repairable', label: 'Repairable', color: 'bg-blue-100 text-blue-800' },
    { value: 'needs_repair', label: 'Needs Repair', color: 'bg-orange-100 text-orange-800' },
    { value: 'total_loss', label: 'Total Loss', color: 'bg-red-200 text-red-900' },
    { value: 'repaired', label: 'Repaired', color: 'bg-green-100 text-green-800' },
    { value: 'replaced', label: 'Replaced', color: 'bg-purple-100 text-purple-800' }
  ];

  const handleSubmit = () => {
    onUpdateStatus(record.id, newStatus, repairNotes);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-[500px] shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <Wrench className="w-5 h-5 mr-2" />
              Damage Record Details
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="space-y-3 text-sm mb-6">
            <div>
              <strong>Booking:</strong> #{record.bookingId.slice(-6)}
            </div>
            <div>
              <strong>Customer:</strong> {record.booking?.customer?.name || 'Unknown'}
            </div>
            <div>
              <strong>Item:</strong> {
                record.product?.name ||
                record.bookingLine?.product?.name || 
                record.bookingLine?.package?.name || 
                record.bookingLine?.rawLabel || 
                'Unknown Item'
              }
            </div>
            {record.heldQty > 0 && (
              <div className="text-sm text-gray-600">
                <strong>Inventory Hold:</strong> {record.heldQty} unit(s) currently {record.inventoryReleased ? 'back in stock' : 'outside inventory'}
              </div>
            )}
            <div>
              <strong>Customer Charge:</strong> {(record.costCents / 100).toFixed(2)} SEK
            </div>
            <div>
              <strong>Description:</strong>
              <p className="mt-1 text-gray-600 bg-gray-50 p-2 rounded">
                {record.description}
              </p>
            </div>
          </div>

          {/* Repair Status Update */}
          <div className="border-t pt-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Repair Status
              </label>
              <div className="grid grid-cols-1 gap-2">
                {statusOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setNewStatus(option.value)}
                    className={`p-2 text-left rounded-md border-2 transition-colors ${
                      newStatus === option.value
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${option.color}`}>
                      {option.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Repair Notes
              </label>
              <textarea
                value={repairNotes}
                onChange={(e) => setRepairNotes(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Add notes about repair status, actions taken, etc..."
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Update Status
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DamageManagementClientProps {
  damageRecords: any[];
}

export default function DamageManagementClient({ damageRecords }: DamageManagementClientProps) {
  const [filter, setFilter] = useState<'all' | 'needs_assessment' | 'needs_repair' | 'total_loss' | 'repaired' | 'replaced'>('all');
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  const filteredRecords = damageRecords.filter(record => {
    if (filter === 'needs_assessment') return record.repairStatus === 'needs_assessment';
    if (filter === 'needs_repair') return record.repairStatus === 'needs_repair';
    if (filter === 'total_loss') return record.repairStatus === 'total_loss';
    if (filter === 'repaired') return record.repairStatus === 'repaired';
    if (filter === 'replaced') return record.repairStatus === 'replaced';
    return true;
  });

    const handleRepairStatusUpdate = async (recordId: string, status: string, notes?: string) => {
    try {
      const response = await fetch(`/api/damage-records/${recordId}/repair-status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repairStatus: status,
          repairNotes: notes
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update repair status');
      }

      // Reload the page to show updated data
      window.location.reload();
    } catch (error) {
      console.error('Error updating repair status:', error);
      alert('Failed to update repair status. Please try again.');
    }
  };

  const getDamageTypeColor = (type: string) => {
    switch (type) {
      case 'lost': return 'bg-red-100 text-red-800';
      case 'broken': return 'bg-orange-100 text-orange-800';
      case 'worn': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRepairStatusColor = (status: string) => {
    switch (status) {
      case 'needs_assessment': return 'bg-red-100 text-red-800';
      case 'repairable': return 'bg-blue-100 text-blue-800';
      case 'needs_repair': return 'bg-orange-100 text-orange-800';
      case 'total_loss': return 'bg-red-200 text-red-900';
      case 'repaired': return 'bg-green-100 text-green-800';
      case 'replaced': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRepairStatusLabel = (status: string) => {
    switch (status) {
      case 'needs_assessment': return 'Needs Assessment';
      case 'repairable': return 'Repairable';
      case 'needs_repair': return 'Needs Repair';
      case 'total_loss': return 'Total Loss';
      case 'repaired': return 'Repaired';
      case 'replaced': return 'Replaced';
      default: return status;
    }
  };

  return (
    <div>
      {/* Filter Buttons */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex space-x-2 flex-wrap gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'all' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            All ({damageRecords.length})
          </button>
          <button
            onClick={() => setFilter('needs_assessment')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'needs_assessment' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Needs Assessment ({damageRecords.filter(r => r.repairStatus === 'needs_assessment').length})
          </button>
          <button
            onClick={() => setFilter('needs_repair')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'needs_repair' ? 'bg-orange-100 text-orange-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Needs Repair ({damageRecords.filter(r => r.repairStatus === 'needs_repair').length})
          </button>
          <button
            onClick={() => setFilter('total_loss')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'total_loss' ? 'bg-red-200 text-red-900' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Total Loss ({damageRecords.filter(r => r.repairStatus === 'total_loss').length})
          </button>
          <button
            onClick={() => setFilter('repaired')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'repaired' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Repaired ({damageRecords.filter(r => r.repairStatus === 'repaired').length})
          </button>
          <button
            onClick={() => setFilter('replaced')}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              filter === 'replaced' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Replaced ({damageRecords.filter(r => r.repairStatus === 'replaced').length})
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Booking
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Customer
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Item
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Inventory
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Customer Charge
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Repair Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredRecords.map((record) => (
              <tr key={record.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {formatDateHuman(record.createdAt)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600">
                  <a href={`/bookings/${record.bookingId}/prep`} className="hover:underline">
                    #{record.bookingId.slice(-6)}
                  </a>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {record.booking?.customer?.name || 'Unknown'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {record.product?.name ||
                   record.bookingLine?.product?.name || 
                   record.bookingLine?.package?.name || 
                   record.bookingLine?.rawLabel || 
                   'Unknown Item'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {record.heldQty > 0 ? (
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${record.inventoryReleased ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-yellow-50 text-yellow-800 border border-yellow-200'}`}>
                      {record.inventoryReleased ? `Back in stock (${record.heldQty})` : `On hold (${record.heldQty})`}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-500">Not tracked</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getDamageTypeColor(record.damageType)}`}>
                    {record.damageType}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {(record.costCents / 100).toFixed(2)} SEK
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getRepairStatusColor(record.repairStatus || 'needs_assessment')}`}>
                    {getRepairStatusLabel(record.repairStatus || 'needs_assessment')}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                  <button
                    onClick={() => setSelectedRecord(record)}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detail Modal */}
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
