'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Calendar,
  Search,
  RefreshCw,
  FileDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Wrench,
  Activity,
  Layers,
  RotateCcw,
  ClipboardCheck,
} from 'lucide-react';
import {
  RejectStatusReportRecord,
  RejectSortField,
  RejectSortDirection,
  RejectStatusFilterState,
} from './reject-status-report-types';
import {
  syncRejectStatusReports,
  fetchAndSyncRejectStatusReports,
} from './reject-status-sync-service';
import { RejectStatusExportModal } from './RejectStatusExportModal';
import { useModulePermission } from '@/hooks/use-module-permission';

interface RejectStatusReportPageProps {
  onBack: () => void;
}

const HOUR_COLUMNS: { key: RejectSortField; label: string }[] = [
  { key: 'hour1', label: '1st Hr' },
  { key: 'hour2', label: '2nd Hr' },
  { key: 'hour3', label: '3rd Hr' },
  { key: 'hour4', label: '4th Hr' },
  { key: 'hour5', label: '5th Hr' },
  { key: 'hour6', label: '6th Hr' },
  { key: 'hour7', label: '7th Hr' },
  { key: 'hour8', label: '8th Hr' },
  { key: 'hour9', label: '9th Hr' },
  { key: 'hour10', label: '10th Hr' },
  { key: 'hour11', label: '11th Hr' },
  { key: 'hour12', label: '12th Hr' },
  { key: 'hour13', label: '13th Hr' },
  { key: 'hour14', label: '14th Hr' },
  { key: 'hour15', label: '15th Hr' },
];

export function RejectStatusReportPage({ onBack }: RejectStatusReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const [records, setRecords] = useState<RejectStatusReportRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Sorting state
  const [sortField, setSortField] = useState<RejectSortField>('rejectQty');
  const [sortDirection, setSortDirection] = useState<RejectSortDirection>('desc');

  // Filter state
  const [filters, setFilters] = useState<RejectStatusFilterState>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    unit: 'ALL',
    section: 'ALL',
    line: 'ALL',
    buyer: 'ALL',
    statusFilter: 'all',
  });

  const [activeDatePreset, setActiveDatePreset] = useState<string>('all');

  const syncFromStoreImmediate = useCallback(() => {
    const data = syncRejectStatusReports();
    setRecords(data);
    setLastSyncTime(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
  }, []);

  const handleRefreshSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const data = await fetchAndSyncRejectStatusReports();
      setRecords(data);
      setLastSyncTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    handleRefreshSync();

    const handleLiveUpdate = () => {
      syncFromStoreImmediate();
    };

    window.addEventListener('erp_production_records_updated', handleLiveUpdate);
    window.addEventListener('erp_production_orders_updated', handleLiveUpdate);
    window.addEventListener('erp_production_management_updated', handleLiveUpdate);
    window.addEventListener('erp_sewing_track_updated', handleLiveUpdate);
    window.addEventListener('erp_inspection_records_updated', handleLiveUpdate);
    window.addEventListener('erp_system_reset_blank', handleLiveUpdate);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('erp_production_records_updated', handleLiveUpdate);
      window.removeEventListener('erp_production_orders_updated', handleLiveUpdate);
      window.removeEventListener('erp_production_management_updated', handleLiveUpdate);
      window.removeEventListener('erp_sewing_track_updated', handleLiveUpdate);
      window.removeEventListener('erp_inspection_records_updated', handleLiveUpdate);
      window.removeEventListener('erp_system_reset_blank', handleLiveUpdate);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onBack, handleRefreshSync, syncFromStoreImmediate]);

  const applyDatePreset = (preset: 'today' | 'yesterday' | '7days' | 'month' | 'all') => {
    setActiveDatePreset(preset);
    const today = new Date();
    const formatDate = (d: Date) => d.toISOString().split('T')[0];

    if (preset === 'today') {
      const dStr = formatDate(today);
      setFilters((prev) => ({ ...prev, dateFrom: dStr, dateTo: dStr }));
    } else if (preset === 'yesterday') {
      const y = new Date();
      y.setDate(today.getDate() - 1);
      const yStr = formatDate(y);
      setFilters((prev) => ({ ...prev, dateFrom: yStr, dateTo: yStr }));
    } else if (preset === '7days') {
      const past7 = new Date();
      past7.setDate(today.getDate() - 7);
      setFilters((prev) => ({ ...prev, dateFrom: formatDate(past7), dateTo: formatDate(today) }));
    } else if (preset === 'month') {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      setFilters((prev) => ({ ...prev, dateFrom: formatDate(monthStart), dateTo: formatDate(today) }));
    } else {
      setFilters((prev) => ({ ...prev, dateFrom: '', dateTo: '' }));
    }
  };

  const resetFilters = () => {
    setFilters({
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      unit: 'ALL',
      section: 'ALL',
      line: 'ALL',
      buyer: 'ALL',
      statusFilter: 'all',
    });
    setActiveDatePreset('all');
  };

  const uniqueUnits = useMemo(
    () => Array.from(new Set(records.map((r) => r.unit).filter(Boolean))),
    [records]
  );
  const uniqueSections = useMemo(
    () => Array.from(new Set(records.map((r) => r.section).filter(Boolean))),
    [records]
  );
  const uniqueBuyers = useMemo(
    () => Array.from(new Set(records.map((r) => r.buyer).filter(Boolean))),
    [records]
  );

  const processedRecords = useMemo(() => {
    let result = [...records];

    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.poNumber.toLowerCase().includes(q) ||
          r.unit.toLowerCase().includes(q) ||
          r.section.toLowerCase().includes(q) ||
          r.line.toLowerCase().includes(q) ||
          r.buyer.toLowerCase().includes(q) ||
          r.style.toLowerCase().includes(q) ||
          (r.styleNumber && r.styleNumber.toLowerCase().includes(q)) ||
          r.topDefectReason.toLowerCase().includes(q) ||
          r.qualityInspector.toLowerCase().includes(q)
      );
    }

    if (filters.dateFrom) {
      result = result.filter((r) => r.date >= filters.dateFrom);
    }
    if (filters.dateTo) {
      result = result.filter((r) => r.date <= filters.dateTo);
    }
    if (filters.unit !== 'ALL') {
      result = result.filter((r) => r.unit === filters.unit);
    }
    if (filters.section !== 'ALL') {
      result = result.filter((r) => r.section === filters.section);
    }
    if (filters.buyer !== 'ALL') {
      result = result.filter((r) => r.buyer === filters.buyer);
    }

    if (filters.statusFilter === 'has_rejects') {
      result = result.filter((r) => r.rejectQty > 0);
    } else if (filters.statusFilter === 'critical') {
      result = result.filter((r) => r.rejectStatus === 'CRITICAL');
    } else if (filters.statusFilter === 'warning') {
      result = result.filter((r) => r.rejectStatus === 'WARNING');
    } else if (filters.statusFilter === 'normal') {
      result = result.filter((r) => r.rejectStatus === 'NORMAL');
    } else if (filters.statusFilter === 'zero_reject') {
      result = result.filter((r) => r.rejectStatus === 'ZERO_REJECT');
    }

    result.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      const numA = Number(aVal) || 0;
      const numB = Number(bVal) || 0;
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    });

    return result;
  }, [records, filters, sortField, sortDirection]);

  const handleSort = (field: RejectSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const renderSortHeader = (
    label: string,
    field: RejectSortField,
    align: 'left' | 'right' | 'center' = 'left'
  ) => {
    const isActive = sortField === field;
    return (
      <th
        key={field}
        onClick={() => handleSort(field)}
        className={`px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 cursor-pointer select-none hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors border-r border-slate-200 dark:border-slate-700 whitespace-nowrap ${
          align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'
        }`}
      >
        <div
          className={`inline-flex items-center gap-1.5 ${
            align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'
          }`}
        >
          <span>{label}</span>
          {isActive ? (
            sortDirection === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-40 hover:opacity-100 shrink-0" />
          )}
        </div>
      </th>
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === processedRecords.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(processedRecords.map((r) => r.id)));
    }
  };

  const handleToggleSelectRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const selectedRecordsList = useMemo(
    () => records.filter((r) => selectedIds.has(r.id)),
    [records, selectedIds]
  );

  // Aggregate KPI totals + Defect Pareto
  const totals = useMemo(() => {
    const checkedQty = processedRecords.reduce((s, r) => s + (r.checkedQty || 0), 0);
    const passedQty = processedRecords.reduce((s, r) => s + (r.passedQty || 0), 0);
    const rejectQty = processedRecords.reduce((s, r) => s + (r.rejectQty || 0), 0);
    const totalDefects = processedRecords.reduce((s, r) => s + (r.totalDefects || 0), 0);
    const repairedQty = processedRecords.reduce((s, r) => s + (r.repairedQty || 0), 0);
    const criticalLines = processedRecords.filter((r) => r.rejectStatus === 'CRITICAL').length;
    const rejectPercent =
      checkedQty > 0 ? Number(((rejectQty / checkedQty) * 100).toFixed(2)) : 0;
    const avgDhu =
      checkedQty > 0 && totalDefects > 0
        ? Number(((totalDefects / checkedQty) * 100).toFixed(2))
        : processedRecords.length > 0
          ? Number(
              (
                processedRecords.reduce((s, r) => s + (r.dhuRate || 0), 0) /
                processedRecords.length
              ).toFixed(2)
            )
          : 0;

    const hours = HOUR_COLUMNS.map((col) =>
      processedRecords.reduce((s, r) => s + (Number(r[col.key]) || 0), 0)
    );

    // Top defects summary across filtered rows
    const defectTotals: Record<string, number> = {};
    for (const r of processedRecords) {
      if (r.defectBreakdownMap) {
        for (const [name, cnt] of Object.entries(r.defectBreakdownMap)) {
          defectTotals[name] = (defectTotals[name] || 0) + cnt;
        }
      }
    }
    const topDefectsPareto = Object.entries(defectTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      checkedQty,
      passedQty,
      rejectQty,
      totalDefects,
      repairedQty,
      criticalLines,
      rejectPercent,
      avgDhu,
      hours,
      topDefectsPareto,
    };
  }, [processedRecords]);

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-6 pb-20">
        {/* Top Navigation Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Reports &amp; Analysis</span>
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Reject Status Report
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                  Live Synced
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Scrap rejects, DHU defects, rework recovery &amp; hourly breakdown &bull; Synced from Production &amp; Quality records
                {lastSyncTime && ` (Last updated at ${lastSyncTime})`}
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleRefreshSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
              title="Re-synchronize latest Production & Quality records from MySQL"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-rose-600' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Live Records'}</span>
            </button>

            {canExport && (
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-600 to-orange-600 text-white shadow-md hover:shadow-rose-500/20 hover:from-rose-700 hover:to-orange-700 transition-all cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Detailed Export</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Stat Cards Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Total Checked</span>
              <ClipboardCheck className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.checkedQty.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Inspected floor pieces</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-rose-200/80 dark:border-rose-900/50 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Total Reject Qty</span>
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <div className="text-xl font-black text-rose-600 dark:text-rose-400">
              {totals.rejectQty.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Unrecoverable scrap output</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Overall Reject %</span>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div
              className={`text-xl font-black ${
                totals.rejectPercent >= 2
                  ? 'text-rose-600 dark:text-rose-400'
                  : totals.rejectPercent >= 1
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {totals.rejectPercent}%
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  totals.rejectPercent >= 2
                    ? 'bg-rose-500'
                    : totals.rejectPercent >= 1
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, totals.rejectPercent * 20)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Defects &amp; Avg DHU</span>
              <Activity className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.totalDefects.toLocaleString()}{' '}
              <span className="text-xs font-bold text-orange-600 dark:text-orange-400">
                ({totals.avgDhu}%)
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Defects / hundred units</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Repaired / Recovered</span>
              <Wrench className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
              {totals.repairedQty.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Defect rework recovered</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Synced Records</span>
              <Layers className="w-3.5 h-3.5 text-purple-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {processedRecords.length}{' '}
              <span className="text-xs font-semibold text-slate-400">/ {records.length}</span>
            </div>
            <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
              {totals.criticalLines > 0
                ? `${totals.criticalLines} critical (>=2% reject)`
                : 'No critical spikes (>=2%)'}
            </p>
          </div>
        </div>

        {/* Top Defect Reasons Strip (only when defect types logged) */}
        {totals.topDefectsPareto.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Top Defect Reasons:
            </span>
            {totals.topDefectsPareto.map(([name, count]) => (
              <span
                key={name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/60 text-xs font-semibold"
              >
                <span>{name}</span>
                <span className="px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-900/70 text-[10px] font-black">
                  {count}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Filter and Date Range Controls */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Date:</span>
              </span>
              {(
                [
                  { id: 'all', label: 'All Dates' },
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: '7days', label: 'Last 7 Days' },
                  { id: 'month', label: 'This Month' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyDatePreset(p.id)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeDatePreset === p.id
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400">From</span>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => {
                    setActiveDatePreset('custom');
                    setFilters((prev) => ({ ...prev, dateFrom: e.target.value }));
                  }}
                  className="bg-transparent font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden"
                />
              </div>
              <span className="text-slate-400 font-bold">&ndash;</span>
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400">To</span>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => {
                    setActiveDatePreset('custom');
                    setFilters((prev) => ({ ...prev, dateTo: e.target.value }));
                  }}
                  className="bg-transparent font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search PO #, Unit, Section, Line, Buyer, Style, Defect..."
                value={filters.searchQuery}
                onChange={(e) => setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
              />
            </div>

            <div>
              <select
                value={filters.unit}
                onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 font-medium"
              >
                <option value="ALL">All Units ({uniqueUnits.length})</option>
                {uniqueUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={filters.section}
                onChange={(e) => setFilters((prev) => ({ ...prev, section: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 font-medium"
              >
                <option value="ALL">All Sections ({uniqueSections.length})</option>
                {uniqueSections.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={filters.buyer}
                onChange={(e) => setFilters((prev) => ({ ...prev, buyer: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 font-medium"
              >
                <option value="ALL">All Buyers ({uniqueBuyers.length})</option>
                {uniqueBuyers.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={filters.statusFilter}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    statusFilter: e.target.value as RejectStatusFilterState['statusFilter'],
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 font-medium"
              >
                <option value="all">All Reject Levels</option>
                <option value="has_rejects">Has Rejects (&gt;0 pcs)</option>
                <option value="critical">Critical (&ge;2.0% Reject)</option>
                <option value="warning">Warning (1.0% &ndash; 1.99%)</option>
                <option value="normal">Normal (&lt;1.0% Reject)</option>
                <option value="zero_reject">Zero Rejects (0 pcs)</option>
              </select>

              <button
                type="button"
                onClick={resetFilters}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                title="Reset all filters"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Data Table Card */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-800 dark:text-white">
                Showing {processedRecords.length} of {records.length} production &amp; quality records
              </span>
              {selectedIds.size > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300 font-bold text-[10px]">
                  {selectedIds.size} Selected
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              Click any column header to sort <strong>ascending</strong> or <strong>descending</strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[2350px]">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b-2 border-slate-300 dark:border-slate-700 sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="w-10 px-3 py-3.5 text-center border-r border-slate-200 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        processedRecords.length > 0 && selectedIds.size === processedRecords.length
                      }
                      onChange={handleToggleSelectAll}
                      className="rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                  </th>
                  <th className="w-10 px-2.5 py-3.5 text-center text-[10px] font-bold uppercase text-slate-400 border-r border-slate-200 dark:border-slate-700">
                    #
                  </th>
                  {renderSortHeader('Date', 'date')}
                  {renderSortHeader('PO #', 'poNumber')}
                  {renderSortHeader('Unit', 'unit')}
                  {renderSortHeader('Section', 'section')}
                  {renderSortHeader('Line', 'line')}
                  {renderSortHeader('Buyer', 'buyer')}
                  {renderSortHeader('Style', 'style')}
                  {renderSortHeader('Checked', 'checkedQty', 'right')}
                  {renderSortHeader('Passed', 'passedQty', 'right')}
                  {renderSortHeader('Reject Qty', 'rejectQty', 'right')}
                  {renderSortHeader('Reject %', 'rejectPercent', 'right')}
                  {renderSortHeader('Defects', 'totalDefects', 'right')}
                  {renderSortHeader('DHU %', 'dhuRate', 'right')}
                  {renderSortHeader('Repaired', 'repairedQty', 'right')}
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                    Top Defect Reasons
                  </th>
                  {HOUR_COLUMNS.map((col) => renderSortHeader(col.label, col.key, 'right'))}
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                    QC Review
                  </th>
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    QC Inspector
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {processedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={35} className="py-16 text-center text-slate-500">
                      <CheckCircle2 className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                        No Reject Status Records Found
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Records save automatically when added or updated in Production &amp; Quality. Try clearing filters or clicking &ldquo;Sync Live Records&rdquo;.
                      </p>
                    </td>
                  </tr>
                ) : (
                  processedRecords.map((r, idx) => {
                    const isSelected = selectedIds.has(r.id);
                    const statusBadge =
                      r.rejectStatus === 'CRITICAL'
                        ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        : r.rejectStatus === 'WARNING'
                          ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                          : r.rejectStatus === 'ZERO_REJECT'
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
                    const statusLabel =
                      r.rejectStatus === 'CRITICAL'
                        ? 'Critical'
                        : r.rejectStatus === 'WARNING'
                          ? 'Warning'
                          : r.rejectStatus === 'ZERO_REJECT'
                            ? 'Zero Reject'
                            : 'Normal';

                    return (
                      <tr
                        key={r.id}
                        className={`hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors ${
                          isSelected
                            ? 'bg-rose-50/60 dark:bg-rose-950/40'
                            : idx % 2 === 0
                              ? 'bg-white dark:bg-slate-900'
                              : 'bg-slate-50/50 dark:bg-slate-800/30'
                        }`}
                      >
                        <td className="px-3 py-3 text-center border-r border-slate-100 dark:border-slate-800">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectRow(r.id)}
                            className="rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                          />
                        </td>
                        <td className="px-2.5 py-3 text-center text-slate-400 font-mono border-r border-slate-100 dark:border-slate-800">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.date}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">
                          {r.poNumber}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.unit}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.section}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {r.line}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.buyer}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800 max-w-[180px] truncate">
                          {r.style}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {r.checkedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-emerald-700 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">
                          {r.passedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-black text-rose-600 dark:text-rose-400 border-r border-slate-100 dark:border-slate-800">
                          {r.rejectQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {r.rejectPercent}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-orange-600 dark:text-orange-400 border-r border-slate-100 dark:border-slate-800">
                          {r.totalDefects.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.dhuRate}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">
                          {r.repairedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge}`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800 max-w-[220px] truncate">
                          {r.topDefectReason}
                        </td>
                        {HOUR_COLUMNS.map((col) => {
                          const v = Number(r[col.key]) || 0;
                          return (
                            <td
                              key={col.key}
                              className={`px-3 py-3 text-right font-mono border-r border-slate-100 dark:border-slate-800 ${
                                v > 0
                                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              {v > 0 ? v : '-'}
                            </td>
                          );
                        })}
                        <td className="px-3 py-3 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.reviewStatus === 'REVIEWED'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {r.reviewStatus === 'REVIEWED' ? 'Reviewed' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {r.qualityInspector}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {processedRecords.length > 0 && (
                <tfoot className="bg-rose-50/80 dark:bg-slate-800 font-bold border-t-2 border-slate-300 dark:border-slate-700 text-xs">
                  <tr>
                    <td colSpan={9} className="px-4 py-3.5 text-center uppercase tracking-wider text-slate-800 dark:text-white border-r border-slate-200 dark:border-slate-700">
                      Grand Total ({processedRecords.length} Records)
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                      {totals.checkedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-700 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.passedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-black text-rose-600 dark:text-rose-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.rejectQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-rose-600 dark:text-rose-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.rejectPercent}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-orange-600 dark:text-orange-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.totalDefects.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                      {totals.avgDhu}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-600 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.repairedQty.toLocaleString()}
                    </td>
                    <td colSpan={2} className="px-3 py-3.5 border-r border-slate-200 dark:border-slate-700" />
                    {totals.hours.map((sumVal, i) => (
                      <td
                        key={HOUR_COLUMNS[i].key}
                        className="px-3 py-3.5 text-right font-mono text-rose-600 dark:text-rose-400 border-r border-slate-200 dark:border-slate-700"
                      >
                        {sumVal > 0 ? sumVal : '-'}
                      </td>
                    ))}
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      <RejectStatusExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        allRecords={processedRecords}
        selectedRecords={selectedRecordsList}
      />
    </div>
  );
}
