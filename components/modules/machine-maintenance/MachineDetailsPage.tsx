'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Edit,
  Printer,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Wrench,
  DollarSign,
  Cpu,
  Layers,
  Building2,
  FileText,
  ShieldCheck,
  History,
  QrCode,
  Tag,
  Plus,
} from 'lucide-react';
import {
  MachineMasterRecord,
  PreventiveMaintenanceRecord,
  BreakdownRepairRecord,
} from '@/lib/types/machine-maintenance';
import { printSingleMachineIdentitySheet } from './machine-maintenance-export-utils';
import { trackEntityView } from '@/lib/services/audit-trail-service';
import { RecordAuditHistory } from '@/components/ui/RecordAuditHistory';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useModulePermission } from '@/hooks/use-module-permission';

interface MachineDetailsPageProps {
  machine: MachineMasterRecord;
  pmRecords: PreventiveMaintenanceRecord[];
  breakdownRecords: BreakdownRepairRecord[];
  canEdit: boolean;
  onBack: () => void;
  onEdit: (machine: MachineMasterRecord) => void;
  onSchedulePm: (machineId: string) => void;
  onReportBreakdown: (machineId: string) => void;
  onViewPmDetails?: (pm: PreventiveMaintenanceRecord) => void;
  onViewBreakdownDetails?: (bd: BreakdownRepairRecord) => void;
}

export function MachineDetailsPage({
  machine,
  pmRecords,
  breakdownRecords,
  canEdit,
  onBack,
  onEdit,
  onSchedulePm,
  onReportBreakdown,
  onViewPmDetails,
  onViewBreakdownDetails,
}: MachineDetailsPageProps) {
  const { user } = useErpAuth();
  const { canCreate, canEdit: permCanEdit, canExport } = useModulePermission('machine_maintenance');
  const effectiveCanEdit = canEdit && permCanEdit;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  // Audit record view on mount
  useEffect(() => {
    trackEntityView({
      entity: 'MachineMaster',
      entityId: machine.id,
      entityCode: machine.machineId,
      moduleName: 'Machine Maintenance Management',
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });
  }, [machine.id, machine.machineId, user]);

  // Linked records for this specific machine
  const machinePms = pmRecords.filter((p) => p.machineId === machine.machineId);
  const machineBreakdowns = breakdownRecords.filter((b) => b.machineId === machine.machineId);

  const totalDowntimeMinutes = machineBreakdowns.reduce((sum, b) => sum + (b.downtimeMinutes || 0), 0);
  const totalRepairCost = machineBreakdowns.reduce((sum, b) => sum + (b.totalCostUSD || 0), 0);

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
              <span className="text-xs font-black font-mono text-blue-600 dark:text-blue-400">
                {machine.machineId}
              </span>
              <span className="text-[10px] font-black font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {machine.quantity || 1} {(machine.quantity || 1) === 1 ? 'Unit' : 'Units'}
              </span>
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                  machine.currentCondition === 'OPERATIONAL'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : machine.currentCondition === 'BREAKDOWN'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}
              >
                {machine.currentCondition}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {machine.machineName}
            </h1>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {(canCreate || effectiveCanEdit) && (
            <button
              type="button"
              onClick={() => onSchedulePm(machine.machineId)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Schedule PM</span>
            </button>
          )}

          {(canCreate || effectiveCanEdit) && (
            <button
              type="button"
              onClick={() => onReportBreakdown(machine.machineId)}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 border border-rose-200 dark:border-rose-800 transition-all cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>Report Breakdown</span>
            </button>
          )}

          {canExport && (
            <button
              type="button"
              onClick={() => printSingleMachineIdentitySheet(machine)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <span>Print Tag / Sheet</span>
            </button>
          )}

          {effectiveCanEdit && (
            <button
              type="button"
              onClick={() => onEdit(machine)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              <span>Edit Asset</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Overview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Specifications Card */}
        <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center font-bold">
                <Cpu className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Technical Specifications &amp; Allocation
              </h2>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">
              SN: {machine.serialNumber}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Brand &amp; Model</span>
              <p className="text-xs font-black text-slate-900 dark:text-white mt-1">
                {machine.brand} {machine.model}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Machine Category</span>
              <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                {machine.machineType}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Factory Line</span>
              <p className="text-xs font-bold text-blue-600 dark:text-blue-400 mt-1">
                {machine.line} ({machine.section})
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unit &amp; Floor</span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                {machine.unit} &bull; {machine.floor}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Purchase Date</span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                {machine.purchaseDate}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Warranty Status</span>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {machine.warrantyStatus} (Exp: {machine.warrantyExpiryDate})
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Power Drive</span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                {machine.powerRating || '220V Servo'}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Air Requirement</span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                {machine.airPressureRequired || '0.5 MPa'}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lubrication Standard</span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                {machine.oilType || 'Defrix ISO VG 10'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-blue-950 dark:text-blue-200">
                Supplier: {machine.supplier}
              </span>
              <span className="text-slate-500 font-semibold">
                Asset Value: ${((machine.purchasePriceUSD || 0)).toLocaleString()} USD
              </span>
            </div>
            {machine.assignedOperator && (
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                Assigned Floor Operator: <strong>{machine.assignedOperator}</strong>
              </p>
            )}
            {machine.notes && (
              <p className="text-slate-500 dark:text-slate-400 mt-1 italic">
                "{machine.notes}"
              </p>
            )}
          </div>
        </div>

        {/* QR & Quick Stats Card */}
        <div className="space-y-5">
          {/* Quick Lifecycle Performance */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Lifetime Reliability Metrics
            </h3>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-xs text-slate-500">Preventive PMs Done:</span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {machinePms.filter((p) => p.status === 'COMPLETED').length} / {machinePms.length}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-xs text-slate-500">Breakdown Incidents:</span>
                <span className="text-xs font-black text-rose-600 dark:text-rose-400">
                  {machineBreakdowns.length}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-xs text-slate-500">Total Downtime:</span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {totalDowntimeMinutes} min ({(totalDowntimeMinutes / 60).toFixed(1)} hrs)
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-xs text-slate-500">Total Maintenance Cost:</span>
                <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                  ${totalRepairCost.toFixed(2)} USD
                </span>
              </div>
            </div>
          </div>

          {/* QR Verification Badge representation */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 mx-auto flex items-center justify-center">
              <QrCode className="w-8 h-8" />
            </div>
            <div>
              <div className="text-xs font-black text-slate-900 dark:text-white">
                Mobile Asset Tag
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Scan on factory floor to view live maintenance history and log breakdowns instantly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => printSingleMachineIdentitySheet(machine)}
              className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Print Machine Label Tag
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Section 1: Preventive Maintenance History for this Machine */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center font-bold">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Preventive Maintenance Schedule &amp; History
              </h3>
              <p className="text-xs text-slate-400">Routine 11-point inspection schedules and completion logs</p>
            </div>
          </div>

          {(canCreate || effectiveCanEdit) && (
            <button
              type="button"
              onClick={() => onSchedulePm(machine.machineId)}
              className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add PM Schedule</span>
            </button>
          )}
        </div>

        {machinePms.length === 0 ? (
          <p className="text-xs text-slate-400 p-6 text-center">
            No preventive maintenance schedules logged yet for this machine.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-400">
                  <th className="pb-2">PM Code</th>
                  <th className="pb-2">Frequency</th>
                  <th className="pb-2">Due Date</th>
                  <th className="pb-2">Completion</th>
                  <th className="pb-2">Assigned Technician</th>
                  <th className="pb-2 text-center">Status</th>
                  <th className="pb-2 text-center">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {machinePms.map((pm) => (
                  <tr
                    key={pm.id}
                    onClick={() => onViewPmDetails && onViewPmDetails(pm)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="py-2.5 font-bold font-mono text-blue-600">{pm.pmCode}</td>
                    <td className="py-2.5 font-semibold text-slate-700 dark:text-slate-300">{pm.frequency}</td>
                    <td className="py-2.5 font-mono text-slate-600 dark:text-slate-400">{pm.dueDate}</td>
                    <td className="py-2.5 font-mono text-slate-600 dark:text-slate-400">{pm.completionDate || '-'}</td>
                    <td className="py-2.5 font-semibold text-slate-800 dark:text-slate-200">{pm.assignedTechnician}</td>
                    <td className="py-2.5 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {pm.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-center font-bold">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        pm.overallResult === 'PASS' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        {pm.overallResult}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sub-Section 2: Breakdown & Work Orders for this Machine */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center font-bold">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Breakdown &amp; Repair Work Orders
              </h3>
              <p className="text-xs text-slate-400">Reported line stoppages, repairs, and consumed spare parts</p>
            </div>
          </div>

          {(canCreate || effectiveCanEdit) && (
            <button
              type="button"
              onClick={() => onReportBreakdown(machine.machineId)}
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Report Breakdown</span>
            </button>
          )}
        </div>

        {machineBreakdowns.length === 0 ? (
          <p className="text-xs text-slate-400 p-6 text-center">
            Excellent! No breakdown incidents recorded for this machine.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-400">
                  <th className="pb-2">Ticket #</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2">Priority</th>
                  <th className="pb-2">Fault Description</th>
                  <th className="pb-2">Downtime</th>
                  <th className="pb-2">Cost (USD)</th>
                  <th className="pb-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {machineBreakdowns.map((bd) => (
                  <tr
                    key={bd.id}
                    onClick={() => onViewBreakdownDetails && onViewBreakdownDetails(bd)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="py-2.5 font-bold font-mono text-rose-600">{bd.breakdownTicket}</td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300 font-semibold">{bd.faultCategory}</td>
                    <td className="py-2.5 font-bold text-[10px] text-rose-500">{bd.priority}</td>
                    <td className="py-2.5 max-w-[280px] truncate text-slate-800 dark:text-slate-200" title={bd.faultDescription}>
                      {bd.faultDescription}
                    </td>
                    <td className="py-2.5 font-semibold text-slate-700 dark:text-slate-300">
                      {bd.downtimeMinutes ? `${bd.downtimeMinutes} min` : 'In Progress'}
                    </td>
                    <td className="py-2.5 font-bold text-emerald-600">
                      ${(bd.totalCostUSD || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        bd.repairStatus === 'VERIFIED_CLOSED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}>
                        {bd.repairStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Audit Trail & Change History */}
      <RecordAuditHistory
        entity="MachineMaster"
        entityId={machine.id}
        entityCode={machine.machineId}
        moduleName="Machine Maintenance Management"
        data={machine}
        createdAt={(machine as any).createdAt}
        createdBy={(machine as any).createdBy || machine.assignedOperator || 'Maintenance Engineer'}
        updatedAt={(machine as any).updatedAt}
        updatedBy={(machine as any).updatedBy}
      />
      </div>
    </div>
  );
}
