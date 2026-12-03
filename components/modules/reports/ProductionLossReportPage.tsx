'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  TrendingDown,
  AlertOctagon,
  DollarSign,
  Flame,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useLiveReportDatasets,
  buildProductionLossRows,
  ProductionLossRow,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './advanced-reports-sync';

interface ProductionLossReportPageProps {
  onBack: () => void;
}

type SortKey = 'date' | 'totalLossQty' | 'targetShortfallQty' | 'rejectLossQty' | 'lossPercent' | 'estimatedLossUsd';

export function ProductionLossReportPage({ onBack }: ProductionLossReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { datasets, isSyncing, lastSyncTime, refreshFromServer } = useLiveReportDatasets(onBack);

  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [buyerFilter, setBuyerFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('totalLossQty');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const allRows = useMemo(
    () =>
      buildProductionLossRows(
        datasets.productionOrders,
        datasets.buyerOrders,
        datasets.managedLines
      ),
    [datasets.productionOrders, datasets.buyerOrders, datasets.managedLines]
  );

  const sections = useMemo(() => Array.from(new Set(allRows.map((r) => r.section).filter(Boolean))).sort(), [allRows]);
  const buyers = useMemo(() => Array.from(new Set(allRows.map((r) => r.buyer).filter((b) => b && b !== '-'))).sort(), [allRows]);

  const applyPreset = (p: 'all' | 'today' | 'yesterday' | 'week' | 'month') => {
    setDatePreset(p);
    const now = new Date();
    const fmt = (d: Date) => d.toISOString().split('T')[0];
    if (p === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (p === 'today') {
      setDateFrom(fmt(now));
      setDateTo(fmt(now));
    } else if (p === 'yesterday') {
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      setDateFrom(fmt(y));
      setDateTo(fmt(y));
    } else if (p === 'week') {
      const w = new Date(now);
      w.setDate(now.getDate() - 6);
      setDateFrom(fmt(w));
      setDateTo(fmt(now));
    } else if (p === 'month') {
      const m = new Date(now.getFullYear(), now.getMonth(), 1);
      setDateFrom(fmt(m));
      setDateTo(fmt(now));
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows
      .filter((r) => {
        if (dateFrom && r.date < dateFrom) return false;
        if (dateTo && r.date > dateTo) return false;
        if (sectionFilter !== 'ALL' && r.section !== sectionFilter) return false;
        if (buyerFilter !== 'ALL' && r.buyer !== buyerFilter) return false;
        if (severityFilter !== 'ALL' && r.severity !== severityFilter) return false;
        if (q) {
          const hay = `${r.date} ${r.line} ${r.section} ${r.buyer} ${r.poNumber} ${r.style} ${r.primaryCause}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc'
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
  }, [allRows, dateFrom, dateTo, sectionFilter, buyerFilter, severityFilter, searchQuery, sortKey, sortDir]);

  const kpis = useMemo(() => {
    const totalLoss = filteredRows.reduce((s, r) => s + r.totalLossQty, 0);
    const totalShortfall = filteredRows.reduce((s, r) => s + r.targetShortfallQty, 0);
    const totalRejects = filteredRows.reduce((s, r) => s + r.rejectLossQty, 0);
    const totalUsd = filteredRows.reduce((s, r) => s + r.estimatedLossUsd, 0);
    const avgLossPct =
      filteredRows.length > 0
        ? Number((filteredRows.reduce((s, r) => s + r.lossPercent, 0) / filteredRows.length).toFixed(1))
        : 0;
    return { totalLoss, totalShortfall, totalRejects, totalUsd, avgLossPct };
  }, [filteredRows]);

  const topLossLines = useMemo(() => {
    const map = new Map<string, { line: string; loss: number; shortfall: number; rejects: number }>();
    filteredRows.forEach((r) => {
      const cur = map.get(r.line) || { line: r.line, loss: 0, shortfall: 0, rejects: 0 };
      cur.loss += r.totalLossQty;
      cur.shortfall += r.targetShortfallQty;
      cur.rejects += r.rejectLossQty;
      map.set(r.line, cur);
    });
    const list = Array.from(map.values())
      .filter((x) => x.loss > 0)
      .sort((a, b) => b.loss - a.loss)
      .slice(0, 5);
    const max = list[0]?.loss || 1;
    return list.map((x) => ({ ...x, pct: Math.round((x.loss / max) * 100) }));
  }, [filteredRows]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'PRODUCTION LOSS ANALYSIS REPORT',
      docCode: 'RPT-LOSS-02',
      department: 'Production Control & Quality Engineering',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Records',
      kpis: [
        { label: 'Total Output Loss', value: `${kpis.totalLoss.toLocaleString()} pcs`, color: '#dc2626' },
        { label: 'Target Shortfall', value: `${kpis.totalShortfall.toLocaleString()} pcs`, color: '#d97706' },
        { label: 'Scrap Reject Loss', value: `${kpis.totalRejects.toLocaleString()} pcs`, color: '#be123c' },
        { label: 'Est. Financial Impact', value: `$${kpis.totalUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}`, color: '#7c3aed' },
        { label: 'Avg Loss Rate', value: `${kpis.avgLossPct}%`, color: '#0f172a' },
      ],
      columns: [
        { label: 'Date' },
        { label: 'Line / Section' },
        { label: 'Buyer & PO' },
        { label: 'Target', align: 'right' },
        { label: 'Actual', align: 'right' },
        { label: 'Shortfall', align: 'right' },
        { label: 'Rejects', align: 'right' },
        { label: 'Total Loss', align: 'right' },
        { label: 'Loss %', align: 'right' },
        { label: 'Est. Loss $', align: 'right' },
        { label: 'Peak Loss Hr', align: 'center' },
        { label: 'Primary Cause' },
      ],
      rows: filteredRows.map((r) => [
        r.date,
        `${r.line} (${r.section})`,
        `${r.buyer} • ${r.poNumber}`,
        r.targetQty.toLocaleString(),
        r.actualQty.toLocaleString(),
        r.targetShortfallQty.toLocaleString(),
        r.rejectLossQty.toLocaleString(),
        r.totalLossQty.toLocaleString(),
        `${r.lossPercent}%`,
        r.estimatedLossUsd > 0 ? `$${r.estimatedLossUsd.toLocaleString()}` : '-',
        r.peakLossHour,
        r.primaryCause,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Production_Loss_Analysis_Report',
      sheetTitle: 'Production Loss Analysis Report (Live Sync)',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Records',
      columns: [
        'Date',
        'Unit',
        'Section',
        'Line',
        'Buyer',
        'PO Number',
        'Style',
        'Target Qty',
        'Actual Qty',
        'Target Shortfall',
        'Reject Loss',
        'Total Loss Qty',
        'Loss %',
        'Est. Financial Loss (USD)',
        'Peak Loss Hour',
        'Primary Root Cause',
        'Severity',
      ],
      rows: filteredRows.map((r) => [
        r.date,
        r.unit,
        r.section,
        r.line,
        r.buyer,
        r.poNumber,
        r.style,
        r.targetQty,
        r.actualQty,
        r.targetShortfallQty,
        r.rejectLossQty,
        r.totalLossQty,
        r.lossPercent,
        r.estimatedLossUsd,
        r.peakLossHour,
        r.primaryCause,
        r.severity,
      ]),
    });
  };

  const severityBadge = (sev: ProductionLossRow['severity']) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      case 'HIGH':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300 border-orange-200 dark:border-orange-800';
      case 'MODERATE':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      default:
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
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
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Production Loss Analysis Report
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync {lastSyncTime ? `• ${lastSyncTime}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Target shortfall, scrap rejects, peak loss hours, root-cause drivers &amp; estimated FOB financial impact
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={refreshFromServer}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs cursor-pointer"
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
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/40 dark:to-slate-900 border border-rose-200/70 dark:border-rose-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Total Production Loss</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-700 dark:text-rose-400 mt-1">
            {kpis.totalLoss.toLocaleString()} <span className="text-xs font-bold">pcs</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Shortfall + Rejects</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-slate-900 border border-amber-200/70 dark:border-amber-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Target Shortfall</span>
            <Flame className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-700 dark:text-amber-400 mt-1">
            {kpis.totalShortfall.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Unachieved hourly target pcs</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Scrap Reject Loss</span>
            <AlertOctagon className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {kpis.totalRejects.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Non-recoverable rejects</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-50 to-white dark:from-purple-950/30 dark:to-slate-900 border border-purple-200/70 dark:border-purple-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Est. Financial Loss</span>
            <DollarSign className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black font-mono text-purple-700 dark:text-purple-400 mt-1">
            ${kpis.totalUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Synced from Buyer Order FOB</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Avg Loss Rate</span>
            <TrendingDown className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {kpis.avgLossPct}%
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Across {filteredRows.length} runs</div>
        </div>
      </div>

      {/* Top Loss Lines Visual */}
      {topLossLines.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Highest Production Loss Lines (Shortfall + Rejects)
          </h3>
          <div className="space-y-2">
            {topLossLines.map((ln) => (
              <div key={ln.line} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-100">{ln.line}</span>
                  <span className="font-mono font-bold text-rose-600">
                    {ln.loss.toLocaleString()} pcs{' '}
                    <span className="text-[10px] text-slate-400 font-normal">
                      (Shortfall: {ln.shortfall.toLocaleString()} • Rejects: {ln.rejects.toLocaleString()})
                    </span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-600"
                    style={{ width: `${ln.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 flex-wrap">
            {(['all', 'today', 'yesterday', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                  datePreset === p
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p === 'all' ? 'All Dates' : p === 'week' ? 'Last 7 Days' : p === 'month' ? 'This Month' : p}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setDatePreset('all');
              }}
              className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setDatePreset('all');
              }}
              className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search line, PO#, buyer, root cause..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <option value="ALL">All Sections</option>
            {sections.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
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
          <div className="flex items-center gap-1.5">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical (≥25%)</option>
              <option value="HIGH">High (15-24%)</option>
              <option value="MODERATE">Moderate (5-14%)</option>
              <option value="LOW">Low (&lt;5%)</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                applyPreset('all');
                setSectionFilter('ALL');
                setBuyerFilter('ALL');
                setSeverityFilter('ALL');
              }}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 cursor-pointer"
              title="Reset Filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('date')}>
                  <span className="inline-flex items-center gap-1">Date <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3">Line &amp; Section</th>
                <th className="py-2.5 px-3">Buyer / PO</th>
                <th className="py-2.5 px-3 text-right">Target / Actual</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('targetShortfallQty')}>
                  <span className="inline-flex items-center gap-1">Shortfall <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('rejectLossQty')}>
                  <span className="inline-flex items-center gap-1">Rejects <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('totalLossQty')}>
                  <span className="inline-flex items-center gap-1">Total Loss <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('lossPercent')}>
                  <span className="inline-flex items-center gap-1">Loss % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('estimatedLossUsd')}>
                  <span className="inline-flex items-center gap-1">Est. USD <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center">Peak Loss Hr</th>
                <th className="py-2.5 px-3">Primary Driver</th>
                <th className="py-2.5 px-3 text-center">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400">
                    No production loss records match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {r.date}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{r.line}</div>
                      <div className="text-[10px] text-slate-500">{r.section}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{r.buyer}</div>
                      <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400">{r.poNumber}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                      {r.targetQty.toLocaleString()} / <strong className="text-slate-900 dark:text-white">{r.actualQty.toLocaleString()}</strong>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600">
                      {r.targetShortfallQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                      {r.rejectLossQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-extrabold text-rose-700 dark:text-rose-400">
                      {r.totalLossQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {r.lossPercent}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-purple-700 dark:text-purple-400">
                      {r.estimatedLossUsd > 0 ? `$${r.estimatedLossUsd.toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {r.peakLossHour}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-700 dark:text-slate-300 max-w-[200px] truncate" title={r.primaryCause}>
                      {r.primaryCause}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${severityBadge(r.severity)}`}>
                        {r.severity}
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
