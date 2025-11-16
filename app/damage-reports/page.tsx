import { prisma } from '@/lib/prisma';
import { formatDateHuman } from '@/lib/date-format';
import DamageManagementClient from './DamageManagementClient';

export default async function DamageReportsPage() {
  // Get all damage records with related data
  const damageRecords = await (prisma as any).damageRecord.findMany({
    include: {
      booking: {
        include: {
          customer: true
        }
      },
      bookingLine: {
        include: {
          product: true,
          package: true
        }
      },
      product: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  }).catch(() => []); // Fallback if table doesn't exist yet

  const now = new Date();
  const monthlyCharges = damageRecords
    .filter((record: any) => {
      const created = new Date(record.createdAt);
      return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
    })
    .reduce((sum: number, record: any) => sum + record.costCents, 0);

  const totalCharges = damageRecords.reduce((sum: number, record: any) => sum + record.costCents, 0);

  const needingAssessment = damageRecords
    .filter((record: any) => record.repairStatus === 'needs_assessment')
    .reduce((sum: number, record: any) => sum + record.costCents, 0);

  const needingRepair = damageRecords
    .filter((record: any) => record.repairStatus === 'needs_repair')
    .reduce((sum: number, record: any) => sum + record.costCents, 0);

  const totalLoss = damageRecords
    .filter((record: any) => record.repairStatus === 'total_loss')
    .reduce((sum: number, record: any) => sum + record.costCents, 0);

  return (
    <div className="p-6 space-y-6">
            {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Damage Reports & Repair Tracking</h1>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Total Records</h3>
          <p className="text-3xl font-bold text-gray-600">{damageRecords.length}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Damage Charges – This Month</h3>
          <p className="text-3xl font-bold text-blue-600">{(monthlyCharges / 100).toFixed(2)} SEK</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Damage Charges – All Time</h3>
          <p className="text-3xl font-bold text-gray-900">{(totalCharges / 100).toFixed(2)} SEK</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Needs Assessment</h3>
          <p className="text-3xl font-bold text-red-600">{(needingAssessment / 100).toFixed(2)} SEK</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Needs Repair</h3>
          <p className="text-3xl font-bold text-orange-600">{(needingRepair / 100).toFixed(2)} SEK</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Total Loss</h3>
          <p className="text-3xl font-bold text-red-800">{(totalLoss / 100).toFixed(2)} SEK</p>
        </div>
      </div>

      {/* Damage Records Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">All Damage Records</h2>
        </div>
        
        {damageRecords.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No damage records found.
          </div>
        ) : (
          <DamageManagementClient damageRecords={damageRecords} />
        )}
      </div>
    </div>
  );
}
