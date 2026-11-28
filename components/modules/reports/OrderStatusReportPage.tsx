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
  Package,
  DollarSign,
  Scissors,
  Truck,
  CheckCircle2,
  Clock,
  RotateCcw,
} from 'lucide-react';
import {
  OrderStatusReportRecord,
  OrderSortField,
  OrderSortDirection,
  OrderStatusFilterState,
} from './order-status-report-types';
import {
  syncOrderStatusReports,
  fetchAndSyncOrderStatusReports,
} from './order-status-sync-service';
import { OrderStatusExportModal } from './OrderStatusExportModal';
import { useModulePermission } from '@/hooks/use-module-permission';

interface OrderStatusReportPageProps {
  onBack: () => void;
}

export function OrderStatusReportPage({ onBack }: OrderStatusReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const [records, setRecords] = useState<OrderStatusReportRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [sortField, setSortField] = useState<OrderSortField>('shipDate');
  const [sortDirection, setSortDirection] = useState<OrderSortDirection>('asc');

  const [filters, setFilters] = useState<OrderStatusFilterState>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    unit: 'ALL',
    buyer: 'ALL',
    season: 'ALL',
    stage: 'ALL',
    deliveryFilter: 'all',
  });

  const [activeDatePreset, setActiveDatePreset] = useState<string>('all');

  const syncFromStoreImmediate = useCallback(() => {
    const data = syncOrderStatusReports();
    setRecords(data);
    setLastSyncTime(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
  }, []);

  const handleRefreshSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const data = await fetchAndSyncOrderStatusReports();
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

    window.addEventListener('erp_buyer_orders_updated', handleLiveUpdate);
    window.addEventListener('erp_wip_records_updated', handleLiveUpdate);
    window.addEventListener('erp_sewing_track_updated', handleLiveUpdate);
    window.addEventListener('erp_production_records_updated', handleLiveUpdate);
    window.addEventListener('erp_inspection_records_updated', handleLiveUpdate);
    window.addEventListener('erp_system_reset_blank', handleLiveUpdate);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('erp_buyer_orders_updated', handleLiveUpdate);
      window.removeEventListener('erp_wip_records_updated', handleLiveUpdate);
      window.removeEventListener('erp_sewing_track_updated', handleLiveUpdate);
      window.removeEventListener('erp_production_records_updated', handleLiveUpdate);
      window.removeEventListener('erp_inspection_records_updated', handleLiveUpdate);
      window.removeEventListener('erp_system_reset_blank', handleLiveUpdate);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onBack, handleRefreshSync, syncFromStoreImmediate]);

  const applyDatePreset = (preset: 'this_week' | 'next_30' | 'this_month' | 'overdue' | 'all') => {
    setActiveDatePreset(preset);
    const today = new Date();
    const fmt = (d: Date) => d.toISOString().split('T')[0];

    if (preset === 'this_week') {
      const next7 = new Date(today);
      next7.setDate(today.getDate() + 7);
      setFilters((prev) => ({
        ...prev,
        dateFrom: fmt(today),
        dateTo: fmt(next7),
        deliveryFilter: 'all',
      }));
    } else if (preset === 'next_30') {
      const next30 = new Date(today);
      next30.setDate(today.getDate() + 30);
      setFilters((prev) => ({
        ...prev,
        dateFrom: fmt(today),
        dateTo: fmt(next30),
        deliveryFilter: 'all',
      }));
    } else if (preset === 'this_month') {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setFilters((prev) => ({
        ...prev,
        dateFrom: fmt(monthStart),
        dateTo: fmt(monthEnd),
        deliveryFilter: 'all',
      }));
    } else if (preset === 'overdue') {
      setFilters((prev) => ({
        ...prev,
        dateFrom: '',
        dateTo: '',
        deliveryFilter: 'overdue',
      }));
    } else {
      setFilters((prev) => ({
        ...prev,
        dateFrom: '',
        dateTo: '',
        deliveryFilter: 'all',
      }));
    }
  };

  const resetFilters = () => {
    setFilters({
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      unit: 'ALL',
      buyer: 'ALL',
      season: 'ALL',
      stage: 'ALL',
      deliveryFilter: 'all',
    });
    setActiveDatePreset('all');
  };

  const uniqueUnits = useMemo(
    () => Array.from(new Set(records.map((r) => r.factoryUnit).filter(Boolean))),
    [records]
  );
  const uniqueBuyers = useMemo(
    () => Array.from(new Set(records.map((r) => r.buyer).filter(Boolean))),
    [records]
  );
  const uniqueSeasons = useMemo(
    () => Array.from(new Set(records.map((r) => r.season).filter(Boolean))),
    [records]
  );

  const processedRecords = useMemo(() => {
    let result = [...records];

    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.poNumber.toLowerCase().includes(q) ||
          r.buyer.toLowerCase().includes(q) ||
          r.brand.toLowerCase().includes(q) ||
          r.styleNumber.toLowerCase().includes(q) ||
          r.styleDescription.toLowerCase().includes(q) ||
          r.factoryUnit.toLowerCase().includes(q) ||
          r.merchandiser.toLowerCase().includes(q)
      );
    }

    if (filters.dateFrom) result = result.filter((r) => r.shipDate >= filters.dateFrom);
    if (filters.dateTo) result = result.filter((r) => r.shipDate <= filters.dateTo);
    if (filters.unit !== 'ALL') result = result.filter((r) => r.factoryUnit === filters.unit);
    if (filters.buyer !== 'ALL') result = result.filter((r) => r.buyer === filters.buyer);
    if (filters.season !== 'ALL') result = result.filter((r) => r.season === filters.season);
    if (filters.stage !== 'ALL') result = result.filter((r) => r.stageStatus === filters.stage);

    if (filters.deliveryFilter === 'active') {
      result = result.filter((r) => r.deliveryHealth !== 'SHIPPED');
    } else if (filters.deliveryFilter === 'shipped') {
      result = result.filter((r) => r.deliveryHealth === 'SHIPPED');
    } else if (filters.deliveryFilter === 'overdue') {
      result = result.filter((r) => r.deliveryHealth === 'OVERDUE');
    } else if (filters.deliveryFilter === 'due_soon') {
      result = result.filter((r) => r.deliveryHealth === 'DUE_SOON');
    } else if (filters.deliveryFilter === 'completed100') {
      result = result.filter((r) => r.progressPercent >= 100);
    }

    result.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      const numA = Number(aVal) ?? 0;
      const numB = Number(bVal) ?? 0;
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    });

    return result;
  }, [records, filters, sortField, sortDirection]);

  const handleSort = (field: OrderSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortHeader = (
    label: string,
    field: OrderSortField,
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
              <ArrowUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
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
    const orderQty = processedRecords.reduce((s, r) => s + (r.orderQty || 0), 0);
    const orderValue = processedRecords.reduce((s, r) => s + (r.orderValue || 0), 0);
    const cuttingActual = processedRecords.reduce((s, r) => s + (r.cuttingActual || 0), 0);
    const sewingComplete = processedRecords.reduce((s, r) => s + (r.sewingComplete || 0), 0);
    const finishingQty = processedRecords.reduce((s, r) => s + (r.finishingQty || 0), 0);
    const packedQty = processedRecords.reduce((s, r) => s + (r.packedQty || 0), 0);
    const inspectedQty = processedRecords.reduce((s, r) => s + (r.inspectedQty || 0), 0);
    const shippedQty = processedRecords.reduce((s, r) => s + (r.shippedQty || 0), 0);
    const balanceToShip = processedRecords.reduce((s, r) => s + (r.balanceToShip || 0), 0);
    const overdueCount = processedRecords.filter((r) => r.deliveryHealth === 'OVERDUE').length;
    const dueSoonCount = processedRecords.filter((r) => r.deliveryHealth === 'DUE_SOON').length;
    const avgProgress =
      processedRecords.length > 0
        ? Number(
            (
              processedRecords.reduce((s, r) => s + (r.progressPercent || 0), 0) /
              processedRecords.length
            ).toFixed(1)
          )
        : 0;

    return {
      orderQty,
      orderValue,
      cuttingActual,
      sewingComplete,
      finishingQty,
      packedQty,
      inspectedQty,
      shippedQty,
      balanceToShip,
      overdueCount,
      dueSoonCount,
      avgProgress,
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
                  Order Status Report
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Live Synced
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Buyer Order PO ledger, Cutting-to-Shipment WIP stages, BOM readiness &amp; delivery risk &bull; Synced from Buyer &amp; Order module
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
              title="Re-synchronize latest Buyer Orders and WIP progress from MySQL"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-600' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Live Orders'}</span>
            </button>

            {canExport && (
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md hover:shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-700 transition-all cursor-pointer"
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
              <span>Total Order Qty</span>
              <Package className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.orderQty.toLocaleString()} <span className="text-xs font-semibold text-slate-400">pcs</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">{processedRecords.length} active buyer POs</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Total FOB Value</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
              ${totals.orderValue.toLocaleString()}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Booked contract value</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Cut / Sewing WIP</span>
              <Scissors className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.sewingComplete.toLocaleString()}{' '}
              <span className="text-xs font-semibold text-slate-400">
                / {totals.cuttingActual.toLocaleString()} cut
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Synced from floor output</p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Packed / Shipped</span>
              <Truck className="w-3.5 h-3.5 text-teal-500" />
            </div>
            <div className="text-xl font-black text-teal-600 dark:text-teal-400">
              {totals.shippedQty.toLocaleString()}{' '}
              <span className="text-xs font-semibold text-slate-400">
                / {totals.packedQty.toLocaleString()} pck
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              Balance to ship: {totals.balanceToShip.toLocaleString()} pcs
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Avg Progress</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {totals.avgProgress}%
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, totals.avgProgress)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Delivery Health</span>
              <Clock className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              <span className={totals.overdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''}>
                {totals.overdueCount} overdue
              </span>{' '}
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                &bull; {totals.dueSoonCount} due 7d
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Ship date schedule tracker</p>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Ship Date:</span>
              </span>
              {(
                [
                  { id: 'all', label: 'All Ship Dates' },
                  { id: 'this_week', label: 'Due Next 7 Days' },
                  { id: 'next_30', label: 'Due Next 30 Days' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'overdue', label: 'Overdue Orders' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyDatePreset(p.id)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeDatePreset === p.id
                      ? 'bg-emerald-600 text-white shadow-xs'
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search PO #, Buyer, Brand, Style #, Merchandiser..."
                value={filters.searchQuery}
                onChange={(e) => setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>

            <div>
              <select
                value={filters.unit}
                onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 font-medium"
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
                value={filters.buyer}
                onChange={(e) => setFilters((prev) => ({ ...prev, buyer: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                <option value="ALL">All Buyers ({uniqueBuyers.length})</option>
                {uniqueBuyers.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={filters.season}
                onChange={(e) => setFilters((prev) => ({ ...prev, season: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                <option value="ALL">All Seasons ({uniqueSeasons.length})</option>
                {uniqueSeasons.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={filters.stage}
                onChange={(e) => setFilters((prev) => ({ ...prev, stage: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                <option value="ALL">All Stages</option>
                <option value="PLANNED">Planned</option>
                <option value="CUTTING">Cutting</option>
                <option value="SEWING">Sewing</option>
                <option value="PACKING">Packing</option>
                <option value="READY_AUDIT">Ready Audit</option>
                <option value="SHIPPED">Shipped</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={filters.deliveryFilter}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    deliveryFilter: e.target.value as OrderStatusFilterState['deliveryFilter'],
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                <option value="all">All Delivery Status</option>
                <option value="active">Active (Not Shipped)</option>
                <option value="shipped">Shipped</option>
                <option value="overdue">Overdue (&lt;0 days)</option>
                <option value="due_soon">Due Soon (&le;7 days)</option>
                <option value="completed100">100% WIP Complete</option>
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

        {/* Main Order Table */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-800 dark:text-white">
                Showing {processedRecords.length} of {records.length} buyer orders
              </span>
              {selectedIds.size > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300 font-bold text-[10px]">
                  {selectedIds.size} Selected
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              Click any column header to sort <strong>ascending</strong> or <strong>descending</strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[2150px]">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b-2 border-slate-300 dark:border-slate-700 sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="w-10 px-3 py-3.5 text-center border-r border-slate-200 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        processedRecords.length > 0 && selectedIds.size === processedRecords.length
                      }
                      onChange={handleToggleSelectAll}
                      className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </th>
                  <th className="w-10 px-2.5 py-3.5 text-center text-[10px] font-bold uppercase text-slate-400 border-r border-slate-200 dark:border-slate-700">
                    #
                  </th>
                  {renderSortHeader('PO #', 'poNumber')}
                  {renderSortHeader('Buyer', 'buyer')}
                  {renderSortHeader('Style #', 'styleNumber')}
                  {renderSortHeader('Season', 'season')}
                  {renderSortHeader('Factory Unit', 'factoryUnit')}
                  {renderSortHeader('Order Qty', 'orderQty', 'right')}
                  {renderSortHeader('FOB ($)', 'fobPrice', 'right')}
                  {renderSortHeader('Value ($)', 'orderValue', 'right')}
                  {renderSortHeader('Ship Date', 'shipDate')}
                  {renderSortHeader('Days Left', 'daysToShip', 'right')}
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                    Stage
                  </th>
                  {renderSortHeader('Progress%', 'progressPercent', 'right')}
                  {renderSortHeader('Cut Actual', 'cuttingActual', 'right')}
                  {renderSortHeader('Sewing', 'sewingComplete', 'right')}
                  {renderSortHeader('Wash Recv', 'washReceived', 'right')}
                  {renderSortHeader('Finishing', 'finishingQty', 'right')}
                  {renderSortHeader('Packed', 'packedQty', 'right')}
                  {renderSortHeader('Inspected', 'inspectedQty', 'right')}
                  {renderSortHeader('Shipped', 'shippedQty', 'right')}
                  {renderSortHeader('Bal To Ship', 'balanceToShip', 'right')}
                  {renderSortHeader('BOM%', 'bomProgressPercent', 'right')}
                  <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Merchandiser
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {processedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={24} className="py-16 text-center text-slate-500">
                      <Package className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                        No Buyer Orders Found
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Orders update automatically when created or modified in Buyer &amp; Order. Try clearing filters or clicking &ldquo;Sync Live Orders&rdquo;.
                      </p>
                    </td>
                  </tr>
                ) : (
                  processedRecords.map((r, idx) => {
                    const isSelected = selectedIds.has(r.id);
                    const stageCls =
                      r.stageStatus === 'SHIPPED'
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        : r.stageStatus === 'READY_AUDIT'
                          ? 'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
                          : r.stageStatus === 'SEWING'
                            ? 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
                            : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

                    const daysCls =
                      r.deliveryHealth === 'SHIPPED'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : r.deliveryHealth === 'OVERDUE'
                          ? 'text-rose-600 dark:text-rose-400 font-black'
                          : r.deliveryHealth === 'DUE_SOON'
                            ? 'text-amber-600 dark:text-amber-400 font-bold'
                            : 'text-slate-600 dark:text-slate-300';

                    return (
                      <tr
                        key={r.id}
                        className={`hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors ${
                          isSelected
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/40'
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
                            className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className="px-2.5 py-3 text-center text-slate-400 font-mono border-r border-slate-100 dark:border-slate-800">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">
                          {r.poNumber}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.buyer}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.styleNumber}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.season}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.factoryUnit}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">
                          {r.orderQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          ${r.fobPrice.toFixed(2)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">
                          ${r.orderValue.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.shipDate || '-'}
                        </td>
                        <td className={`px-3 py-3 text-right font-mono border-r border-slate-100 dark:border-slate-800 ${daysCls}`}>
                          {r.deliveryHealth === 'SHIPPED'
                            ? 'Shipped'
                            : r.daysToShip === null
                              ? '-'
                              : r.daysToShip < 0
                                ? `${r.daysToShip}d`
                                : `${r.daysToShip}d`}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${stageCls}`}
                          >
                            {r.stageStatus}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {r.progressPercent}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.cuttingActual.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-blue-600 dark:text-blue-400 border-r border-slate-100 dark:border-slate-800">
                          {r.sewingComplete.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.washApplicable ? r.washReceived.toLocaleString() : 'N/A'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.finishingQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.packedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.inspectedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">
                          {r.shippedQty.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-orange-600 dark:text-orange-400 border-r border-slate-100 dark:border-slate-800">
                          {r.balanceToShip.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                          {r.bomProgressPercent}%
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {r.merchandiser}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {processedRecords.length > 0 && (
                <tfoot className="bg-emerald-50/80 dark:bg-slate-800 font-bold border-t-2 border-slate-300 dark:border-slate-700 text-xs">
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-3.5 text-center uppercase tracking-wider text-slate-800 dark:text-white border-r border-slate-200 dark:border-slate-700"
                    >
                      Grand Total ({processedRecords.length} Orders)
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                      {totals.orderQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 border-r border-slate-200 dark:border-slate-700" />
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-700 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      ${totals.orderValue.toLocaleString()}
                    </td>
                    <td colSpan={3} className="px-3 py-3.5 border-r border-slate-200 dark:border-slate-700" />
                    <td className="px-3 py-3.5 text-right font-mono text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                      {totals.avgProgress}%
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                      {totals.cuttingActual.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-blue-600 dark:text-blue-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.sewingComplete.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 border-r border-slate-200 dark:border-slate-700" />
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                      {totals.finishingQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                      {totals.packedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                      {totals.inspectedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-emerald-600 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.shippedQty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-orange-600 dark:text-orange-400 border-r border-slate-200 dark:border-slate-700">
                      {totals.balanceToShip.toLocaleString()}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      <OrderStatusExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        allRecords={processedRecords}
        selectedRecords={selectedRecordsList}
      />
    </div>
  );
}
