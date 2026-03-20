import { prisma } from '@/lib/prisma';
import DamageManagementClient from './DamageManagementClient';

export default async function DamageReportsPage() {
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
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  }).catch(() => []);

  const needingAssessment = damageRecords
    .filter((r: any) => r.repairStatus === 'needs_assessment')
    .reduce((sum: number, r: any) => sum + r.costCents, 0);

  const needingRepair = damageRecords
    .filter((r: any) => r.repairStatus === 'needs_repair')
    .reduce((sum: number, r: any) => sum + r.costCents, 0);

  const totalLoss = damageRecords
    .filter((r: any) => r.repairStatus === 'total_loss')
    .reduce((sum: number, r: any) => sum + r.costCents, 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Damage Reports</h1>
        <p className="text-sm text-gray-500">Repair tracking for damaged equipment</p>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Total Records</p>
          <p className="text-xl font-semibold text-gray-900 mt-1">{damageRecords.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Needs Assessment</p>
          <p className="text-xl font-semibold text-red-600 mt-1">{(needingAssessment / 100).toFixed(0)} kr</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Needs Repair</p>
          <p className="text-xl font-semibold text-yellow-700 mt-1">{(needingRepair / 100).toFixed(0)} kr</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-md px-4 py-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Total Loss</p>
          <p className="text-xl font-semibold text-red-700 mt-1">{(totalLoss / 100).toFixed(0)} kr</p>
        </div>
      </div>

      {/* Records table */}
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">All Damage Records</h2>
        </div>
        {damageRecords.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-gray-500">
            No damage records found.
          </div>
        ) : (
          <DamageManagementClient damageRecords={damageRecords} />
        )}
      </div>
    </div>
  );
}
