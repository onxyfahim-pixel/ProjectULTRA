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
  Activity,
  Award,
  Wrench,
  Layers,
  RotateCcw,
  ClipboardCheck,
} from 'lucide-react';
import {
  DhuDefectReportRecord,
  DhuSortField,
  DhuSortDirection,
  DhuDefectFilterState,
} from './dhu-defect-report-types';
import {
  syncDhuDefectReports,
  fetchAndSyncDhuDefectReports,
} from './dhu-defect-sync-service';
import { REPORT_HOUR_KEYS } from './production-report-shared';
import { DhuDefectExportModal } from './DhuDefectExportModal';
import { useModulePermission } from '@/hooks/use-module-permission';

interface DhuDefectStatusReportPageProps {
  onBack: () => void;
}

const HOUR_COLUMNS: { key: (typeof REPORT_HOUR_KEYS)[number]; label: string }[] = REPORT_HOUR_KEYS.map(
  (key, idx) => ({
    key,
    label:
      idx === 0
        ? '1st Hr'
        : idx === 1
          ? '2nd Hr'
          : idx === 2
            ? '3rd Hr'
            : `${idx + 1}th Hr`,
  })
);

export function DhuDefectStatusReportPage({ onBack }: DhuDefectStatusReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const [records, setRecords] = useState<DhuDefectReportRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [sortField, setSortField] = useState<DhuSortField>('dhuRate');
  const [sortDirection, setSortDirection] = useState<DhuSortDirection>('desc');

  const [filters, setFilters] = useState<DhuDefectFilterState>({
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
    const data = syncDhuDefectReports();
    setRecords(data);
    setLastSyncTime(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
  }, []);

  const handleRefreshSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const data = await fetchAndSyncDhuDefectReports();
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

    if (filters.dateFrom) result = result.filter((r) => r.date >= filters.dateFrom);
    if (filters.dateTo) result = result.filter((r) => r.date <= filters.dateTo);
    if (filters.unit !== 'ALL') result = result.filter((r) => r.unit === filters.unit);
    if (filters.section !== 'ALL') result = result.filter((r) => r.section === filters.section);
    if (filters.buyer !== 'ALL') result = result.filter((r) => r.buyer === filters.buyer);

    if (filters.statusFilter === 'has_defects') {
      result = result.filter((r) => r.totalDefects > 0);
    } else if (filters.statusFilter === 'critical') {
      result = result.filter((r) => r.dhuStatus === 'CRITICAL');
    } else if (filters.statusFilter === 'warning') {
      result = result.filter((r) => r.dhuStatus === 'WARNING');
    } else if (filters.statusFilter === 'normal') {
      result = result.filter((r) => r.dhuStatus === 'NORMAL');
    } else if (filters.statusFilter === 'excellent') {
      result = result.filter((r) => r.dhuStatus === 'EXCELLENT');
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

  const handleSort = (field: DhuSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const renderSortHeader = (
    label: string,
    field: DhuSortField,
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
              <ArrowUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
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

  const totals = useMemo(() => {
    const checkedQty = processedRecords.reduce((s, r) => s + (r.checkedQty || 0), 0);
    const passedQty = processedRecords.reduce((s, r) => s + (r.passedQty || 0), 0);
    const totalDefects = processedRecords.reduce((s, r) => s + (r.totalDefects || 0), 0);
    const repairedQty = processedRecords.reduce((s, r) => s + (r.repairedQty || 0), 0);
    const unrecoveredDefects = processedRecords.reduce((s, r) => s + (r.unrecoveredDefects || 0), 0);
    const rejectQty = processedRecords.reduce((s, r) => s + (r.rejectQty || 0), 0);
    const criticalLines = processedRecords.filter((r) => r.dhuStatus === 'CRITICAL').length;

    const overallDhu =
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

    const avgRft =
      checkedQty > 0
        ? Number(
            (Math.max(0, (checkedQty - totalDefects - rejectQty) / checkedQty) * 100).toFixed(1)
          )
        : processedRecords.length > 0
          ? Number(
              (
                processedRecords.reduce((s, r) => s + (r.rftRate || 0), 0) /
                processedRecords.length
              ).toFixed(1)
            )
          : 100;

    const hours = HOUR_COLUMNS.map((col) =>
      processedRecords.reduce((s, r) => s + (Number(r[col.key]) || 0), 0)
    );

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
      .slice(0, 8);

    return {
      checkedQty,
      passedQty,
      totalDefects,
      repairedQty,
      unrecoveredDefects,
      rejectQty,
      criticalLines,
      overallDhu,
      avgRft,
      hours,
      topDefectsPareto,
    };
  }, [processedRecords]);

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-6 pb-20">
        {/* Top Header */}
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
                  DHU &amp; Defect Status Report
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  Live Synced
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Defects per Hundred Units (DHU), RFT%, rework recovery &amp; hourly defect log &bull; Synced from Production &amp; Quality records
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
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-amber-600' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Live Records'}</span>
            </button>

            {canExport && (
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md hover:shadow-amber-500/20 hover:from-amber-700 hover:to-orange-700 transition-all cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Detailed Export</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Total Checked</span>
              <ClipboardCheck className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.checkedQty.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Inspected floor garments</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-amber-200/80 dark:border-amber-900/50 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Total Defects</span>
              <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div className="text-xl font-black text-orange-600 dark:text-orange-400">
              {totals.totalDefects.toLocaleString()} <span className="text-xs font-semibold text-slate-400">def</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Inline + endline defects</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Overall DHU %</span>
              <Activity className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div
              className={`text-xl font-black ${
                totals.overallDhu > 4
                  ? 'text-rose-600 dark:text-rose-400'
                  : totals.overallDhu > 2.5
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {totals.overallDhu}%
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  totals.overallDhu > 4
                    ? 'bg-rose-500'
                    : totals.overallDhu > 2.5
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, totals.overallDhu * 12)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Avg RFT %</span>
              <Award className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
              {totals.avgRft}%
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Right First Time quality</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Repaired / Pending</span>
              <Wrench className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              <span className="text-emerald-600 dark:text-emerald-400">
                {totals.repairedQty.toLocaleString()}
              </span>{' '}
              <span className="text-xs font-semibold text-slate-400">
                / {totals.unrecoveredDefects.toLocaleString()} pend
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Defect rework recovery</p>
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
            <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-1">
              {totals.criticalLines > 0
                ? `${totals.criticalLines} high-DHU (>4.0%)`
                : 'Within DHU tolerance'}
            </p>
          </div>
        </div>

        {/* Top Defect Pareto Strip */}
        {totals.topDefectsPareto.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Top Defects Pareto:
            </span>
            {totals.topDefectsPareto.map(([name, count]) => (
              <span
                key={name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60 text-xs font-semibold"
              >
                <span>{name}</span>
                <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/70 text-[10px] font-black">
                  {count}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Filters Bar */}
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
                      ? 'bg-amber-600 text-white shadow-xs'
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
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>

            <div>
              <select
                value={filters.unit}
                onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 font-medium"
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
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 font-medium"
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
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 font-medium"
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
                    statusFilter: e.target.value as DhuDefectFilterState['statusFilter'],
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 font-medium"
              >
                <option value="all">All DHU Levels</option>
                <option value="has_defects">Has Defects (&gt;0)</option>
                <option value="critical">Critical (&gt;4.0% DHU)</option>
                <option value="warning">Warning (2.51% &ndash; 4.0%)</option>
                <option value="normal">Normal (1.01% &ndash; 2.5%)</option>
                <option value="excellent">Excellent (&le;1.0% DHU)</option>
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

        {/* Main Table */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-800 dark:text-white">
                Showing {processedRecords.length} of {records.length} production &amp; quality records
              </span>
              {selectedIds.size > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300 font-bold text-[10px]">
                  {selectedIds.size} Selected
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              Click any column header to sort <strong>ascending</strong> or <strong>descending</strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[2400px]">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b-2 border-slate-300 dark:border-slate-700 sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="w-10 px-3 py-3.5 text-center border-r border-slate-200 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        processedRecords.length > 0 && selectedIds.size === processedRecords.length
                      }
                      onChange={handleToggleSelectAll}
                      className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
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
                  {renderSortHeader('Defects', 'totalDefects', 'right')}
                  {renderSortHeader('DHU %', 'dhuRate', 'right')}
                  {renderSortHeader('RFT %', 'rftRate', 'right')}
                  {renderSortHeader('Repaired', 'repairedQty', 'right')}
                  {renderSortHeader('Pending Rework', 'unrecoveredDefects', 'right')}
                  {renderSortHeader('Reject Qty', 'rejectQty', 'right')}
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                    DHU Status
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
                    <td colSpan={36} className="py-16 text-center text-slate-500">
                      <CheckCircle2 className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                        No DHU &amp; Defect Status Records Found
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Records update automatically when saved or edited in Production &amp; Quality. Try adjusting filters or clicking &ldquo;Sync Live Records&rdquo;.
                      </p>
                    </td>
                  </tr>
                ) : (
                  processedRecords.map((r, idx) => {
                    const isSelected = selectedIds.has(r.id);
                    const statusBadge =
                      r.dhuStatus === 'CRITICAL'
                        ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        : r.dhuStatus === 'WARNING'
                          ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                          : r.dhuStatus === 'EXCELLENT'
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
                    const statusLabel =
                      r.dhuStatus === 'CRITICAL'
                        ? 'Critical'
                        : r.dhuStatus === 'WARNING'
                          ? 'Warning'
                          : r.dhuStatus === 'EXCELLENT'
                            ? 'Excellent'
                            : 'Normal';

                    return (
                      <tr
                        key={r.id}
                        className={`hover:bg-amber-50/40 dark:hover:bg-amber-950/20 transition-colors ${
                          isSelected
                            ? 'bg-amber-50/60 dark:bg-amber-950/40'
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
                            className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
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
                        <td className="px-3 py-3 text-right font-mono font-black text-orange-600 dark:text-orange-400 border-r border-slate-100 dark:border-slate-800">
                          {r.totalDefects.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {r.dhuRate}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">
                          {r.rftRate}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">
                          {r.repairedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.unrecoveredDefects.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-rose-600 dark:text-rose-400 border-r border-slate-100 dark:border-slate-800">
                          {r.rejectQty.toLocaleString()}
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
                                  ? 'text-orange-600 dark:text-orange-400 font-bold'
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
                <tfoot className="bg-amber-50/80 dark:bg-slate-800 font-bold border-t-2 border-slate-300 dark:border-slate-700 text-xs">
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-3.5 text-center uppercase tracking-wider text-slate-800 dark:text-white border-r border-slate-200 dark:border-slate-700"
                    >
                      Grand Total ({processedRecords.length} Records)
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                      {totals.checkedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-700 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.passedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-black text-orange-600 dark:text-orange-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.totalDefects.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-orange-600 dark:text-orange-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.overallDhu}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-600 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.avgRft}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-600 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.repairedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                      {totals.unrecoveredDefects.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-rose-600 dark:text-rose-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.rejectQty.toLocaleString()}
                    </td>
                    <td colSpan={2} className="px-3 py-3.5 border-r border-slate-200 dark:border-slate-700" />
                    {totals.hours.map((sumVal, i) => (
                      <td
                        key={HOUR_COLUMNS[i].key}
                        className="px-3 py-3.5 text-right font-mono text-orange-600 dark:text-orange-400 border-r border-slate-200 dark:border-slate-700"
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

      <DhuDefectExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        allRecords={processedRecords}
        selectedRecords={selectedRecordsList}
      />
    </div>
  );
}
