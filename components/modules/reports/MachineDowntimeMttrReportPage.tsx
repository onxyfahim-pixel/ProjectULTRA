'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  Wrench,
  Clock,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
  formatMoneyUsd,
} from './extended-reports-sync';

interface MachineDowntimeMttrReportPageProps {
  onBack: () => void;
}

interface MachineReliabilityRow {
  machineId: string;
  machineName: string;
  machineType: string;
  location: string;
  condition: string;
  breakdownCount: number;
  totalDowntimeMins: number;
  mttrMins: number;
  totalCostUsd: number;
  lastFault: string;
}

export function MachineDowntimeMttrReportPage({ onBack }: MachineDowntimeMttrReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['machines', 'breakdowns', 'preventiveMaint'],
    onBack
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithBreakdowns, setOnlyWithBreakdowns] = useState(false);

  const { rows, kpis } = useMemo(() => {
    const map = new Map<string, MachineReliabilityRow>();

    for (const m of data.machines) {
      const id = String(m.machineId || m.id);
      map.set(id, {
        machineId: id,
        machineName: m.machineName || m.brand || 'Sewing Machine',
        machineType: m.machineType || 'General',
        location: [m.unit, m.floor, m.line].filter(Boolean).join(' • ') || 'Floor',
        condition: String(m.currentCondition || m.status || 'OPERATIONAL').toUpperCase(),
        breakdownCount: 0,
        totalDowntimeMins: 0,
        mttrMins: 0,
        totalCostUsd: 0,
        lastFault: '—',
      });
    }

    for (const bd of data.breakdowns) {
      const id = String(bd.machineId || bd.breakdownTicket || bd.id);
      const loc =
        typeof bd.location === 'object' && bd.location
          ? [bd.location.unit, bd.location.floor, bd.location.line].filter(Boolean).join(' • ')
          : String(bd.location || 'Floor');
      const existing = map.get(id) || {
        machineId: id,
        machineName: bd.machineName || 'Machine',
        machineType: bd.machineType || 'Sewing',
        location: loc || 'Floor',
        condition: 'BREAKDOWN',
        breakdownCount: 0,
        totalDowntimeMins: 0,
        mttrMins: 0,
        totalCostUsd: 0,
        lastFault: '—',
      };

      const mins = Number(bd.downtimeMinutes || 0);
      const partsCost =
        Number(bd.sparePartsCostUSD ?? 0) ||
        (Array.isArray(bd.sparePartsUsed)
          ? bd.sparePartsUsed.reduce(
              (s: number, p: any) =>
                s + Number(p.totalCostUSD ?? p.cost ?? p.unitCost ?? 0) * (p.totalCostUSD !== undefined ? 1 : Number(p.quantity) || 1),
              0
            )
          : 0);
      const laborCost = Number(bd.laborCostUSD ?? bd.laborCost ?? bd.repairCost ?? 0);
      const ticketCost = Number(bd.totalCostUSD ?? laborCost + partsCost) || 0;

      existing.breakdownCount += 1;
      existing.totalDowntimeMins += mins;
      existing.totalCostUsd = Number((existing.totalCostUsd + ticketCost).toFixed(2));
      existing.mttrMins = Math.round(existing.totalDowntimeMins / existing.breakdownCount);
      existing.lastFault = bd.faultCategory || bd.faultDescription || existing.lastFault;
      map.set(id, existing);
    }

    const list = Array.from(map.values()).sort(
      (a, b) => b.totalDowntimeMins - a.totalDowntimeMins || b.breakdownCount - a.breakdownCount
    );

    const totalBreakdowns = data.breakdowns.length;
    const totalDowntimeMins = list.reduce((s, r) => s + r.totalDowntimeMins, 0);
    const avgMttr = totalBreakdowns > 0 ? Math.round(totalDowntimeMins / totalBreakdowns) : 0;
    const totalCostUsd = list.reduce((s, r) => s + r.totalCostUsd, 0);

    const totalPm = data.preventiveMaint.length;
    const completedPm = data.preventiveMaint.filter((p) =>
      ['COMPLETED', 'DONE', 'VERIFIED'].includes(String(p.status || '').toUpperCase())
    ).length;
    const pmCompliance = totalPm > 0 ? Number(((completedPm / totalPm) * 100).toFixed(1)) : 100;

    return {
      rows: list,
      kpis: {
        totalMachines: data.machines.length,
        totalBreakdowns,
        totalDowntimeHrs: Number((totalDowntimeMins / 60).toFixed(1)),
        avgMttr,
        totalCostUsd,
        pmCompliance,
        completedPm,
        totalPm,
      },
    };
  }, [data]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyWithBreakdowns && r.breakdownCount === 0) return false;
      if (q && !`${r.machineId} ${r.machineName} ${r.machineType} ${r.location} ${r.lastFault}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, onlyWithBreakdowns, searchQuery]);

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'MACHINE DOWNTIME, MTTR & MAINTENANCE COST REPORT',
      docCode: 'RPT-MNT-13',
      department: 'Mechanical Maintenance & Industrial Engineering',
      scopeLabel: onlyWithBreakdowns ? 'Machines With Breakdowns Only' : 'All Plant Assets',
      kpis: [
        { label: 'Total Downtime', value: `${kpis.totalDowntimeHrs} hrs`, color: '#dc2626' },
        { label: 'Avg MTTR', value: `${kpis.avgMttr} mins`, color: '#d97706' },
        { label: 'Breakdown Tickets', value: String(kpis.totalBreakdowns), color: '#ea580c' },
        { label: 'PM Compliance %', value: `${kpis.pmCompliance}%`, color: '#059669' },
        { label: 'Repair & Parts Cost', value: formatMoneyUsd(kpis.totalCostUsd), color: '#2563eb' },
      ],
      columns: [
        { label: 'Machine ID' },
        { label: 'Model / Type' },
        { label: 'Location' },
        { label: 'Status', align: 'center' },
        { label: 'Tickets', align: 'right' },
        { label: 'Downtime (m)', align: 'right' },
        { label: 'MTTR (m)', align: 'right' },
        { label: 'Cost ($)', align: 'right' },
        { label: 'Latest Fault' },
      ],
      rows: filtered.map((r) => [
        r.machineId,
        `${r.machineName} (${r.machineType})`,
        r.location,
        r.condition,
        String(r.breakdownCount),
        String(r.totalDowntimeMins),
        String(r.mttrMins),
        `$${r.totalCostUsd.toFixed(2)}`,
        r.lastFault,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Machine_Downtime_MTTR_Report',
      sheetTitle: 'Machine Downtime, MTTR & Maintenance Cost',
      scopeLabel: onlyWithBreakdowns ? 'Machines With Breakdowns' : 'All Plant Machines',
      columns: ['Machine ID', 'Machine Name', 'Type', 'Location', 'Condition', 'Breakdowns', 'Total Downtime (min)', 'MTTR (min)', 'Repair Cost ($)', 'Latest Fault'],
      rows: filtered.map((r) => [
        r.machineId,
        r.machineName,
        r.machineType,
        r.location,
        r.condition,
        r.breakdownCount,
        r.totalDowntimeMins,
        r.mttrMins,
        r.totalCostUsd,
        r.lastFault,
      ]),
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200 pb-10">
      <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              Machine Downtime, MTTR &amp; Maintenance Cost
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Asset reliability, recurring bad-actor machines, PM compliance &amp; repair spend {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={refreshFromServer}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
            <span>Total Downtime</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.totalDowntimeHrs} hrs</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.totalBreakdowns} breakdown tickets</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600">
            <span>Mean Time To Repair</span>
            <Wrench className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.avgMttr} min</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Average MTTR per ticket</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>PM Compliance</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.pmCompliance}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.completedPm}/{kpis.totalPm} PM schedules done</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-blue-600">
            <span>Repair &amp; Parts Spend</span>
            <DollarSign className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.totalCostUsd)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Labor + spare parts</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>Registered Fleet</span>
            <AlertTriangle className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.totalMachines}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Tracked floor assets</div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search machine ID, model, floor, line, or fault..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyWithBreakdowns}
            onChange={(e) => setOnlyWithBreakdowns(e.target.checked)}
            className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
          />
          <span>Show bad-actor machines with breakdowns only</span>
        </label>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Machine ID &amp; Model</th>
                <th className="px-3 py-3 font-bold">Location</th>
                <th className="px-3 py-3 font-bold text-center">Condition</th>
                <th className="px-3 py-3 font-bold text-right">Breakdowns</th>
                <th className="px-3 py-3 font-bold text-right">Downtime</th>
                <th className="px-3 py-3 font-bold text-right">MTTR</th>
                <th className="px-3 py-3 font-bold text-right">Repair Cost</th>
                <th className="px-4 py-3 font-bold">Latest Fault</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No machine maintenance records match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.machineId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">{r.machineId}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.machineName} &bull; {r.machineType}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{r.location}</td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          r.condition.includes('BREAKDOWN')
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {r.condition}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-rose-600">{r.breakdownCount}</td>
                    <td className="px-3 py-3 text-right font-mono font-semibold">{r.totalDowntimeMins} min</td>
                    <td className="px-3 py-3 text-right font-mono text-amber-700 dark:text-amber-400">{r.mttrMins} min</td>
                    <td className="px-3 py-3 text-right font-mono font-semibold">${r.totalCostUsd.toFixed(2)}</td>
                    <td className="px-4 py-3 text-slate-500 max-w-[200px] truncate">{r.lastFault}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
