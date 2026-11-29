'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Calendar,
  Search,
  Filter,
  RefreshCw,
  FileDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Users,
  Factory,
  Layers,
  Sparkles,
  SlidersHorizontal,
  Clock,
  Eye,
  Check,
  Building2,
  RotateCcw,
} from 'lucide-react';
import {
  DailyProductionReportRecord,
  SortField,
  SortDirection,
  DailyProductionFilterState,
} from './daily-production-report-types';
import {
  syncDailyProductionReports,
  fetchAndSyncDailyProductionReports,
} from './daily-production-sync-service';
import { DailyProductionExportModal } from './DailyProductionExportModal';
import { useModulePermission } from '@/hooks/use-module-permission';

interface DailyProductionReportPageProps {
  onBack: () => void;
}

export function DailyProductionReportPage({ onBack }: DailyProductionReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const [records, setRecords] = useState<DailyProductionReportRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Sorting state
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Filter state
  const [filters, setFilters] = useState<DailyProductionFilterState>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    unit: 'ALL',
    section: 'ALL',
    line: 'ALL',
    buyer: 'ALL',
    statusFilter: 'all',
  });

  // Date range preset helper
  const [activeDatePreset, setActiveDatePreset] = useState<string>('all');

  const syncFromStoreImmediate = useCallback(() => {
    const data = syncDailyProductionReports();
    setRecords(data);
    setLastSyncTime(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
  }, []);

  const handleRefreshSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const data = await fetchAndSyncDailyProductionReports();
      setRecords(data);
      setLastSyncTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Load and sync data on mount, and listen to live production & quality updates
  useEffect(() => {
    handleRefreshSync();

    const handleLiveUpdate = () => {
      syncFromStoreImmediate();
    };

    window.addEventListener('erp_production_records_updated', handleLiveUpdate);
    window.addEventListener('erp_production_orders_updated', handleLiveUpdate);
    window.addEventListener('erp_production_management_updated', handleLiveUpdate);
    window.addEventListener('erp_production_floors_updated', handleLiveUpdate);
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
      window.removeEventListener('erp_production_floors_updated', handleLiveUpdate);
      window.removeEventListener('erp_sewing_track_updated', handleLiveUpdate);
      window.removeEventListener('erp_inspection_records_updated', handleLiveUpdate);
      window.removeEventListener('erp_system_reset_blank', handleLiveUpdate);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onBack, handleRefreshSync, syncFromStoreImmediate]);

  // Handle Preset Date changes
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

  // Reset all filters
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

  // Unique dropdown options from records
  const uniqueUnits = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.unit).filter(Boolean)));
  }, [records]);

  const uniqueSections = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.section).filter(Boolean)));
  }, [records]);

  const uniqueLines = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.line).filter(Boolean)));
  }, [records]);

  const uniqueBuyers = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.buyer).filter(Boolean)));
  }, [records]);

  // Filtered and Sorted Records
  const processedRecords = useMemo(() => {
    let result = [...records];

    // Search query filter
    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.date.toLowerCase().includes(q) ||
          (r.sourceOrderNumber && r.sourceOrderNumber.toLowerCase().includes(q)) ||
          r.unit.toLowerCase().includes(q) ||
          r.section.toLowerCase().includes(q) ||
          r.line.toLowerCase().includes(q) ||
          r.buyer.toLowerCase().includes(q) ||
          r.style.toLowerCase().includes(q) ||
          (r.styleNumber && r.styleNumber.toLowerCase().includes(q))
      );
    }

    // Date range filter
    if (filters.dateFrom) {
      result = result.filter((r) => r.date >= filters.dateFrom);
    }
    if (filters.dateTo) {
      result = result.filter((r) => r.date <= filters.dateTo);
    }

    // Unit filter
    if (filters.unit !== 'ALL') {
      result = result.filter((r) => r.unit === filters.unit);
    }

    // Section filter
    if (filters.section !== 'ALL') {
      result = result.filter((r) => r.section === filters.section);
    }

    // Line filter
    if (filters.line !== 'ALL') {
      result = result.filter((r) => r.line === filters.line);
    }

    // Buyer filter
    if (filters.buyer !== 'ALL') {
      result = result.filter((r) => r.buyer === filters.buyer);
    }

    // Status filter
    if (filters.statusFilter === 'excess') {
      result = result.filter((r) => r.shortExcess >= 0);
    } else if (filters.statusFilter === 'short') {
      result = result.filter((r) => r.shortExcess < 0);
    } else if (filters.statusFilter === 'achieved100') {
      result = result.filter((r) => r.achievePercent >= 100);
    }

    // Sorting
    result.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];

      if (typeof aVal === 'string' || typeof bVal === 'string') {
        const strA = String(aVal ?? '');
        const strB = String(bVal ?? '');
        const cmp = sortDirection === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
        if (cmp !== 0) return cmp;
        return a.line.localeCompare(b.line);
      }

      const numA = Number(aVal) || 0;
      const numB = Number(bVal) || 0;
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    });

    return result;
  }, [records, filters, sortField, sortDirection]);

  // Toggle sorting on column click
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Clean single-row header renderer
  const renderSortHeader = (label: string, field: SortField, align: 'left' | 'right' | 'center' = 'left') => {
    const isActive = sortField === field;
    return (
      <th
        onClick={() => handleSort(field)}
        className={`px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 cursor-pointer select-none hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors border-r border-slate-200 dark:border-slate-700 whitespace-nowrap ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'
          }`}
      >
        <div
          className={`inline-flex items-center gap-1.5 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'
            }`}
        >
          <span>{label}</span>
          {isActive ? (
            sortDirection === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-40 hover:opacity-100 shrink-0" />
          )}
        </div>
      </th>
    );
  };

  // Row selection handlers
  const handleToggleSelectAll = () => {
    if (selectedIds.size === processedRecords.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(processedRecords.map((r) => r.id)));
    }
  };

  const handleToggleSelectRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const selectedRecordsList = useMemo(() => {
    return records.filter((r) => selectedIds.has(r.id));
  }, [records, selectedIds]);

  // Aggregate KPI metrics
  const totals = useMemo(() => {
    const target = processedRecords.reduce((s, r) => s + (r.target || 0), 0);
    const production = processedRecords.reduce((s, r) => s + (r.production || 0), 0);
    const shortExcess = production - target;
    const achievePercent = target > 0 ? Number(((production / target) * 100).toFixed(1)) : 0;
    const manpower = processedRecords.reduce((s, r) => s + (r.totalManpower || 0), 0);

    const h1 = processedRecords.reduce((s, r) => s + (r.hour1 || 0), 0);
    const h2 = processedRecords.reduce((s, r) => s + (r.hour2 || 0), 0);
    const h3 = processedRecords.reduce((s, r) => s + (r.hour3 || 0), 0);
    const h4 = processedRecords.reduce((s, r) => s + (r.hour4 || 0), 0);
    const h5 = processedRecords.reduce((s, r) => s + (r.hour5 || 0), 0);
    const h6 = processedRecords.reduce((s, r) => s + (r.hour6 || 0), 0);
    const h7 = processedRecords.reduce((s, r) => s + (r.hour7 || 0), 0);
    const h8 = processedRecords.reduce((s, r) => s + (r.hour8 || 0), 0);
    const h9 = processedRecords.reduce((s, r) => s + (r.hour9 || 0), 0);
    const h10 = processedRecords.reduce((s, r) => s + (r.hour10 || 0), 0);
    const h11 = processedRecords.reduce((s, r) => s + (r.hour11 || 0), 0);
    const h12 = processedRecords.reduce((s, r) => s + (r.hour12 || 0), 0);
    const h13 = processedRecords.reduce((s, r) => s + (r.hour13 || 0), 0);
    const h14 = processedRecords.reduce((s, r) => s + (r.hour14 || 0), 0);
    const h15 = processedRecords.reduce((s, r) => s + (r.hour15 || 0), 0);

    return {
      target,
      production,
      shortExcess,
      achievePercent,
      manpower,
      h1,
      h2,
      h3,
      h4,
      h5,
      h6,
      h7,
      h8,
      h9,
      h10,
      h11,
      h12,
      h13,
      h14,
      h15,
    };
  }, [processedRecords]);

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-6 pb-20">
        {/* Top Navigation & Module Bar */}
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
                  Daily Production Report
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  Live Synced
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Unified floor shift output &amp; quality audits &bull; Synced from Production &amp; Quality modules
                {lastSyncTime && ` (Last updated at ${lastSyncTime})`}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleRefreshSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
              title="Re-synchronize latest live records from Production orders and Quality inspections"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Live Records'}</span>
            </button>

            {canExport && (
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md hover:shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer"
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
              <span>Total Target</span>
              <Factory className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.target.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Shift scheduled target</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Production Output</span>
              <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-black text-blue-600 dark:text-blue-400">
              {totals.production.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Total finished floor pieces</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Short / Excess</span>
              {totals.shortExcess >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
              )}
            </div>
            <div
              className={`text-xl font-black ${totals.shortExcess >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}
            >
              {totals.shortExcess >= 0
                ? `+${totals.shortExcess.toLocaleString()}`
                : totals.shortExcess.toLocaleString()}{' '}
              <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              {totals.shortExcess >= 0 ? 'Surplus / Ahead of target' : 'Shift deficit shortage'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Achieve%</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.achievePercent}%
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${totals.achievePercent >= 100
                  ? 'bg-emerald-500'
                  : totals.achievePercent >= 90
                    ? 'bg-blue-500'
                    : 'bg-amber-500'
                  }`}
                style={{ width: `${Math.min(100, totals.achievePercent)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Total Manpower</span>
              <Users className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.manpower.toLocaleString()}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Active floor operators</p>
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
            <p className="text-[10px] text-slate-500 mt-1">Records in current view</p>
          </div>
        </div>

        {/* Filter and Date Range Controls */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-3.5">
            {/* Date presets & Custom Date Range */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Presets */}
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
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeDatePreset === p.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                      }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Custom Date Pickers */}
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

            {/* Search & Dropdown Filters Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60">
              {/* Search Box */}
              <div className="sm:col-span-2 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by Unit, Section, Line, Buyer, Style..."
                  value={filters.searchQuery}
                  onChange={(e) => setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Unit Filter */}
              <div>
                <select
                  value={filters.unit}
                  onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="ALL">All Units ({uniqueUnits.length})</option>
                  {uniqueUnits.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {/* Section Filter */}
              <div>
                <select
                  value={filters.section}
                  onChange={(e) => setFilters((prev) => ({ ...prev, section: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="ALL">All Sections ({uniqueSections.length})</option>
                  {uniqueSections.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Buyer Filter */}
              <div>
                <select
                  value={filters.buyer}
                  onChange={(e) => setFilters((prev) => ({ ...prev, buyer: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="ALL">All Buyers ({uniqueBuyers.length})</option>
                  {uniqueBuyers.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Performance Filter & Reset */}
              <div className="flex items-center gap-1.5">
                <select
                  value={filters.statusFilter}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      statusFilter: e.target.value as DailyProductionFilterState['statusFilter'],
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="all">All Variance</option>
                  <option value="excess">Excess / Ahead (&ge;0)</option>
                  <option value="short">Short / Deficit (&lt;0)</option>
                  <option value="achieved100">100%+ Target</option>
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

          {/* Main Table Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            {/* Table Action Bar */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="font-bold text-slate-800 dark:text-white">
                  Showing {processedRecords.length} of {records.length} production &amp; quality records
                </span>
                {selectedIds.size > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 font-bold text-[10px]">
                    {selectedIds.size} Selected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-slate-500">
                <span className="text-[11px]">
                  Click any column header to sort <strong>ascending</strong> or <strong>descending</strong>
                </span>
              </div>
            </div>

        {/* Scrollable Data Table Container */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[2100px]">
            {/* Single Unified Header Row (No Broken Multi-tier Headers) */}
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b-2 border-slate-300 dark:border-slate-700 sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="w-10 px-3 py-3.5 text-center border-r border-slate-200 dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={
                      processedRecords.length > 0 && selectedIds.size === processedRecords.length
                    }
                    onChange={handleToggleSelectAll}
                    className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className="w-10 px-2.5 py-3.5 text-center text-[10px] font-bold uppercase text-slate-400 border-r border-slate-200 dark:border-slate-700">
                  #
                </th>
                {renderSortHeader('Date', 'date')}
                {renderSortHeader('PO #', 'sourceOrderNumber')}
                {renderSortHeader('Unit', 'unit')}
                {renderSortHeader('Section', 'section')}
                {renderSortHeader('Line', 'line')}
                {renderSortHeader('Buyer', 'buyer')}
                {renderSortHeader('Style', 'style')}
                {renderSortHeader('Total Manpower', 'totalManpower', 'right')}
                {renderSortHeader('Working Hour', 'workingHour', 'center')}
                {renderSortHeader('Target', 'target', 'right')}
                {renderSortHeader('Production', 'production', 'right')}
                {renderSortHeader('Short/Excess', 'shortExcess', 'right')}
                {renderSortHeader('Achieve%', 'achievePercent', 'right')}
                {renderSortHeader('1st Hour', 'hour1', 'right')}
                {renderSortHeader('2nd Hour', 'hour2', 'right')}
                {renderSortHeader('3rd Hour', 'hour3', 'right')}
                {renderSortHeader('4th Hour', 'hour4', 'right')}
                {renderSortHeader('5th Hour', 'hour5', 'right')}
                {renderSortHeader('6th Hour', 'hour6', 'right')}
                {renderSortHeader('7th Hour', 'hour7', 'right')}
                {renderSortHeader('8th Hour', 'hour8', 'right')}
                {renderSortHeader('9th Hour', 'hour9', 'right')}
                {renderSortHeader('10th Hour', 'hour10', 'right')}
                {renderSortHeader('11th Hour', 'hour11', 'right')}
                {renderSortHeader('12th Hour', 'hour12', 'right')}
                {renderSortHeader('13th Hour', 'hour13', 'right')}
                {renderSortHeader('14th Hour', 'hour14', 'right')}
                {renderSortHeader('15th Hour', 'hour15', 'right')}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
              {processedRecords.length === 0 ? (
                <tr>
                  <td colSpan={30} className="py-16 text-center text-slate-500">
                    <Factory className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      No Daily Production Records Found
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Try adjusting the date range or filter criteria above, or click &ldquo;Sync Live Records&rdquo;.
                    </p>
                  </td>
                </tr>
              ) : (
                processedRecords.map((r, idx) => {
                  const isSelected = selectedIds.has(r.id);
                  const isPositive = r.shortExcess >= 0;
                  const isHighAchieve = r.achievePercent >= 100;

                  return (
                    <tr
                      key={r.id}
                      className={`hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors ${isSelected
                        ? 'bg-blue-50/60 dark:bg-blue-950/40'
                        : idx % 2 === 0
                          ? 'bg-white dark:bg-slate-900'
                          : 'bg-slate-50/50 dark:bg-slate-800/30'
                        }`}
                    >
                      {/* Checkbox */}
                      <td className="px-3 py-3 text-center border-r border-slate-100 dark:border-slate-800">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(r.id)}
                          className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>

                      {/* Index */}
                      <td className="px-2.5 py-3 text-center font-bold text-slate-400 border-r border-slate-100 dark:border-slate-800">
                        {idx + 1}
                      </td>

                      {/* Date */}
                      <td className="px-3 py-3 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.date}
                      </td>

                      {/* PO # */}
                      <td className="px-3 py-3 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.sourceOrderNumber || '-'}
                      </td>

                      {/* Unit */}
                      <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{r.unit}</span>
                        </span>
                      </td>

                      {/* Section */}
                      <td className="px-3 py-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider ${r.section.toLowerCase().includes('sew')
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                            : r.section.toLowerCase().includes('cut')
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                              : r.section.toLowerCase().includes('fin')
                                ? 'bg-purple-50 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                                : 'bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                            }`}
                        >
                          {r.section}
                        </span>
                      </td>

                      {/* Line */}
                      <td className="px-3 py-3 font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.line}
                      </td>

                      {/* Buyer */}
                      <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.buyer}
                      </td>

                      {/* Style */}
                      <td className="px-3 py-3 border-r border-slate-100 dark:border-slate-800 min-w-[200px]">
                        <div className="font-bold text-slate-900 dark:text-white leading-tight">
                          {r.style}
                        </div>
                        {r.styleNumber && (
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">{r.styleNumber}</div>
                        )}
                      </td>

                      {/* Total Manpower */}
                      <td className="px-3 py-3 text-right font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 justify-end">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{r.totalManpower}</span>
                        </span>
                      </td>

                      {/* Working Hour */}
                      <td className="px-3 py-3 text-center font-bold text-slate-600 dark:text-slate-400 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.workingHour}h
                      </td>

                      {/* Target */}
                      <td className="px-3 py-3 text-right font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.target.toLocaleString()}
                      </td>

                      {/* Production */}
                      <td className="px-3 py-3 text-right font-black text-blue-600 dark:text-blue-400 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {r.production.toLocaleString()}
                      </td>

                      {/* Short/Excess */}
                      <td className="px-3 py-3 text-right border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-black ${isPositive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                            }`}
                        >
                          {isPositive ? `+${r.shortExcess.toLocaleString()}` : r.shortExcess.toLocaleString()}
                        </span>
                      </td>

                      {/* Achieve% */}
                      <td className="px-3 py-3 text-right border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <span
                          className={`font-black ${isHighAchieve
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : r.achievePercent >= 90
                              ? 'text-blue-600 dark:text-blue-400'
                              : r.achievePercent > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-400'
                            }`}
                        >
                          {r.achievePercent}%
                        </span>
                      </td>

                      {/* 1st Hour through 15th Hour */}
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour1 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour2 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour3 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour4 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour5 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour6 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour7 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                        {r.hour8 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800">
                        {r.hour9 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800">
                        {r.hour10 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800">
                        {r.hour11 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800">
                        {r.hour12 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800">
                        {r.hour13 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800">
                        {r.hour14 || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-400 dark:text-slate-500">
                        {r.hour15 || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Grand Totals Summary Row */}
            {processedRecords.length > 0 && (
              <tfoot className="bg-slate-100 dark:bg-slate-800 font-bold border-t-2 border-slate-300 dark:border-slate-600 text-xs">
                <tr>
                  <td colSpan={9} className="px-4 py-3.5 text-center text-slate-800 dark:text-white font-black uppercase tracking-wider">
                    Grand Total ({processedRecords.length} Records)
                  </td>
                  <td className="px-3 py-3.5 text-right font-black text-slate-900 dark:text-white">
                    {totals.manpower.toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 text-center text-slate-500">-</td>
                  <td className="px-3 py-3.5 text-right font-black text-slate-900 dark:text-white">
                    {totals.target.toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 text-right font-black text-blue-600 dark:text-blue-400">
                    {totals.production.toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    <span
                      className={`font-black ${totals.shortExcess >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                        }`}
                    >
                      {totals.shortExcess >= 0
                        ? `+${totals.shortExcess.toLocaleString()}`
                        : totals.shortExcess.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-right font-black text-slate-900 dark:text-white">
                    {totals.achievePercent}%
                  </td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h1}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h2}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h3}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h4}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h5}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h6}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h7}</td>
                  <td className="px-3 py-3.5 text-right text-slate-900 dark:text-white">{totals.h8}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h9}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h10}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h11}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h12}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h13}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h14}</td>
                  <td className="px-3 py-3.5 text-right text-slate-500">{totals.h15}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Export Modal */}
      {canExport && (
        <DailyProductionExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          allRecords={processedRecords}
          selectedRecords={selectedRecordsList}
        />
      )}
      </div>
    </div>
  );
}
