'use client';

import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Printer,
  Edit,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Building2,
  User,
  Wrench,
  CheckSquare,
} from 'lucide-react';
import { PreventiveMaintenanceRecord } from '@/lib/types/machine-maintenance';
import { printPreventiveMaintenanceChecklist } from './machine-maintenance-export-utils';
import { trackEntityView } from '@/lib/services/audit-trail-service';
import { RecordAuditHistory } from '@/components/ui/RecordAuditHistory';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useModulePermission } from '@/hooks/use-module-permission';

interface PreventiveMaintenanceDetailsPageProps {
  record: PreventiveMaintenanceRecord;
  canEdit: boolean;
  onBack: () => void;
  onEdit: (record: PreventiveMaintenanceRecord) => void;
}

export function PreventiveMaintenanceDetailsPage({
  record,
  canEdit,
  onBack,
  onEdit,
}: PreventiveMaintenanceDetailsPageProps) {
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
      entity: 'PreventiveMaintenance',
      entityId: record.id,
      entityCode: record.pmCode,
      moduleName: 'Machine Maintenance Management',
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });
  }, [record.id, record.pmCode, user]);

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-6 pb-20">
      {/* Top Header Bar */}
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
              <span className="text-xs font-black font-mono text-emerald-600 dark:text-emerald-400">
                {record.pmCode}
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {record.frequency} SCHEDULE
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              11-Point Maintenance Inspection Details
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() => printPreventiveMaintenanceChecklist(record)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4 text-emerald-600" />
              <span>Print Official Checklist</span>
            </button>
          )}

          {effectiveCanEdit && (
            <button
              type="button"
              onClick={() => onEdit(record)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              <span>Edit Record</span>
            </button>
          )}
        </div>
      </div>

      {/* Target Asset Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Machine Asset</span>
            <div className="font-mono font-black text-blue-600 dark:text-blue-400 text-sm mt-0.5">
              {record.machineId}
            </div>
            <div className="text-slate-700 dark:text-slate-300 font-bold">{record.machineName}</div>
          </div>

          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Location</span>
            <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
              {record.location.section} &bull; <strong className="text-blue-600">{record.location.line}</strong>
            </div>
            <div className="text-slate-400">{record.location.unit} &bull; {record.location.floor}</div>
          </div>

          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Timing &amp; Tech</span>
            <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
              Due: {record.dueDate} {record.completionDate ? `(Done: ${record.completionDate})` : ''}
            </div>
            <div className="text-slate-500">Tech: {record.assignedTechnician}</div>
          </div>

          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overall Result</span>
            <div className="mt-1">
              <span
                className={`px-3 py-1 rounded-full text-xs font-black inline-block ${
                  record.overallResult === 'PASS'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                    : record.overallResult === 'PASS_WITH_REMARKS'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {record.overallResult}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 11 Checking Points Breakdown Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
          Standard 11-Point Technical Inspection Verification
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="p-3 text-center w-12">#</th>
                <th className="p-3">Inspection Parameter</th>
                <th className="p-3">Quality Standard Criteria</th>
                <th className="p-3 text-center w-28">Status</th>
                <th className="p-3">Remarks / Adjustments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {(record.checkingPoints || []).map((cp) => (
                <tr key={cp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="p-3 text-center font-bold font-mono text-slate-400">
                    {cp.id}
                  </td>
                  <td className="p-3 font-bold text-slate-900 dark:text-white">
                    {cp.name}
                  </td>
                  <td className="p-3 text-slate-500 dark:text-slate-400 text-[11px] max-w-[280px]">
                    {cp.standardCriteria}
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${
                        cp.status === 'PASS'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                          : cp.status === 'ADJUSTED'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                          : cp.status === 'FAIL'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cp.status}
                    </span>
                  </td>
                  <td className="p-3 text-slate-700 dark:text-slate-300 font-medium">
                    {cp.remarks || cp.actionTaken || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verification Sign-off Box */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-bold text-slate-800 dark:text-slate-200">
            Sign-off Certification:
          </span>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            Verified by: <strong>{record.verifiedBy || 'Engr. Kamal Hossain (Maintenance Head)'}</strong> on{' '}
            {record.verificationDate || record.dueDate}
          </p>
        </div>

        {record.notes && (
          <div className="text-slate-600 dark:text-slate-400 italic">
            "{record.notes}"
          </div>
        )}
      </div>

      {/* Record Audit Trail & Change History */}
      <RecordAuditHistory
        entity="PreventiveMaintenance"
        entityId={record.id}
        entityCode={record.pmCode}
        moduleName="Machine Maintenance Management"
        data={record}
        createdAt={(record as any).createdAt || record.dueDate}
        createdBy={(record as any).createdBy || record.assignedTechnician || 'Maintenance Engineer'}
        updatedAt={(record as any).updatedAt || record.completionDate}
        updatedBy={(record as any).updatedBy || record.verifiedBy || record.assignedTechnician}
      />
      </div>
    </div>
  );
}
