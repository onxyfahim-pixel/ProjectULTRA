'use client';

import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Cpu,
  Calendar,
  AlertTriangle,
  BarChart3,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Flame,
  LayoutGrid,
  Percent,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import { useLiveModuleData } from '@/hooks/use-live-module-data';
import { useErpAuth } from '@/hooks/use-erp-auth';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';

import {
  MachineMasterRecord,
  PreventiveMaintenanceRecord,
  BreakdownRepairRecord,
} from '@/lib/types/machine-maintenance';
import {
  MOCK_MACHINE_MASTER,
  MOCK_PREVENTIVE_MAINTENANCE,
  MOCK_BREAKDOWN_REPAIRS,
} from '@/lib/db/machine-maintenance-mock-data';

// Subcomponents
import { MachineMasterTable } from '../modules/machine-maintenance/MachineMasterTable';
import { MachineEntryPage } from '../modules/machine-maintenance/MachineEntryPage';
import { MachineDetailsPage } from '../modules/machine-maintenance/MachineDetailsPage';
import { MachineEditPage } from '../modules/machine-maintenance/MachineEditPage';
import { MachineMasterExportModal } from '../modules/machine-maintenance/MachineMasterExportModal';

import { PreventiveMaintenanceTable } from '../modules/machine-maintenance/PreventiveMaintenanceTable';
import { PreventiveMaintenanceEntryPage } from '../modules/machine-maintenance/PreventiveMaintenanceEntryPage';
import { PreventiveMaintenanceDetailsPage } from '../modules/machine-maintenance/PreventiveMaintenanceDetailsPage';
import { PreventiveMaintenanceExportModal } from '../modules/machine-maintenance/PreventiveMaintenanceExportModal';

import { BreakdownRepairTable } from '../modules/machine-maintenance/BreakdownRepairTable';
import { BreakdownReportEntryPage } from '../modules/machine-maintenance/BreakdownReportEntryPage';
import { BreakdownDetailsPage } from '../modules/machine-maintenance/BreakdownDetailsPage';
import { BreakdownEditPage } from '../modules/machine-maintenance/BreakdownEditPage';
import { BreakdownExportModal } from '../modules/machine-maintenance/BreakdownExportModal';

import { MaintenanceKpiDashboard } from '../modules/machine-maintenance/MaintenanceKpiDashboard';
import { DeleteMachineModal } from '../modules/machine-maintenance/DeleteMachineModal';

export type MaintenanceSubmoduleType =
  | 'hub'
  | 'machine-master'
  | 'preventive-maintenance'
  | 'breakdown-repair'
  | 'kpi-dashboard';

export type MachineSubView =
  | { type: 'none' }
  | { type: 'add' }
  | { type: 'details'; machine: MachineMasterRecord }
  | { type: 'edit'; machine: MachineMasterRecord };

export type PmSubView =
  | { type: 'none' }
  | { type: 'add'; preselectedMachineId?: string }
  | { type: 'details'; record: PreventiveMaintenanceRecord }
  | { type: 'edit'; record: PreventiveMaintenanceRecord };

export type BreakdownSubView =
  | { type: 'none' }
  | { type: 'add'; preselectedMachineId?: string }
  | { type: 'details'; record: BreakdownRepairRecord }
  | { type: 'edit'; record: BreakdownRepairRecord };

export function MachineMaintenanceView() {
  const { user } = useErpAuth();
  const { canCreate, canEdit, canDelete, canExport } = useModulePermission('machine_maintenance');

  // Real-time persistent state synced across application restarts and WebSocket
  const [machines, setMachines] = useLiveModuleData<MachineMasterRecord[]>(
    'machine_master',
    MOCK_MACHINE_MASTER
  );

  const [pmRecords, setPmRecords] = useLiveModuleData<PreventiveMaintenanceRecord[]>(
    'preventive_maintenance',
    MOCK_PREVENTIVE_MAINTENANCE
  );

  const [breakdownRecords, setBreakdownRecords] = useLiveModuleData<BreakdownRepairRecord[]>(
    'breakdown_repairs',
    MOCK_BREAKDOWN_REPAIRS
  );

  // Active Submodule View
  const [activeSubmodule, setActiveSubmodule] = useState<MaintenanceSubmoduleType>('hub');

  // Dedicated Separate Pages state
  const [machineSubView, setMachineSubView] = useState<MachineSubView>({ type: 'none' });
  const [pmSubView, setPmSubView] = useState<PmSubView>({ type: 'none' });
  const [breakdownSubView, setBreakdownSubView] = useState<BreakdownSubView>({ type: 'none' });

  // Modals state
  const [isMachineExportOpen, setIsMachineExportOpen] = useState(false);
  const [selectedMachinesForExport, setSelectedMachinesForExport] = useState<MachineMasterRecord[]>([]);
  const [isPmExportOpen, setIsPmExportOpen] = useState(false);
  const [isBreakdownExportOpen, setIsBreakdownExportOpen] = useState(false);

  // Delete modal state
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    type: 'machine' | 'pm' | 'breakdown';
    targetId: string;
    targetName: string;
  } | null>(null);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // --- Handlers: Machine Master ---
  const handleSaveNewMachine = (newMachine: MachineMasterRecord) => {
    setMachines((prev) => [newMachine, ...prev]);
    trackEntityCreate('MachineMaster', newMachine.id, newMachine.machineId, newMachine, {
      userName: user?.name || 'Maintenance Engineer',
      userRole: user?.role || 'MAINTENANCE_ENGINEER',
      userId: user?.id,
      moduleName: 'Machine Maintenance Management',
      summary: `Registered machine asset ${newMachine.machineId} (${newMachine.brand} ${newMachine.model})`,
    });
    showToast(`Machine ${newMachine.machineId} registered successfully in Master Database.`);
  };

  const handleUpdateMachine = (updated: MachineMasterRecord) => {
    const existing = machines.find((m) => m.id === updated.id);
    setMachines((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    if (existing) {
      trackEntityUpdate('MachineMaster', updated.id, updated.machineId, existing, updated, {
        userName: user?.name || 'Maintenance Engineer',
        userRole: user?.role || 'MAINTENANCE_ENGINEER',
        userId: user?.id,
        moduleName: 'Machine Maintenance Management',
        summary: `Updated machine asset ${updated.machineId} specifications`,
      });
    }
    showToast(`Machine ${updated.machineId} specifications updated successfully.`);
  };

  const handleDeleteMachine = (id: string) => {
    const target = machines.find((m) => m.id === id);
    if (!target) return;

    setMachines((prev) => prev.filter((m) => m.id !== id));

    trackEntityDelete({
      entity: 'MachineMaster',
      entityId: id,
      entityCode: target.machineId,
      moduleName: 'Machine Maintenance Management',
      details: `Deleted machine asset ${target.machineId} (${target.brand} ${target.model}) from fleet.`,
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });

    showToast(`Machine ${target.machineId} permanently deleted from database.`);
  };

  // --- Handlers: Preventive Maintenance ---
  const handleSaveNewPm = (newPm: PreventiveMaintenanceRecord) => {
    setPmRecords((prev) => [newPm, ...prev]);
    trackEntityCreate('PreventiveMaintenance', newPm.id, newPm.pmCode, newPm, {
      userName: user?.name || 'Maintenance Engineer',
      userRole: user?.role || 'MAINTENANCE_ENGINEER',
      userId: user?.id,
      moduleName: 'Machine Maintenance Management',
      summary: `Scheduled PM ${newPm.pmCode} for machine ${newPm.machineId}`,
    });
    showToast(`Preventive Maintenance schedule ${newPm.pmCode} recorded successfully.`);
  };

  const handleUpdatePm = (updated: PreventiveMaintenanceRecord) => {
    const existing = pmRecords.find((p) => p.id === updated.id);
    setPmRecords((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (existing) {
      trackEntityUpdate('PreventiveMaintenance', updated.id, updated.pmCode, existing, updated, {
        userName: user?.name || 'Maintenance Engineer',
        userRole: user?.role || 'MAINTENANCE_ENGINEER',
        userId: user?.id,
        moduleName: 'Machine Maintenance Management',
        summary: `Updated PM schedule ${updated.pmCode}`,
      });
    }
    showToast(`PM schedule ${updated.pmCode} updated successfully.`);
  };

  const handleDeletePm = (id: string) => {
    const target = pmRecords.find((p) => p.id === id);
    if (!target) return;

    setPmRecords((prev) => prev.filter((p) => p.id !== id));

    trackEntityDelete({
      entity: 'PreventiveMaintenance',
      entityId: id,
      entityCode: target.pmCode,
      moduleName: 'Machine Maintenance Management',
      details: `Deleted PM schedule ${target.pmCode} for machine ${target.machineId}.`,
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });

    showToast(`PM schedule ${target.pmCode} deleted.`);
  };

  // --- Handlers: Breakdown & Repairs ---
  const handleSaveNewBreakdown = (newBreakdown: BreakdownRepairRecord) => {
    setBreakdownRecords((prev) => [newBreakdown, ...prev]);
    trackEntityCreate('BreakdownRepair', newBreakdown.id, newBreakdown.breakdownTicket, newBreakdown, {
      userName: user?.name || 'Maintenance Engineer',
      userRole: user?.role || 'MAINTENANCE_ENGINEER',
      userId: user?.id,
      moduleName: 'Machine Maintenance Management',
      summary: `Reported breakdown ticket ${newBreakdown.breakdownTicket} for machine ${newBreakdown.machineId}`,
    });

    // Automatically update target machine's condition in Machine Master to 'BREAKDOWN'
    setMachines((prev) =>
      prev.map((m) =>
        m.machineId === newBreakdown.machineId
          ? {
              ...m,
              currentCondition: 'BREAKDOWN',
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );

    showToast(`Breakdown ticket ${newBreakdown.breakdownTicket} reported. Target machine set to BREAKDOWN.`);
  };

  const handleUpdateBreakdown = (updated: BreakdownRepairRecord) => {
    const existing = breakdownRecords.find((b) => b.id === updated.id);
    setBreakdownRecords((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    if (existing) {
      trackEntityUpdate('BreakdownRepair', updated.id, updated.breakdownTicket, existing, updated, {
        userName: user?.name || 'Maintenance Engineer',
        userRole: user?.role || 'MAINTENANCE_ENGINEER',
        userId: user?.id,
        moduleName: 'Machine Maintenance Management',
        summary: `Updated breakdown work order ${updated.breakdownTicket}`,
      });
    }

    // If repair is verified and closed, restore machine condition in Machine Master to 'OPERATIONAL'
    if (updated.repairStatus === 'VERIFIED_CLOSED' || updated.repairStatus === 'REPAIRED') {
      setMachines((prev) =>
        prev.map((m) =>
          m.machineId === updated.machineId
            ? {
                ...m,
                currentCondition: 'OPERATIONAL',
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );
    }

    showToast(`Work Order ${updated.breakdownTicket} updated successfully.`);
  };

  const handleDeleteBreakdown = (id: string) => {
    const target = breakdownRecords.find((b) => b.id === id);
    if (!target) return;

    setBreakdownRecords((prev) => prev.filter((b) => b.id !== id));

    trackEntityDelete({
      entity: 'BreakdownRepair',
      entityId: id,
      entityCode: target.breakdownTicket,
      moduleName: 'Machine Maintenance Management',
      details: `Deleted breakdown ticket ${target.breakdownTicket} for machine ${target.machineId}.`,
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });

    showToast(`Breakdown record ${target.breakdownTicket} deleted.`);
  };

  // Quick aggregates for badges
  const overduePmCount = pmRecords.filter((p) => p.status === 'OVERDUE').length;
  const activeLineStopsCount = breakdownRecords.filter(
    (b) => b.priority === 'CRITICAL_LINE_STOP' && b.repairStatus !== 'VERIFIED_CLOSED'
  ).length;

  // -------------------------------------------------------------
  // CONDITIONAL RENDERING OF SEPARATE SUB-PAGES
  // -------------------------------------------------------------

  // 1. Machine Master Separate Pages
  if (machineSubView.type === 'add') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <MachineEntryPage
          existingMachines={machines}
          onSave={handleSaveNewMachine}
          onBack={() => setMachineSubView({ type: 'none' })}
        />
      </div>
    );
  }

  if (machineSubView.type === 'details') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <MachineDetailsPage
          machine={machineSubView.machine}
          pmRecords={pmRecords}
          breakdownRecords={breakdownRecords}
          canEdit={canEdit}
          onBack={() => setMachineSubView({ type: 'none' })}
          onEdit={(m) => setMachineSubView({ type: 'edit', machine: m })}
          onSchedulePm={(mId) => {
            setActiveSubmodule('preventive-maintenance');
            setPmSubView({ type: 'add', preselectedMachineId: mId });
            setMachineSubView({ type: 'none' });
          }}
          onReportBreakdown={(mId) => {
            setActiveSubmodule('breakdown-repair');
            setBreakdownSubView({ type: 'add', preselectedMachineId: mId });
            setMachineSubView({ type: 'none' });
          }}
        />
      </div>
    );
  }

  if (machineSubView.type === 'edit') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <MachineEditPage
          machine={machineSubView.machine}
          existingMachines={machines}
          onSave={handleUpdateMachine}
          onBack={() => setMachineSubView({ type: 'none' })}
        />
      </div>
    );
  }

  // 2. Preventive Maintenance Separate Pages
  if (pmSubView.type === 'add') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <PreventiveMaintenanceEntryPage
          machines={machines}
          initialMachineId={pmSubView.preselectedMachineId}
          onSave={handleSaveNewPm}
          onBack={() => setPmSubView({ type: 'none' })}
        />
      </div>
    );
  }

  if (pmSubView.type === 'details') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <PreventiveMaintenanceDetailsPage
          record={pmSubView.record}
          canEdit={canEdit}
          onBack={() => setPmSubView({ type: 'none' })}
          onEdit={(rec) => setPmSubView({ type: 'add', preselectedMachineId: rec.machineId })}
        />
      </div>
    );
  }

  // 3. Breakdown & Repair Separate Pages
  if (breakdownSubView.type === 'add') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <BreakdownReportEntryPage
          machines={machines}
          initialMachineId={breakdownSubView.preselectedMachineId}
          onSave={handleSaveNewBreakdown}
          onBack={() => setBreakdownSubView({ type: 'none' })}
        />
      </div>
    );
  }

  if (breakdownSubView.type === 'details') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <BreakdownDetailsPage
          record={breakdownSubView.record}
          canEdit={canEdit}
          onBack={() => setBreakdownSubView({ type: 'none' })}
          onEdit={(rec) => setBreakdownSubView({ type: 'edit', record: rec })}
        />
      </div>
    );
  }

  if (breakdownSubView.type === 'edit') {
    return (
      <div className="max-w-[1600px] mx-auto">
        <BreakdownEditPage
          record={breakdownSubView.record}
          onSave={handleUpdateBreakdown}
          onBack={() => setBreakdownSubView({ type: 'none' })}
        />
      </div>
    );
  }

  // -------------------------------------------------------------
  // MAIN HUB & SUBMODULE TABS VIEW
  // -------------------------------------------------------------
  return (
    <div className="max-w-[1600px] mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Toast feedback */}
      {toastMsg && (
        <div className="fixed bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:right-6 z-50 p-3.5 sm:p-4 rounded-2xl bg-slate-900 text-white border border-slate-700 shadow-2xl text-xs font-bold flex items-center gap-2 animate-in slide-in-from-bottom duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 sm:pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
              <Wrench className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Machine Maintenance Management
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Centralized machinery master database, 11-point PM checklists, breakdown dispatch &amp; availability telemetry
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>4 Connected Submodules</span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>MySQL Dual-Engine Active</span>
          </span>
        </div>
      </div>

      {/* Submodule Navigation Header (Visible only when inside a submodule page - no other tabs shown) */}
      {activeSubmodule !== 'hub' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 animate-in fade-in duration-150">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveSubmodule('hub')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-xs border border-slate-200 dark:border-slate-700 group"
            >
              <ArrowLeft className="w-4 h-4 text-blue-600 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Submodule Directory</span>
            </button>

            <span className="text-slate-300 dark:text-slate-700">|</span>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Submodule:</span>
              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                {activeSubmodule === 'machine-master' && (
                  <>
                    <Cpu className="w-4 h-4 text-blue-600" />
                    <span>Machine Master Database ({machines.length} records, {machines.reduce((s, m) => s + (m.quantity || 1), 0)} units)</span>
                  </>
                )}
                {activeSubmodule === 'preventive-maintenance' && (
                  <>
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    <span>Preventive Maintenance PM Schedules ({pmRecords.length} plans)</span>
                  </>
                )}
                {activeSubmodule === 'breakdown-repair' && (
                  <>
                    <Wrench className="w-4 h-4 text-rose-600" />
                    <span>Breakdown &amp; Repair Dispatch Desk ({breakdownRecords.length} tickets)</span>
                  </>
                )}
                {activeSubmodule === 'kpi-dashboard' && (
                  <>
                    <BarChart3 className="w-4 h-4 text-indigo-600" />
                    <span>Maintenance KPI Analytics &amp; Availability Telemetry</span>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>Machine Maintenance Hub</span>
          </div>
        </div>
      )}

      {/* SUBMODULE DIRECTORY CARDS (Hub View) */}
      {activeSubmodule === 'hub' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Available Maintenance Submodules
            </h2>
            <span className="text-xs text-slate-400 font-semibold">4 Submodules Operational</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Card 1: Machine Master */}
            <div
              onClick={() => setActiveSubmodule('machine-master')}
              className="group relative p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-slate-200/80 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 shadow-sm hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/30 group-hover:scale-110 transition-all duration-200">
                    <Cpu className="w-7 h-7" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    {machines.length} Assets
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                    1. Machine Masterdatabase
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Data table manual entry, unique Machine IDs, specs, brand/model, floor lines, warranty expiration, and instant asset QR tag print.
                  </p>
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                <span className="group-hover:underline">Open Master Database</span>
                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Card 2: Preventive Maintenance */}
            <div
              onClick={() => setActiveSubmodule('preventive-maintenance')}
              className="group relative p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-slate-200/80 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 shadow-sm hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/30 group-hover:scale-110 transition-all duration-200">
                    <Calendar className="w-7 h-7" />
                  </div>
                  {overduePmCount > 0 ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800 animate-pulse">
                      {overduePmCount} Overdue
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      11-Point Active
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                    2. Preventive Maintenance (PM)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Daily, weekly, monthly and usage-based schedules with 11 critical checking points, due dates, completion logs, and printable ISO checklists.
                  </p>
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <span className="group-hover:underline">Open PM Schedules</span>
                <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Card 3: Breakdown & Repair */}
            <div
              onClick={() => setActiveSubmodule('breakdown-repair')}
              className="group relative p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-slate-200/80 dark:border-slate-800 hover:border-rose-500 dark:hover:border-rose-500 shadow-sm hover:shadow-xl hover:shadow-rose-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-600 text-white flex items-center justify-center shadow-md shadow-rose-500/30 group-hover:scale-110 transition-all duration-200">
                    <Wrench className="w-7 h-7" />
                  </div>
                  {activeLineStopsCount > 0 ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white animate-pulse">
                      LINE STOP ALERT
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                      Work Orders
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-rose-600 transition-colors">
                    3. Breakdown &amp; Repair
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Breakdown reporting, downtime start/end, mechanic assignment, RCA, repair action taken, spare parts used, costs, and floor verification.
                  </p>
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400">
                <span className="group-hover:underline">Open Breakdown Desk</span>
                <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Card 4: KPI Dashboard */}
            <div
              onClick={() => setActiveSubmodule('kpi-dashboard')}
              className="group relative p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-slate-200/80 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/30 group-hover:scale-110 transition-all duration-200">
                    <BarChart3 className="w-7 h-7" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    Live Sync
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                    4. Maintenance KPI Dashboard
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Machine Availability (%), Downtime Hours, MTBF, MTTR, PM compliance rate, and total repair expenses dynamically calculated from records.
                  </p>
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <span className="group-hover:underline">Open KPI Analytics</span>
                <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBMODULE 1: MACHINE MASTER TABLE */}
      {activeSubmodule === 'machine-master' && (
        <MachineMasterTable
          machines={machines}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          canExport={canExport}
          onOpenAdd={() => setMachineSubView({ type: 'add' })}
          onOpenDetails={(m) => setMachineSubView({ type: 'details', machine: m })}
          onOpenEdit={(m) => setMachineSubView({ type: 'edit', machine: m })}
          onDeleteRequest={(m) =>
            setDeleteModalState({
              isOpen: true,
              type: 'machine',
              targetId: m.id,
              targetName: `${m.machineId} (${m.brand} ${m.model})`,
            })
          }
          onOpenExportModal={(selected) => {
            setSelectedMachinesForExport(selected);
            setIsMachineExportOpen(true);
          }}
        />
      )}

      {/* SUBMODULE 2: PREVENTIVE MAINTENANCE TABLE */}
      {activeSubmodule === 'preventive-maintenance' && (
        <PreventiveMaintenanceTable
          records={pmRecords}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          canExport={canExport}
          onOpenAdd={() => setPmSubView({ type: 'add' })}
          onOpenDetails={(rec) => setPmSubView({ type: 'details', record: rec })}
          onOpenEdit={(rec) => setPmSubView({ type: 'add', preselectedMachineId: rec.machineId })}
          onDeleteRequest={(rec) =>
            setDeleteModalState({
              isOpen: true,
              type: 'pm',
              targetId: rec.id,
              targetName: `${rec.pmCode} (${rec.machineId})`,
            })
          }
          onOpenExportModal={() => setIsPmExportOpen(true)}
        />
      )}

      {/* SUBMODULE 3: BREAKDOWN & REPAIR TABLE */}
      {activeSubmodule === 'breakdown-repair' && (
        <BreakdownRepairTable
          records={breakdownRecords}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          canExport={canExport}
          onOpenReport={() => setBreakdownSubView({ type: 'add' })}
          onOpenDetails={(rec) => setBreakdownSubView({ type: 'details', record: rec })}
          onOpenEdit={(rec) => setBreakdownSubView({ type: 'edit', record: rec })}
          onDeleteRequest={(rec) =>
            setDeleteModalState({
              isOpen: true,
              type: 'breakdown',
              targetId: rec.id,
              targetName: `${rec.breakdownTicket} (${rec.machineId})`,
            })
          }
          onOpenExportModal={() => setIsBreakdownExportOpen(true)}
        />
      )}

      {/* SUBMODULE 4: KPI DASHBOARD */}
      {activeSubmodule === 'kpi-dashboard' && (
        <MaintenanceKpiDashboard
          machines={machines}
          pmRecords={pmRecords}
          breakdownRecords={breakdownRecords}
          onOpenMachineMaster={() => setActiveSubmodule('machine-master')}
          onOpenPm={() => setActiveSubmodule('preventive-maintenance')}
          onOpenBreakdowns={() => setActiveSubmodule('breakdown-repair')}
        />
      )}

      {/* MODALS */}
      <MachineMasterExportModal
        isOpen={isMachineExportOpen}
        machines={machines}
        selectedMachines={selectedMachinesForExport}
        onClose={() => setIsMachineExportOpen(false)}
      />

      <PreventiveMaintenanceExportModal
        isOpen={isPmExportOpen}
        records={pmRecords}
        onClose={() => setIsPmExportOpen(false)}
      />

      <BreakdownExportModal
        isOpen={isBreakdownExportOpen}
        records={breakdownRecords}
        onClose={() => setIsBreakdownExportOpen(false)}
      />

      {deleteModalState && (
        <DeleteMachineModal
          isOpen={deleteModalState.isOpen}
          title={`Delete ${
            deleteModalState.type === 'machine'
              ? 'Machine Asset'
              : deleteModalState.type === 'pm'
              ? 'PM Schedule'
              : 'Breakdown Ticket'
          }`}
          itemName={deleteModalState.targetName}
          onClose={() => setDeleteModalState(null)}
          onConfirm={() => {
            if (deleteModalState.type === 'machine') {
              handleDeleteMachine(deleteModalState.targetId);
            } else if (deleteModalState.type === 'pm') {
              handleDeletePm(deleteModalState.targetId);
            } else if (deleteModalState.type === 'breakdown') {
              handleDeleteBreakdown(deleteModalState.targetId);
            }
          }}
        />
      )}
    </div>
  );
}
