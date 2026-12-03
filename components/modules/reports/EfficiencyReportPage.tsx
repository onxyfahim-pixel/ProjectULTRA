'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  Gauge,
  Target,
  TrendingUp,
  AlertTriangle,
  Award,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useLiveReportDatasets,
  buildEfficiencyReportRows,
  EfficiencyReportRow,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './advanced-reports-sync';

interface EfficiencyReportPageProps {
  onBack: () => void;
}

type SortKey = 'date' | 'line' | 'targetQty' | 'actualQty' | 'varianceQty' | 'efficiencyPercent' | 'outputPerHour';

export function EfficiencyReportPage({ onBack }: EfficiencyReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { datasets, isSyncing, lastSyncTime, refreshFromServer } = useLiveReportDatasets(onBack);

  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [lineFilter, setLineFilter] = useState('ALL');
  const [buyerFilter, setBuyerFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('efficiencyPercent');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const allRows = useMemo(
    () => buildEfficiencyReportRows(datasets.productionOrders, datasets.managedLines),
    [datasets.productionOrders, datasets.managedLines]
  );

  const sections = useMemo(() => Array.from(new Set(allRows.map((r) => r.section).filter(Boolean))).sort(), [allRows]);
  const lines = useMemo(() => Array.from(new Set(allRows.map((r) => r.line).filter(Boolean))).sort(), [allRows]);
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
        if (lineFilter !== 'ALL' && r.line !== lineFilter) return false;
        if (buyerFilter !== 'ALL' && r.buyer !== buyerFilter) return false;
        if (tierFilter !== 'ALL' && r.tier !== tierFilter) return false;
        if (q) {
          const hay = `${r.date} ${r.line} ${r.section} ${r.buyer} ${r.poNumber} ${r.style} ${r.unit}`.toLowerCase();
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
  }, [allRows, dateFrom, dateTo, sectionFilter, lineFilter, buyerFilter, tierFilter, searchQuery, sortKey, sortDir]);

  const kpis = useMemo(() => {
    const totalTarget = filteredRows.reduce((s, r) => s + r.targetQty, 0);
    const totalActual = filteredRows.reduce((s, r) => s + r.actualQty, 0);
    const avgEfficiency =
      filteredRows.length > 0
        ? Number((filteredRows.reduce((s, r) => s + r.efficiencyPercent, 0) / filteredRows.length).toFixed(1))
        : 0;
    const weightedAchievement =
      totalTarget > 0 ? Number(((totalActual / totalTarget) * 100).toFixed(1)) : 0;
    const belowTargetCount = filteredRows.filter((r) => r.efficiencyPercent < 80).length;
    const topLine = [...filteredRows].sort((a, b) => b.efficiencyPercent - a.efficiencyPercent)[0];
    return { totalTarget, totalActual, avgEfficiency, weightedAchievement, belowTargetCount, topLine };
  }, [filteredRows]);

  // Line-wise average efficiency summary bar
  const lineSummary = useMemo(() => {
    const map = new Map<string, { line: string; target: number; actual: number; effSum: number; count: number }>();
    filteredRows.forEach((r) => {
      const cur = map.get(r.line) || { line: r.line, target: 0, actual: 0, effSum: 0, count: 0 };
      cur.target += r.targetQty;
      cur.actual += r.actualQty;
      cur.effSum += r.efficiencyPercent;
      cur.count += 1;
      map.set(r.line, cur);
    });
    return Array.from(map.values())
      .map((x) => ({ ...x, avgEff: Number((x.effSum / x.count).toFixed(1)) }))
      .sort((a, b) => b.avgEff - a.avgEff)
      .slice(0, 6);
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
      title: 'PRODUCTION EFFICIENCY ANALYSIS REPORT',
      docCode: 'RPT-EFF-01',
      department: 'Industrial Engineering & Production Planning',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Records',
      kpis: [
        { label: 'Avg Line Efficiency', value: `${kpis.avgEfficiency}%`, color: '#2563eb' },
        { label: 'Target Achievement', value: `${kpis.weightedAchievement}%`, color: '#059669' },
        { label: 'Total Output', value: `${kpis.totalActual.toLocaleString()} pcs`, color: '#0f172a' },
        { label: 'Total Target', value: `${kpis.totalTarget.toLocaleString()} pcs`, color: '#475569' },
        { label: 'Below 80% Eff', value: `${kpis.belowTargetCount} Runs`, color: '#dc2626' },
      ],
      columns: [
        { label: 'Date' },
        { label: 'Section / Line' },
        { label: 'Buyer & PO' },
        { label: 'Style' },
        { label: 'Hrs', align: 'center' },
        { label: 'Manpower', align: 'center' },
        { label: 'Target', align: 'right' },
        { label: 'Actual', align: 'right' },
        { label: 'Variance', align: 'right' },
        { label: 'Eff %', align: 'right' },
        { label: 'Out/Hr', align: 'right' },
        { label: 'Tier', align: 'center' },
      ],
      rows: filteredRows.map((r) => [
        r.date,
        `${r.section} — ${r.line}`,
        `${r.buyer} (${r.poNumber})`,
        r.style,
        r.workingHours,
        r.manpower || '-',
        r.targetQty.toLocaleString(),
        r.actualQty.toLocaleString(),
        `${r.varianceQty >= 0 ? '+' : ''}${r.varianceQty.toLocaleString()}`,
        `${r.efficiencyPercent}%`,
        r.outputPerHour,
        r.tier.replace(/_/g, ' '),
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Efficiency_Report',
      sheetTitle: 'Production Line Efficiency Report (Live Sync)',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Records',
      columns: [
        'Date',
        'Unit',
        'Section',
        'Line',
        'Buyer',
        'PO Number',
        'Style',
        'Working Hours',
        'Manpower',
        'Target Qty',
        'Actual Qty',
        'Variance',
        'Efficiency %',
        'Output/Hr',
        'DHU %',
        'Tier',
      ],
      rows: filteredRows.map((r) => [
        r.date,
        r.unit,
        r.section,
        r.line,
        r.buyer,
        r.poNumber,
        r.style,
        r.workingHours,
        r.manpower,
        r.targetQty,
        r.actualQty,
        r.varianceQty,
        r.efficiencyPercent,
        r.outputPerHour,
        r.dhuRate,
        r.tier,
      ]),
    });
  };

  const tierBadge = (tier: EfficiencyReportRow['tier']) => {
    switch (tier) {
      case 'EXCEEDING':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'ON_TARGET':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'BELOW_TARGET':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      default:
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-5 animate-in fade-in duration-200">
      {/* Top Header */}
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
                Efficiency Report
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync {lastSyncTime ? `• ${lastSyncTime}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Real-time line &amp; section efficiency, target achievement, manpower productivity, and hourly output pace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={refreshFromServer}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync Live</span>
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-blue-50 to-white dark:from-blue-950/40 dark:to-slate-900 border border-blue-200/70 dark:border-blue-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Avg Line Efficiency</span>
            <Gauge className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black font-mono text-blue-700 dark:text-blue-400 mt-1">
            {kpis.avgEfficiency}%
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">{filteredRows.length} production runs</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/40 dark:to-slate-900 border border-emerald-200/70 dark:border-emerald-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Target Achievement</span>
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {kpis.weightedAchievement}%
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {kpis.totalActual.toLocaleString()} / {kpis.totalTarget.toLocaleString()} pcs
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Total Actual Output</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {kpis.totalActual.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Variance: {kpis.totalActual - kpis.totalTarget >= 0 ? '+' : ''}
            {(kpis.totalActual - kpis.totalTarget).toLocaleString()} pcs
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Top Performing Line</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-1.5 truncate">
            {kpis.topLine ? kpis.topLine.line : '—'}
          </div>
          <div className="text-[11px] font-mono font-bold text-emerald-600 mt-0.5">
            {kpis.topLine ? `${kpis.topLine.efficiencyPercent}% Efficiency` : 'No data yet'}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-slate-900 border border-rose-200/70 dark:border-rose-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Runs Below 80%</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
            {kpis.belowTargetCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Require IE line balancing</div>
        </div>
      </div>

      {/* Line Efficiency Leaderboard Bar */}
      {lineSummary.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Line Efficiency Comparison (Top Active Lines)
            </h3>
            <span className="text-[11px] text-slate-400">Benchmark: 80% Target</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {lineSummary.map((ln) => (
              <div key={ln.line} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{ln.line}</span>
                  <span
                    className={`font-mono font-extrabold ${
                      ln.avgEff >= 85 ? 'text-emerald-600' : ln.avgEff >= 75 ? 'text-blue-600' : 'text-rose-600'
                    }`}
                  >
                    {ln.avgEff}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      ln.avgEff >= 85 ? 'bg-emerald-500' : ln.avgEff >= 75 ? 'bg-blue-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, ln.avgEff)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span>Out: {ln.actual.toLocaleString()} pcs</span>
                  <span>Tgt: {ln.target.toLocaleString()} pcs</span>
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
                className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer transition-colors ${
                  datePreset === p
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search line, PO#, style, buyer..."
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
            value={lineFilter}
            onChange={(e) => setLineFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <option value="ALL">All Lines</option>
            {lines.map((l) => (
              <option key={l} value={l}>{l}</option>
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
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="ALL">All Tiers</option>
              <option value="EXCEEDING">Exceeding (≥90%)</option>
              <option value="ON_TARGET">On Target (80-89%)</option>
              <option value="BELOW_TARGET">Below (65-79%)</option>
              <option value="CRITICAL">Critical (&lt;65%)</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                applyPreset('all');
                setSectionFilter('ALL');
                setLineFilter('ALL');
                setBuyerFilter('ALL');
                setTierFilter('ALL');
              }}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 cursor-pointer"
              title="Reset Filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('date')}>
                  <span className="inline-flex items-center gap-1">Date <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('line')}>
                  <span className="inline-flex items-center gap-1">Section &amp; Line <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3">Buyer / PO / Style</th>
                <th className="py-2.5 px-3 text-center">Hrs / MP</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('targetQty')}>
                  <span className="inline-flex items-center gap-1">Target <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('actualQty')}>
                  <span className="inline-flex items-center gap-1">Actual <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('varianceQty')}>
                  <span className="inline-flex items-center gap-1">Variance <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('outputPerHour')}>
                  <span className="inline-flex items-center gap-1">Out/Hr <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('efficiencyPercent')}>
                  <span className="inline-flex items-center gap-1">Efficiency % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No production efficiency records match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {r.date}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{r.line}</div>
                      <div className="text-[10px] text-slate-500">{r.section} • {r.unit}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{r.buyer}</div>
                      <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400">
                        {r.poNumber} • {r.style}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300">
                      {r.workingHours}h / {r.manpower || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-600 dark:text-slate-300">
                      {r.targetQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {r.actualQty.toLocaleString()}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold ${
                        r.varianceQty >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {r.varianceQty >= 0 ? '+' : ''}
                      {r.varianceQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {r.outputPerHour}
                    </td>
                    <td className="py-2.5 px-3 min-w-[130px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              r.efficiencyPercent >= 90
                                ? 'bg-emerald-500'
                                : r.efficiencyPercent >= 80
                                ? 'bg-blue-500'
                                : r.efficiencyPercent >= 65
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, r.efficiencyPercent)}%` }}
                          />
                        </div>
                        <span className="font-mono font-extrabold text-slate-900 dark:text-white w-11 text-right">
                          {r.efficiencyPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierBadge(r.tier)}`}>
                        {r.tier.replace(/_/g, ' ')}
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
