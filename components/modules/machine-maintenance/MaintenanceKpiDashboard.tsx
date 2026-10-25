'use client';

import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  Clock,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  Percent,
  DollarSign,
  Printer,
  FileDown,
  ShieldCheck,
  Zap,
  Activity,
  Cpu,
  Flame,
} from 'lucide-react';
import {
  MachineMasterRecord,
  PreventiveMaintenanceRecord,
  BreakdownRepairRecord,
  FaultCategory,
} from '@/lib/types/machine-maintenance';

interface MaintenanceKpiDashboardProps {
  machines: MachineMasterRecord[];
  pmRecords: PreventiveMaintenanceRecord[];
  breakdownRecords: BreakdownRepairRecord[];
  onOpenMachineMaster: () => void;
  onOpenPm: () => void;
  onOpenBreakdowns: () => void;
}

export function MaintenanceKpiDashboard({
  machines,
  pmRecords,
  breakdownRecords,
  onOpenMachineMaster,
  onOpenPm,
  onOpenBreakdowns,
}: MaintenanceKpiDashboardProps) {
  const [dateFilter, setDateFilter] = useState<'30' | '90' | 'ALL'>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');

  // Distinct sections
  const distinctSections = useMemo(() => {
    const s = new Set<string>();
    machines.forEach((m) => {
      if (m.section) s.add(m.section);
    });
    return Array.from(s).sort();
  }, [machines]);

  // Filtered records
  const filteredMachines = useMemo(() => {
    if (sectionFilter === 'ALL') return machines;
    return machines.filter((m) => m.section === sectionFilter);
  }, [machines, sectionFilter]);

  const filteredBreakdowns = useMemo(() => {
    let list = breakdownRecords;
    if (sectionFilter !== 'ALL') {
      list = list.filter((b) => b.location.section === sectionFilter);
    }
    if (dateFilter !== 'ALL') {
      const days = Number(dateFilter);
      const cutoff = Date.now() - days * 24 * 3600 * 1000;
      list = list.filter((b) => new Date(b.reportedTime).getTime() >= cutoff);
    }
    return list;
  }, [breakdownRecords, sectionFilter, dateFilter]);

  const filteredPms = useMemo(() => {
    let list = pmRecords;
    if (sectionFilter !== 'ALL') {
      list = list.filter((p) => p.location.section === sectionFilter);
    }
    if (dateFilter !== 'ALL') {
      const days = Number(dateFilter);
      const cutoff = Date.now() - days * 24 * 3600 * 1000;
      list = list.filter((p) => new Date(p.dueDate).getTime() >= cutoff);
    }
    return list;
  }, [pmRecords, sectionFilter, dateFilter]);

  // Core KPI Calculations synced from records:
  const totalMachinesCount = filteredMachines.length || 1;
  const operationalCount = filteredMachines.filter((m) => m.currentCondition === 'OPERATIONAL').length;
  const breakdownConditionCount = filteredMachines.filter((m) => m.currentCondition === 'BREAKDOWN').length;
  const underMaintenanceCount = filteredMachines.filter((m) => m.currentCondition === 'UNDER_MAINTENANCE').length;
  const standbyCount = filteredMachines.filter((m) => m.currentCondition === 'STANDBY').length;

  // Total Downtime
  const totalDowntimeMinutes = filteredBreakdowns.reduce((sum, b) => sum + (b.downtimeMinutes || 0), 0);
  const totalDowntimeHours = totalDowntimeMinutes / 60;

  // Assumed factory operating base: 26 working days * 10 hours * number of machines
  const totalAvailableFactoryHours = totalMachinesCount * 260;
  const machineAvailabilityPercent = Math.max(
    0,
    Math.min(100, ((totalAvailableFactoryHours - totalDowntimeHours) / totalAvailableFactoryHours) * 100)
  );

  // MTBF (Mean Time Between Failures): Total Operating Hours / Total Breakdowns
  const totalBreakdownCount = filteredBreakdowns.length;
  const mtbfHours =
    totalBreakdownCount > 0
      ? Math.round(totalAvailableFactoryHours / totalBreakdownCount)
      : Math.round(totalAvailableFactoryHours);

  // MTTR (Mean Time To Repair): Total Downtime Minutes / Completed Repairs
  const completedRepairs = filteredBreakdowns.filter(
    (b) => b.repairStatus === 'VERIFIED_CLOSED' || b.repairStatus === 'REPAIRED'
  );
  const mttrMinutes =
    completedRepairs.length > 0 ? Math.round(totalDowntimeMinutes / completedRepairs.length) : 0;

  // PM Compliance: (Completed PMs on time / Total Due PMs) * 100
  const completedPmCount = filteredPms.filter((p) => p.status === 'COMPLETED').length;
  const overduePmCount = filteredPms.filter((p) => p.status === 'OVERDUE').length;
  const totalDuePms = completedPmCount + overduePmCount;
  const pmCompliancePercent =
    totalDuePms > 0 ? Math.round((completedPmCount / totalDuePms) * 100) : 100;

  // Total Repair Costs
  const totalSparePartsCost = filteredBreakdowns.reduce((sum, b) => sum + (b.sparePartsCostUSD || 0), 0);
  const totalLaborCost = filteredBreakdowns.reduce((sum, b) => sum + (b.laborCostUSD || 0), 0);
  const grandTotalCost = totalSparePartsCost + totalLaborCost;

  // Breakdown category distribution
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      MECHANICAL: 0,
      ELECTRICAL: 0,
      PNEUMATIC: 0,
      ELECTRONIC_SENSOR: 0,
      OPERATOR_ERROR: 0,
      FABRIC_JAM: 0,
      OTHER: 0,
    };
    filteredBreakdowns.forEach((b) => {
      counts[b.faultCategory] = (counts[b.faultCategory] || 0) + 1;
    });
    return counts;
  }, [filteredBreakdowns]);

  // Section downtime ranking
  const sectionDowntimeMap = useMemo(() => {
    const map: Record<string, number> = {};
    filteredBreakdowns.forEach((b) => {
      const sec = b.location.section || 'General';
      map[sec] = (map[sec] || 0) + (b.downtimeMinutes || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredBreakdowns]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* KPI Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              Live Factory Telemetry Sync
            </span>
            <span className="text-xs text-slate-400">ISO 9001:2015 KPI Standard</span>
          </div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
            Maintenance KPI &amp; Machine Performance Dashboard
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Section Filter */}
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Factory Sections</option>
            {distinctSections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Timeframe */}
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as '30' | '90' | 'ALL')}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Time</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
        </div>
      </div>

      {/* 4 Primary Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Machine Availability */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden group hover:border-blue-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Machine Availability
            </span>
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center font-bold">
              <Percent className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {machineAvailabilityPercent.toFixed(1)}%
            </span>
            <span className="text-[11px] font-bold text-emerald-600">
              Target: &gt;95.0%
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {operationalCount} of {filteredMachines.length} machines operational
          </p>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-blue-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${machineAvailabilityPercent}%` }}
            />
          </div>
        </div>

        {/* Downtime Hours */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden group hover:border-rose-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Downtime Hours
            </span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center font-bold">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {totalDowntimeHours.toFixed(1)} <span className="text-lg">hrs</span>
            </span>
            <span className="text-[11px] font-bold text-slate-400">
              ({totalDowntimeMinutes} min)
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across {totalBreakdownCount} recorded breakdown incidents
          </p>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-rose-500 h-full rounded-full"
              style={{ width: `${Math.min(100, (totalDowntimeHours / 50) * 100)}%` }}
            />
          </div>
        </div>

        {/* PM Compliance Rate */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden group hover:border-emerald-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              PM Schedule Compliance
            </span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center font-bold">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {pmCompliancePercent}%
            </span>
            <span className="text-[11px] font-bold text-emerald-600">
              Target: &gt;90%
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {completedPmCount} completed &bull; {overduePmCount} overdue
          </p>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full"
              style={{ width: `${pmCompliancePercent}%` }}
            />
          </div>
        </div>

        {/* Total Repair & Parts Cost */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden group hover:border-amber-500 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Repair Cost
            </span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center font-bold">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              ${grandTotalCost.toFixed(2)}
            </span>
            <span className="text-[11px] font-bold text-slate-400">USD</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Parts: ${totalSparePartsCost.toFixed(2)} &bull; Labor: ${totalLaborCost.toFixed(2)}
          </p>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-amber-500 h-full rounded-full"
              style={{ width: '65%' }}
            />
          </div>
        </div>
      </div>

      {/* Secondary Metrics: MTBF & MTTR */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* MTBF Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              MTBF (Mean Time Between Failures)
            </span>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {mtbfHours} Operating Hours
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Average operating duration between machine breakdown events. Higher is better.
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center font-bold shrink-0">
            <Activity className="w-7 h-7" />
          </div>
        </div>

        {/* MTTR Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              MTTR (Mean Time To Repair)
            </span>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {mttrMinutes} Minutes ({ (mttrMinutes / 60).toFixed(1) } hrs)
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Average mechanic response &amp; repair duration per incident. Lower is better.
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 flex items-center justify-center font-bold shrink-0">
            <Wrench className="w-7 h-7" />
          </div>
        </div>
      </div>

      {/* Deep Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fault Category Distribution */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Breakdown Cause Frequency Distribution
            </h3>
            <span className="text-xs text-slate-400 font-bold">{totalBreakdownCount} Total Events</span>
          </div>

          <div className="space-y-3">
            {Object.entries(categoryCounts).map(([cat, count]) => {
              const pct = totalBreakdownCount > 0 ? ((count / totalBreakdownCount) * 100).toFixed(1) : '0';
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {cat.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-slate-500">
                      {count} incidents ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        cat === 'MECHANICAL'
                          ? 'bg-rose-500'
                          : cat === 'ELECTRICAL'
                          ? 'bg-amber-500'
                          : cat === 'PNEUMATIC'
                          ? 'bg-blue-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section Downtime Ranking */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Section Downtime Loss Ranking
            </h3>
            <span className="text-xs text-slate-400 font-bold">Lost Production Time</span>
          </div>

          <div className="space-y-3">
            {sectionDowntimeMap.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                No recorded downtime in selected section/timeframe.
              </p>
            ) : (
              sectionDowntimeMap.map(([sectionName, minutes]) => (
                <div key={sectionName} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <strong className="text-slate-900 dark:text-white">{sectionName}</strong>
                    <div className="text-[10px] text-slate-400">Manufacturing Division</div>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      {minutes} min ({ (minutes / 60).toFixed(1) } hrs)
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
