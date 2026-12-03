'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  Award,
  Trophy,
  ShieldCheck,
  AlertTriangle,
  Building2,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useLiveReportDatasets,
  buildBuyerQualityScorecardRows,
  BuyerQualityScorecardRow,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './advanced-reports-sync';

interface BuyerQualityScorecardPageProps {
  onBack: () => void;
}

type SortKey = 'compositeScore' | 'totalOrderQty' | 'avgDhu' | 'avgRft' | 'avgEfficiency' | 'finalPassRate';

export function BuyerQualityScorecardPage({ onBack }: BuyerQualityScorecardPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { datasets, isSyncing, lastSyncTime, refreshFromServer } = useLiveReportDatasets(onBack);

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('compositeScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const allRows = useMemo(
    () =>
      buildBuyerQualityScorecardRows(
        datasets.buyerOrders,
        datasets.productionOrders,
        datasets.inspections,
        dateFrom || undefined,
        dateTo || undefined
      ),
    [datasets.buyerOrders, datasets.productionOrders, datasets.inspections, dateFrom, dateTo]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows
      .filter((r) => {
        if (gradeFilter !== 'ALL' && r.grade !== gradeFilter) return false;
        if (q) {
          const hay = `${r.buyer} ${r.grade} ${r.topDefect}`.toLowerCase();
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
        return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
      });
  }, [allRows, gradeFilter, searchQuery, sortKey, sortDir]);

  const kpis = useMemo(() => {
    const totalBuyers = filteredRows.length;
    const avgScore =
      totalBuyers > 0
        ? Number((filteredRows.reduce((s, r) => s + r.compositeScore, 0) / totalBuyers).toFixed(1))
        : 0;
    const totalAudits = filteredRows.reduce((s, r) => s + r.totalFinalAudits, 0);
    const passedAudits = filteredRows.reduce((s, r) => s + r.passedFinalAudits, 0);
    const overallFinalPass =
      totalAudits > 0 ? Number(((passedAudits / totalAudits) * 100).toFixed(1)) : null;
    const topBuyer = [...filteredRows].sort((a, b) => b.compositeScore - a.compositeScore)[0];
    const attentionCount = filteredRows.filter((r) => r.grade === 'C' || r.grade === 'D').length;
    return { totalBuyers, avgScore, overallFinalPass, totalAudits, passedAudits, topBuyer, attentionCount };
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
      title: 'BUYER-WISE QUALITY SCORECARD REPORT',
      docCode: 'RPT-BQS-05',
      department: 'Executive Quality Assurance & Buyer Relations',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Buyer Accounts',
      kpis: [
        { label: 'Active Buyers', value: String(kpis.totalBuyers), color: '#2563eb' },
        { label: 'Factory Avg Score', value: `${kpis.avgScore}/100`, color: '#7c3aed' },
        { label: 'Final Audit Pass %', value: kpis.overallFinalPass !== null ? `${kpis.overallFinalPass}%` : '—', color: '#059669' },
        { label: 'Top Buyer Account', value: kpis.topBuyer ? `${kpis.topBuyer.buyer} (${kpis.topBuyer.grade})` : '—', color: '#d97706' },
        { label: 'Needs Attention (C/D)', value: String(kpis.attentionCount), color: '#dc2626' },
      ],
      columns: [
        { label: 'Buyer' },
        { label: 'POs / Qty', align: 'right' },
        { label: 'Produced', align: 'right' },
        { label: 'Avg DHU %', align: 'right' },
        { label: 'Avg RFT %', align: 'right' },
        { label: 'Reject %', align: 'right' },
        { label: 'Eff %', align: 'right' },
        { label: 'FRI Pass %', align: 'right' },
        { label: 'Top Defect' },
        { label: 'Score', align: 'right' },
        { label: 'Grade', align: 'center' },
      ],
      rows: filteredRows.map((r) => [
        r.buyer,
        `${r.totalOrders} (${r.totalOrderQty.toLocaleString()})`,
        r.totalProducedQty.toLocaleString(),
        `${r.avgDhu}%`,
        `${r.avgRft}%`,
        `${r.rejectPercent}%`,
        r.avgEfficiency > 0 ? `${r.avgEfficiency}%` : '—',
        r.finalPassRate !== null ? `${r.finalPassRate}% (${r.passedFinalAudits}/${r.totalFinalAudits})` : '—',
        r.topDefect,
        `${r.compositeScore}`,
        r.grade,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Buyer_Quality_Scorecard',
      sheetTitle: 'Buyer-wise Quality Scorecard (Live Sync)',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Buyer Accounts',
      columns: [
        'Buyer',
        'Total Orders',
        'Total Order Qty',
        'Total Produced Qty',
        'Total Checked Qty',
        'Total Defects',
        'Total Rejects',
        'Avg DHU %',
        'Avg RFT %',
        'Reject %',
        'Avg Efficiency %',
        'Final Audits',
        'Passed Audits',
        'Final Pass Rate %',
        'Top Defect',
        'Composite Score (0-100)',
        'Grade',
      ],
      rows: filteredRows.map((r) => [
        r.buyer,
        r.totalOrders,
        r.totalOrderQty,
        r.totalProducedQty,
        r.totalCheckedQty,
        r.totalDefects,
        r.totalRejects,
        r.avgDhu,
        r.avgRft,
        r.rejectPercent,
        r.avgEfficiency,
        r.totalFinalAudits,
        r.passedFinalAudits,
        r.finalPassRate ?? '',
        r.topDefect,
        r.compositeScore,
        r.grade,
      ]),
    });
  };

  const gradeBadge = (g: BuyerQualityScorecardRow['grade']) => {
    switch (g) {
      case 'A+':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
      case 'A':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-300 dark:border-blue-700';
      case 'B':
        return 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-300 dark:border-sky-700';
      case 'C':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-700';
      default:
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-700';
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
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Buyer-wise Quality Scorecard
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync {lastSyncTime ? `• ${lastSyncTime}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Executive quality rating per buyer combining Final Inspection Pass %, RFT %, DHU %, Reject %, and Efficiency %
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-xs cursor-pointer"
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
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-50 to-white dark:from-purple-950/40 dark:to-slate-900 border border-purple-200/70 dark:border-purple-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Factory Avg Score</span>
            <Award className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black font-mono text-purple-700 dark:text-purple-400 mt-1">
            {kpis.avgScore} <span className="text-xs font-bold">/100</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Weighted QMS index</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Active Buyers</span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {kpis.totalBuyers}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Tracked across Orders &amp; QA</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-slate-900 border border-emerald-200/70 dark:border-emerald-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Overall FRI Pass Rate</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {kpis.overallFinalPass !== null ? `${kpis.overallFinalPass}%` : '—'}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {kpis.passedAudits}/{kpis.totalAudits} final audits passed
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-slate-900 border border-amber-200/70 dark:border-amber-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Top Rated Buyer</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-1.5 truncate">
            {kpis.topBuyer ? kpis.topBuyer.buyer : '—'}
          </div>
          <div className="text-[11px] font-mono font-bold text-emerald-600 mt-0.5">
            {kpis.topBuyer ? `Grade ${kpis.topBuyer.grade} (${kpis.topBuyer.compositeScore}/100)` : 'No data'}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-slate-900 border border-rose-200/70 dark:border-rose-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Needs Attention (C/D)</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
            {kpis.attentionCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Buyers below 78 score</div>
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
            placeholder="Search buyer name or top defect..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]"
          />
        </div>

        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Quality Grades</option>
          <option value="A+">Grade A+ (≥95)</option>
          <option value="A">Grade A (88-94)</option>
          <option value="B">Grade B (78-87)</option>
          <option value="C">Grade C (65-77)</option>
          <option value="D">Grade D (&lt;65)</option>
        </select>

        <div className="flex items-center justify-end gap-2">
          <span className="text-[10px] text-slate-400">
            Formula: 35% FRI + 30% RFT + 20% DHU + 15% Eff
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setDateFrom('');
              setDateTo('');
              setGradeFilter('ALL');
            }}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 cursor-pointer shrink-0"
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
                <th className="py-2.5 px-3">Buyer Account</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('totalOrderQty')}>
                  <span className="inline-flex items-center gap-1">Orders / Qty <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right">Produced</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('avgDhu')}>
                  <span className="inline-flex items-center gap-1">DHU % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('avgRft')}>
                  <span className="inline-flex items-center gap-1">RFT % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right">Reject %</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('avgEfficiency')}>
                  <span className="inline-flex items-center gap-1">Eff % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('finalPassRate')}>
                  <span className="inline-flex items-center gap-1">FRI Pass % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3">Top Defect Driver</th>
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('compositeScore')}>
                  <span className="inline-flex items-center gap-1">Quality Score <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    No buyer quality records match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.buyer} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{r.buyer}</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      <div className="font-bold text-slate-900 dark:text-white">{r.totalOrderQty.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-400">{r.totalOrders} PO{r.totalOrders === 1 ? '' : 's'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {r.totalProducedQty.toLocaleString()}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold ${
                        r.avgDhu > 3 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {r.avgDhu}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                      {r.avgRft}%
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-semibold ${
                        r.rejectPercent > 1.5 ? 'text-rose-600' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {r.rejectPercent}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {r.avgEfficiency > 0 ? `${r.avgEfficiency}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {r.finalPassRate !== null ? (
                        <>
                          <span className={`font-bold ${r.finalPassRate >= 90 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {r.finalPassRate}%
                          </span>
                          <span className="text-[10px] text-slate-400 ml-1">
                            ({r.passedFinalAudits}/{r.totalFinalAudits})
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300 max-w-[180px] truncate" title={r.topDefect}>
                      {r.topDefect}
                    </td>
                    <td className="py-2.5 px-3 min-w-[130px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              r.compositeScore >= 90
                                ? 'bg-emerald-500'
                                : r.compositeScore >= 80
                                ? 'bg-blue-500'
                                : r.compositeScore >= 68
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, r.compositeScore)}%` }}
                          />
                        </div>
                        <span className="font-mono font-extrabold text-slate-900 dark:text-white w-10 text-right">
                          {r.compositeScore}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`inline-block min-w-[32px] px-2 py-0.5 rounded-lg text-[11px] font-black border ${gradeBadge(r.grade)}`}>
                        {r.grade}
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
