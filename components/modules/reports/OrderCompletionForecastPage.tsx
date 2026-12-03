'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Package,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useLiveReportDatasets,
  buildOrderCompletionForecastRows,
  OrderCompletionForecastRow,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './advanced-reports-sync';

interface OrderCompletionForecastPageProps {
  onBack: () => void;
}

type SortKey = 'shipDate' | 'orderQuantity' | 'remainingQty' | 'completionPercent' | 'dailyRunRate' | 'scheduleVarianceDays';

export function OrderCompletionForecastPage({ onBack }: OrderCompletionForecastPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { datasets, isSyncing, lastSyncTime, refreshFromServer } = useLiveReportDatasets(onBack);

  const [searchQuery, setSearchQuery] = useState('');
  const [buyerFilter, setBuyerFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [hideCompleted, setHideCompleted] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('shipDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const allRows = useMemo(
    () =>
      buildOrderCompletionForecastRows(
        datasets.buyerOrders,
        datasets.productionOrders,
        datasets.inspections
      ),
    [datasets.buyerOrders, datasets.productionOrders, datasets.inspections]
  );

  const buyers = useMemo(() => Array.from(new Set(allRows.map((r) => r.buyerName).filter((b) => b && b !== '-'))).sort(), [allRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows
      .filter((r) => {
        if (hideCompleted && r.forecastStatus === 'COMPLETED') return false;
        if (buyerFilter !== 'ALL' && r.buyerName !== buyerFilter) return false;
        if (statusFilter !== 'ALL' && r.forecastStatus !== statusFilter) return false;
        if (q) {
          const hay = `${r.poNumber} ${r.buyerName} ${r.styleNumber} ${r.styleDescription} ${r.currentStage}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (av === null && bv === null) return 0;
        if (av === null) return 1;
        if (bv === null) return -1;
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc'
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
  }, [allRows, hideCompleted, buyerFilter, statusFilter, searchQuery, sortKey, sortDir]);

  const kpis = useMemo(() => {
    const totalPos = filteredRows.length;
    const onTrackCount = filteredRows.filter(
      (r) => r.forecastStatus === 'ON_TRACK' || r.forecastStatus === 'COMPLETED'
    ).length;
    const delayedOrRisk = filteredRows.filter(
      (r) => r.forecastStatus === 'DELAYED' || r.forecastStatus === 'AT_RISK'
    ).length;
    const totalRemaining = filteredRows.reduce((s, r) => s + r.remainingQty, 0);
    const activeRunRates = filteredRows.filter((r) => r.dailyRunRate > 0);
    const avgDailyRate =
      activeRunRates.length > 0
        ? Math.round(activeRunRates.reduce((s, r) => s + r.dailyRunRate, 0) / activeRunRates.length)
        : 0;
    return { totalPos, onTrackCount, delayedOrRisk, totalRemaining, avgDailyRate };
  }, [filteredRows]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'shipDate' ? 'asc' : 'desc');
    }
  };

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'ORDER COMPLETION FORECAST REPORT',
      docCode: 'RPT-FCST-03',
      department: 'Production Planning & Merchandising Control',
      scopeLabel: hideCompleted ? 'Active Unshipped POs Only' : 'All Buyer Orders',
      kpis: [
        { label: 'POs Forecasted', value: String(kpis.totalPos), color: '#2563eb' },
        { label: 'On Track / Complete', value: String(kpis.onTrackCount), color: '#059669' },
        { label: 'At Risk / Delayed', value: String(kpis.delayedOrRisk), color: '#dc2626' },
        { label: 'Remaining Balance', value: `${kpis.totalRemaining.toLocaleString()} pcs`, color: '#d97706' },
        { label: 'Avg Run Rate', value: `${kpis.avgDailyRate.toLocaleString()} pcs/day`, color: '#4f46e5' },
      ],
      columns: [
        { label: 'PO #' },
        { label: 'Buyer & Style' },
        { label: 'Stage' },
        { label: 'Order Qty', align: 'right' },
        { label: 'Completed', align: 'right' },
        { label: 'Remaining', align: 'right' },
        { label: 'Progress', align: 'right' },
        { label: 'Run Rate/Day', align: 'right' },
        { label: 'Projected Finish', align: 'center' },
        { label: 'Ship Date', align: 'center' },
        { label: 'Buffer', align: 'center' },
        { label: 'Forecast', align: 'center' },
      ],
      rows: filteredRows.map((r) => [
        r.poNumber,
        `${r.buyerName} (${r.styleNumber})`,
        r.currentStage.replace(/_/g, ' '),
        r.orderQuantity.toLocaleString(),
        r.completedQty.toLocaleString(),
        r.remainingQty.toLocaleString(),
        `${r.completionPercent}%`,
        r.dailyRunRate > 0 ? r.dailyRunRate.toLocaleString() : '—',
        r.projectedCompletionDate,
        r.shipDate,
        r.scheduleVarianceDays !== null
          ? `${r.scheduleVarianceDays >= 0 ? '+' : ''}${r.scheduleVarianceDays}d`
          : '—',
        r.forecastStatus.replace(/_/g, ' '),
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Order_Completion_Forecast_Report',
      sheetTitle: 'Order Completion Forecast Report (Live Sync)',
      scopeLabel: hideCompleted ? 'Active Unshipped POs Only' : 'All Buyer Orders',
      columns: [
        'PO Number',
        'Buyer',
        'Style Number',
        'Current Stage',
        'Order Qty',
        'Completed Qty',
        'Remaining Qty',
        'Completion %',
        'Daily Run Rate (pcs/day)',
        'Days Needed',
        'Projected Completion Date',
        'Ex-Factory Ship Date',
        'Schedule Buffer (Days)',
        'Forecast Status',
        'Contract FOB Value (USD)',
      ],
      rows: filteredRows.map((r) => [
        r.poNumber,
        r.buyerName,
        r.styleNumber,
        r.currentStage,
        r.orderQuantity,
        r.completedQty,
        r.remainingQty,
        r.completionPercent,
        r.dailyRunRate,
        r.daysNeeded ?? '',
        r.projectedCompletionDate,
        r.shipDate,
        r.scheduleVarianceDays ?? '',
        r.forecastStatus,
        r.fobValue,
      ]),
    });
  };

  const statusBadge = (st: OrderCompletionForecastRow['forecastStatus']) => {
    switch (st) {
      case 'COMPLETED':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'ON_TRACK':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'AT_RISK':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'DELAYED':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-5 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Order Completion Forecast Report
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync {lastSyncTime ? `• ${lastSyncTime}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Predictive PO finish dates computed live from active production run-rates vs contracted Ex-Factory ship dates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={refreshFromServer}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync Live</span>
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/40 dark:to-slate-900 border border-indigo-200/70 dark:border-indigo-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>POs Tracked</span>
            <Package className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black font-mono text-indigo-700 dark:text-indigo-400 mt-1">
            {kpis.totalPos}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Synced from Buyer Orders</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-slate-900 border border-emerald-200/70 dark:border-emerald-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>On Track / Ready</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {kpis.onTrackCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Projected before ship date</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-slate-900 border border-rose-200/70 dark:border-rose-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>At Risk / Delayed</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
            {kpis.delayedOrRisk}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Need overtime or line boost</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Remaining Balance</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {kpis.totalRemaining.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Pending pcs to complete</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Avg Daily Run Rate</span>
            <CalendarClock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black font-mono text-blue-700 dark:text-blue-400 mt-1">
            {kpis.avgDailyRate.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">pcs/day per active PO</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs items-center">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PO#, buyer, style, stage..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>

        <select
          value={buyerFilter}
          onChange={(e) => setBuyerFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Buyers</option>
          {buyers.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Forecast Statuses</option>
          <option value="DELAYED">Delayed</option>
          <option value="AT_RISK">At Risk (≤3d buffer)</option>
          <option value="ON_TRACK">On Track</option>
          <option value="NO_OUTPUT">No Output Yet</option>
          <option value="COMPLETED">Completed / Ready</option>
        </select>

        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
              className="rounded text-indigo-600"
            />
            <span>Active Only</span>
          </label>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setBuyerFilter('ALL');
              setStatusFilter('ALL');
              setHideCompleted(false);
            }}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 cursor-pointer"
            title="Reset Filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                <th className="py-2.5 px-3">PO # &amp; Buyer</th>
                <th className="py-2.5 px-3">Style &amp; Stage</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('orderQuantity')}>
                  <span className="inline-flex items-center gap-1">Order Qty <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('remainingQty')}>
                  <span className="inline-flex items-center gap-1">Remaining <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('completionPercent')}>
                  <span className="inline-flex items-center gap-1">Completion <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('dailyRunRate')}>
                  <span className="inline-flex items-center gap-1">Run Rate <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center">Projected Finish</th>
                <th className="py-2.5 px-3 text-center cursor-pointer" onClick={() => toggleSort('shipDate')}>
                  <span className="inline-flex items-center gap-1">Ship Date <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center cursor-pointer" onClick={() => toggleSort('scheduleVarianceDays')}>
                  <span className="inline-flex items-center gap-1">Buffer <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center">Forecast</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No buyer orders match your forecast filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-bold text-blue-600 dark:text-blue-400">{r.poNumber}</div>
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{r.buyerName}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">{r.styleNumber}</div>
                      <div className="text-[10px] text-slate-500">{r.currentStage.replace(/_/g, ' ')}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {r.orderQuantity.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700 dark:text-amber-400">
                      {r.remainingQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 min-w-[130px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              r.completionPercent >= 100
                                ? 'bg-emerald-500'
                                : r.forecastStatus === 'DELAYED'
                                ? 'bg-rose-500'
                                : 'bg-blue-500'
                            }`}
                            style={{ width: `${Math.min(100, r.completionPercent)}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-slate-900 dark:text-white w-11 text-right">
                          {r.completionPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {r.dailyRunRate > 0 ? `${r.dailyRunRate.toLocaleString()}/d` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                      {r.projectedCompletionDate}
                      {r.daysNeeded !== null && r.daysNeeded > 0 && (
                        <div className="text-[10px] text-slate-400 font-normal">({r.daysNeeded}d left)</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {r.shipDate}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-center font-mono font-extrabold ${
                        r.scheduleVarianceDays === null
                          ? 'text-slate-400'
                          : r.scheduleVarianceDays >= 4
                          ? 'text-emerald-600'
                          : r.scheduleVarianceDays >= 0
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {r.scheduleVarianceDays !== null
                        ? `${r.scheduleVarianceDays >= 0 ? '+' : ''}${r.scheduleVarianceDays}d`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(r.forecastStatus)}`}>
                        {r.forecastStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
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
