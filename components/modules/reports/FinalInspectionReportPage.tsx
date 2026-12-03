'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Users,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useLiveReportDatasets,
  buildFinalInspectionReportRows,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './advanced-reports-sync';

interface FinalInspectionReportPageProps {
  onBack: () => void;
}

type SortKey = 'date' | 'lotQuantity' | 'sampleSize' | 'totalDefects' | 'defectRatePercent' | 'status';

export function FinalInspectionReportPage({ onBack }: FinalInspectionReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { datasets, isSyncing, lastSyncTime, refreshFromServer } = useLiveReportDatasets(onBack);

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [buyerFilter, setBuyerFilter] = useState('ALL');
  const [verdictFilter, setVerdictFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'SELF' | 'THIRD_PARTY'>('ALL');
  const [finalOnly, setFinalOnly] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const allRows = useMemo(
    () => buildFinalInspectionReportRows(datasets.inspections),
    [datasets.inspections]
  );

  const buyers = useMemo(() => Array.from(new Set(allRows.map((r) => r.buyer).filter((b) => b && b !== '-'))).sort(), [allRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows
      .filter((r) => {
        if (finalOnly && !r.isFinal) return false;
        if (dateFrom && r.date < dateFrom) return false;
        if (dateTo && r.date > dateTo) return false;
        if (buyerFilter !== 'ALL' && r.buyer !== buyerFilter) return false;
        if (verdictFilter !== 'ALL' && r.status !== verdictFilter) return false;
        if (modeFilter !== 'ALL' && r.inspectionBy !== modeFilter) return false;
        if (q) {
          const hay = `${r.inspectionCode} ${r.poDisplay} ${r.buyer} ${r.styleNumber} ${r.inspectorName} ${r.inspectionByLabel}`.toLowerCase();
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
  }, [allRows, finalOnly, dateFrom, dateTo, buyerFilter, verdictFilter, modeFilter, searchQuery, sortKey, sortDir]);

  const kpis = useMemo(() => {
    const totalAudits = filteredRows.length;
    const passedAudits = filteredRows.filter((r) => r.status === 'PASSED').length;
    const passRate = totalAudits > 0 ? Number(((passedAudits / totalAudits) * 100).toFixed(1)) : 0;
    const passedQty = filteredRows
      .filter((r) => r.status === 'PASSED')
      .reduce((s, r) => s + r.lotQuantity, 0);
    const failedOrHoldQty = filteredRows
      .filter((r) => r.status !== 'PASSED')
      .reduce((s, r) => s + r.lotQuantity, 0);
    const thirdPartyCount = filteredRows.filter((r) => r.inspectionBy === 'THIRD_PARTY').length;
    const selfCount = totalAudits - thirdPartyCount;
    return { totalAudits, passedAudits, passRate, passedQty, failedOrHoldQty, thirdPartyCount, selfCount };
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
      title: finalOnly ? 'FINAL INSPECTION (FRI) SUMMARY REPORT' : 'ALL-STAGE QUALITY INSPECTION REPORT',
      docCode: 'RPT-FRI-04',
      department: 'Quality Assurance & Pre-Shipment Inspection',
      scopeLabel: dateFrom || dateTo ? `${dateFrom || 'Start'} to ${dateTo || 'Today'}` : 'All Live Audits',
      kpis: [
        { label: 'Total Audits', value: String(kpis.totalAudits), color: '#0284c7' },
        { label: 'Audit Pass Rate', value: `${kpis.passRate}%`, color: '#059669' },
        { label: 'Passed Lot Qty', value: `${kpis.passedQty.toLocaleString()} pcs`, color: '#15803d' },
        { label: 'Hold / Failed Qty', value: `${kpis.failedOrHoldQty.toLocaleString()} pcs`, color: '#dc2626' },
        { label: 'Self / 3rd Party', value: `${kpis.selfCount} / ${kpis.thirdPartyCount}`, color: '#7c3aed' },
      ],
      columns: [
        { label: 'Audit Code / Date' },
        { label: 'PO #(s)' },
        { label: 'Buyer & Style' },
        { label: 'Mode & Inspector' },
        { label: 'Lot Qty', align: 'right' },
        { label: 'Sample', align: 'right' },
        { label: 'Crit/Maj/Min', align: 'center' },
        { label: 'Defect %', align: 'right' },
        { label: 'Verdict', align: 'center' },
      ],
      rows: filteredRows.map((r) => [
        `${r.inspectionCode} (${r.date})`,
        `${r.poDisplay}${r.isCombined ? ` [${r.poNumbers.length} POs]` : ''}`,
        `${r.buyer} — ${r.styleNumber}`,
        `${r.inspectionByLabel}: ${r.inspectorName}`,
        r.lotQuantity.toLocaleString(),
        r.sampleSize.toLocaleString(),
        `${r.criticalDefects} / ${r.majorDefects} / ${r.minorDefects}`,
        `${r.defectRatePercent}%`,
        r.status.replace(/_/g, ' '),
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Final_Inspection_Report',
      sheetTitle: 'Final Inspection Report (Live Sync)',
      scopeLabel: finalOnly ? 'Final Inspections (FRI)' : 'All Inspection Stages',
      columns: [
        'Audit Code',
        'Date',
        'Inspection Type',
        'PO Numbers',
        'Combined POs',
        'Buyer',
        'Style Number',
        'Inspection Mode',
        'Inspector Name',
        'Factory Unit',
        'Order Qty',
        'Offered Lot Qty',
        'Sample Size',
        'Critical',
        'Major',
        'Minor',
        'Total Defects',
        'Defect Rate %',
        'Verdict',
        'Remarks',
      ],
      rows: filteredRows.map((r) => [
        r.inspectionCode,
        r.date,
        r.inspectionType,
        r.poDisplay,
        r.isCombined ? r.poNumbers.length : 1,
        r.buyer,
        r.styleNumber,
        r.inspectionByLabel,
        r.inspectorName,
        r.factoryUnit,
        r.orderQuantity,
        r.lotQuantity,
        r.sampleSize,
        r.criticalDefects,
        r.majorDefects,
        r.minorDefects,
        r.totalDefects,
        r.defectRatePercent,
        r.status,
        r.remarks,
      ]),
    });
  };

  const verdictBadge = (st: string) => {
    if (st === 'PASSED') {
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (st === 'CONDITIONAL_PASS') {
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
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
                Final Inspection Report
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync {lastSyncTime ? `• ${lastSyncTime}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live pre-shipment AQL 2.5 audit ledger with Self vs Third-Party mode, Inspector tracking &amp; Combined PO status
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-xs cursor-pointer"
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
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-teal-50 to-white dark:from-teal-950/40 dark:to-slate-900 border border-teal-200/70 dark:border-teal-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Total Audits</span>
            <ClipboardCheck className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-black font-mono text-teal-700 dark:text-teal-400 mt-1">
            {kpis.totalAudits}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">{finalOnly ? 'Final (FRI) only' : 'All stages'}</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-slate-900 border border-emerald-200/70 dark:border-emerald-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>AQL Pass Rate</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {kpis.passRate}%
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {kpis.passedAudits} of {kpis.totalAudits} passed
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Passed Shipment Qty</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {kpis.passedQty.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Cleared pcs ready to ship</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-slate-900 border border-rose-200/70 dark:border-rose-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Failed / Hold Qty</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
            {kpis.failedOrHoldQty.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Pending re-inspection</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-50 to-white dark:from-purple-950/30 dark:to-slate-900 border border-purple-200/70 dark:border-purple-900/50">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Self vs 3rd Party</span>
            <Users className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black font-mono text-purple-700 dark:text-purple-400 mt-1">
            {kpis.selfCount} / {kpis.thirdPartyCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Internal QA vs External</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2 text-xs items-center">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search audit code, PO#, style, inspector..."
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
          value={verdictFilter}
          onChange={(e) => setVerdictFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Verdicts</option>
          <option value="PASSED">Passed</option>
          <option value="CONDITIONAL_PASS">Conditional Pass</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value as any)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Modes</option>
          <option value="SELF">Self Inspection</option>
          <option value="THIRD_PARTY">Third Party</option>
        </select>

        <div className="flex items-center gap-1">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-1.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-1.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={finalOnly}
              onChange={(e) => setFinalOnly(e.target.checked)}
              className="rounded text-teal-600"
            />
            <span>FRI Only</span>
          </label>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setDateFrom('');
              setDateTo('');
              setBuyerFilter('ALL');
              setVerdictFilter('ALL');
              setModeFilter('ALL');
              setFinalOnly(true);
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
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('date')}>
                  <span className="inline-flex items-center gap-1">Audit Code &amp; Date <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3">PO #(s) &amp; Style</th>
                <th className="py-2.5 px-3">Buyer</th>
                <th className="py-2.5 px-3">Inspector &amp; Mode</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('lotQuantity')}>
                  <span className="inline-flex items-center gap-1">Lot Qty <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('sampleSize')}>
                  <span className="inline-flex items-center gap-1">Sample <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center cursor-pointer" onClick={() => toggleSort('totalDefects')}>
                  <span className="inline-flex items-center gap-1">Defects (C/M/m) <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('defectRatePercent')}>
                  <span className="inline-flex items-center gap-1">Defect % <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center cursor-pointer" onClick={() => toggleSort('status')}>
                  <span className="inline-flex items-center gap-1">Verdict <ArrowUpDown className="w-3 h-3" /></span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No inspection records match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-teal-700 dark:text-teal-400">{r.inspectionCode}</div>
                      <div className="text-[10px] font-mono text-slate-500">{r.date}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400 truncate max-w-[200px]" title={r.poDisplay}>
                          {r.poDisplay}
                        </span>
                        {r.isCombined && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                            {r.poNumbers.length} POs
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">Style: {r.styleNumber}</div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">{r.buyer}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{r.inspectorName}</div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                          r.inspectionBy === 'THIRD_PARTY'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}
                      >
                        {r.inspectionByLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {r.lotQuantity.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {r.sampleSize.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                      <span className={r.criticalDefects > 0 ? 'text-rose-600 font-extrabold' : 'text-slate-500'}>
                        C:{r.criticalDefects}
                      </span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className={r.majorDefects > 0 ? 'text-amber-600 font-bold' : 'text-slate-500'}>
                        M:{r.majorDefects}
                      </span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-slate-500">m:{r.minorDefects}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {r.defectRatePercent}%
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${verdictBadge(r.status)}`}>
                        {r.status.replace(/_/g, ' ')}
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
