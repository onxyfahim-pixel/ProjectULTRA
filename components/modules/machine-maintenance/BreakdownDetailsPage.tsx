'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Printer,
  Edit,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  Building2,
  User,
  ShieldCheck,
  FileText,
  Flame,
  Plus,
} from 'lucide-react';
import {
  BreakdownRepairRecord,
  SparePartUsed,
  RepairStatus,
} from '@/lib/types/machine-maintenance';
import { printBreakdownWorkOrder } from './machine-maintenance-export-utils';
import { trackEntityView } from '@/lib/services/audit-trail-service';
import { RecordAuditHistory } from '@/components/ui/RecordAuditHistory';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useModulePermission } from '@/hooks/use-module-permission';

interface BreakdownDetailsPageProps {
  record: BreakdownRepairRecord;
  canEdit: boolean;
  onBack: () => void;
  onEdit: (record: BreakdownRepairRecord) => void;
  onCompleteRepair?: (updated: BreakdownRepairRecord) => void;
}

export function BreakdownDetailsPage({
  record,
  canEdit,
  onBack,
  onEdit,
  onCompleteRepair,
}: BreakdownDetailsPageProps) {
  const { user } = useErpAuth();
  const { canEdit: permCanEdit, canExport } = useModulePermission('machine_maintenance');
  const effectiveCanEdit = canEdit && permCanEdit;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  useEffect(() => {
    trackEntityView({
      entity: 'BreakdownRepair',
      entityId: record.id,
      entityCode: record.breakdownTicket,
      moduleName: 'Machine Maintenance Management',
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });
  }, [record.id, record.breakdownTicket, user]);

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-6 pb-20">
      {/* Top Header */}
      <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 rounded-2xl border border-slate-200 shadow-sm dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black font-mono text-rose-600 dark:text-rose-400">
                {record.breakdownTicket}
              </span>
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                  record.priority === 'CRITICAL_LINE_STOP'
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {record.priority.replace(/_/g, ' ')}
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                Category: {record.faultCategory}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Maintenance Work Order &amp; Repair Log
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() => printBreakdownWorkOrder(record)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4 text-rose-600" />
              <span>Print Work Order</span>
            </button>
          )}

          {effectiveCanEdit && (
            <button
              type="button"
              onClick={() => onEdit(record)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              <span>Update / Add Parts</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Target Machine</span>
          <div className="font-mono font-black text-blue-600 dark:text-blue-400 text-sm mt-0.5">
            {record.machineId}
          </div>
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">{record.machineName}</div>
          <div className="text-[10px] text-slate-400 mt-1">{record.location.section} &bull; {record.location.line}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Downtime Incurred</span>
          <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
            {record.downtimeMinutes ? `${record.downtimeMinutes} min (${(record.downtimeMinutes / 60).toFixed(1)} hrs)` : 'Active Downtime'}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">Start: {new Date(record.downtimeStart).toLocaleString()}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Repair Cost</span>
          <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
            ${(record.totalCostUSD || 0).toFixed(2)} USD
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            Parts: ${(record.sparePartsCostUSD || 0).toFixed(2)} | Labor: ${(record.laborCostUSD || 0).toFixed(2)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Repair Status</span>
          <div className="mt-1">
            <span
              className={`px-3 py-1 rounded-full text-xs font-black inline-block ${
                record.repairStatus === 'VERIFIED_CLOSED'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {record.repairStatus}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mt-1">Mechanic: {record.assignedMechanic}</div>
        </div>
      </div>

      {/* Fault & RCA Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
          Fault Diagnosis, Root Cause &amp; Corrective Action
        </h2>

        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Reported Fault Description</span>
            <p className="font-semibold text-slate-900 dark:text-white text-xs leading-relaxed">
              {record.faultDescription}
            </p>
            <p className="text-[10px] text-slate-400">
              Reported by {record.reportedBy} on {new Date(record.reportedTime).toLocaleString()}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-1">
              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
                Root Cause Analysis (RCA)
              </span>
              <p className="font-medium text-slate-800 dark:text-slate-200 text-xs leading-relaxed">
                {record.rootCause || 'Root cause analysis pending investigation by lead mechanic.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-1">
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                Corrective Repair Action Performed
              </span>
              <p className="font-medium text-slate-800 dark:text-slate-200 text-xs leading-relaxed">
                {record.repairAction || 'Repair actions currently being executed on factory floor.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Spare Parts Consumed Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Consumed Spare Parts &amp; Material Breakdown
            </h2>
            <p className="text-xs text-slate-400">Parts replaced from maintenance inventory store</p>
          </div>
          <span className="text-xs font-bold text-emerald-600">
            Total Parts Cost: ${(record.sparePartsCostUSD || 0).toFixed(2)}
          </span>
        </div>

        {(record.sparePartsUsed || []).length === 0 ? (
          <p className="text-xs text-slate-400 p-6 text-center">
            No replacement spare parts used for this repair work order.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-400">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Spare Part Name</th>
                  <th className="pb-2">Part Number</th>
                  <th className="pb-2 text-center">Quantity</th>
                  <th className="pb-2 text-right">Unit Cost</th>
                  <th className="pb-2 text-right">Total (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {record.sparePartsUsed.map((sp, idx) => (
                  <tr key={sp.id || idx}>
                    <td className="py-2.5 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="py-2.5 font-bold text-slate-900 dark:text-white">{sp.partName}</td>
                    <td className="py-2.5 font-mono text-slate-500">{sp.partNumber}</td>
                    <td className="py-2.5 text-center font-bold text-slate-800 dark:text-slate-200">{sp.quantity}</td>
                    <td className="py-2.5 text-right font-mono text-slate-600 dark:text-slate-400">${sp.unitCostUSD.toFixed(2)}</td>
                    <td className="py-2.5 text-right font-bold text-emerald-600">${sp.totalCostUSD.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Verification Sign-off */}
      {record.verifiedBy && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <strong className="text-emerald-800 dark:text-emerald-300">
              Verified &amp; Certified by Quality / Maintenance:
            </strong>
          </div>
          <p className="text-slate-600 dark:text-slate-300 mt-1 pl-6">
            Signed by <strong>{record.verifiedBy}</strong> on {record.verificationTimestamp || 'Date recorded'}.
            {record.verificationNotes && ` Notes: "${record.verificationNotes}"`}
          </p>
        </div>
      )}

      {/* Record Audit Trail & Change History */}
      <RecordAuditHistory
        entity="BreakdownRepair"
        entityId={record.id}
        entityCode={record.breakdownTicket}
        moduleName="Machine Maintenance Management"
        data={record}
        createdAt={(record as any).createdAt || record.downtimeStart}
        createdBy={(record as any).createdBy || record.assignedMechanic || 'Maintenance Engineer'}
        updatedAt={(record as any).updatedAt}
        updatedBy={(record as any).updatedBy || record.verifiedBy || record.assignedMechanic}
      />
      </div>
    </div>
  );
}
