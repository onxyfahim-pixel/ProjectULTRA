'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Building2,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './extended-reports-sync';

interface SupplierIncomingQcReportPageProps {
  onBack: () => void;
}

interface SupplierQualityRow {
  supplierName: string;
  category: string;
  totalLots: number;
  passedLots: number;
  quarantinedLots: number;
  passRate: number;
  totalReceivedQty: number;
  avgPointsPer100: number;
  auditScore: number | null;
  tierGrade: 'A' | 'B' | 'C' | 'AT RISK';
}

export function SupplierIncomingQcReportPage({ onBack }: SupplierIncomingQcReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['incomingQcLots', 'subSuppliers'],
    onBack
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');

  const rows = useMemo<SupplierQualityRow[]>(() => {
    const supplierMeta = new Map<string, any>();
    for (const s of data.subSuppliers) {
      if (s.name) supplierMeta.set(String(s.name).toLowerCase(), s);
    }

    const grouped = new Map<
      string,
      {
        supplierName: string;
        category: string;
        totalLots: number;
        passedLots: number;
        quarantinedLots: number;
        totalReceivedQty: number;
        pointsSum: number;
        pointsCount: number;
        auditScore: number | null;
      }
    >();

    for (const lot of data.incomingQcLots) {
      const name = String(lot.supplierName || 'Unspecified Mill').trim();
      const key = name.toLowerCase();
      const meta = supplierMeta.get(key);
      const entry = grouped.get(key) || {
        supplierName: name,
        category: lot.materialCategory || meta?.category || 'Fabric / Trims',
        totalLots: 0,
        passedLots: 0,
        quarantinedLots: 0,
        totalReceivedQty: 0,
        pointsSum: 0,
        pointsCount: 0,
        auditScore: meta?.auditScore !== undefined ? Number(meta.auditScore) : null,
      };

      entry.totalLots += 1;
      const res = String(lot.result || lot.status || '').toUpperCase();
      if (res.includes('PASS') || res.includes('APPROV') || res.includes('ACCEPT')) {
        entry.passedLots += 1;
      } else if (res.includes('FAIL') || res.includes('REJECT') || res.includes('QUARANTIN') || res.includes('HOLD')) {
        entry.quarantinedLots += 1;
      }
      entry.totalReceivedQty += Number(lot.receivedQuantity || 0);

      const pts = Number(lot.pointsPer100SqYd ?? lot.fourPointScore ?? lot.penaltyPoints);
      if (!Number.isNaN(pts) && pts >= 0) {
        entry.pointsSum += pts;
        entry.pointsCount += 1;
      }
      grouped.set(key, entry);
    }

    // Also include registered Sub-Suppliers that have audit scores even without lots yet
    for (const s of data.subSuppliers) {
      const key = String(s.name || '').trim().toLowerCase();
      if (!key || grouped.has(key)) continue;
      grouped.set(key, {
        supplierName: s.name,
        category: s.category || 'Tier-2 Supplier',
        totalLots: 0,
        passedLots: 0,
        quarantinedLots: 0,
        totalReceivedQty: 0,
        pointsSum: 0,
        pointsCount: 0,
        auditScore: s.auditScore !== undefined ? Number(s.auditScore) : null,
      });
    }

    return Array.from(grouped.values())
      .map((g) => {
        const passRate = g.totalLots > 0 ? Number(((g.passedLots / g.totalLots) * 100).toFixed(1)) : 100;
        const avgPoints = g.pointsCount > 0 ? Number((g.pointsSum / g.pointsCount).toFixed(1)) : 0;
        let tierGrade: SupplierQualityRow['tierGrade'] = 'A';
        if (passRate < 70 || avgPoints > 28 || (g.auditScore !== null && g.auditScore < 65)) tierGrade = 'AT RISK';
        else if (passRate < 85 || avgPoints > 20 || (g.auditScore !== null && g.auditScore < 78)) tierGrade = 'C';
        else if (passRate < 95 || avgPoints > 12 || (g.auditScore !== null && g.auditScore < 88)) tierGrade = 'B';
        return {
          supplierName: g.supplierName,
          category: g.category,
          totalLots: g.totalLots,
          passedLots: g.passedLots,
          quarantinedLots: g.quarantinedLots,
          passRate,
          totalReceivedQty: g.totalReceivedQty,
          avgPointsPer100: avgPoints,
          auditScore: g.auditScore,
          tierGrade,
        };
      })
      .sort((a, b) => b.quarantinedLots - a.quarantinedLots || b.avgPointsPer100 - a.avgPointsPer100 || b.totalLots - a.totalLots);
  }, [data.incomingQcLots, data.subSuppliers]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (gradeFilter !== 'ALL' && r.tierGrade !== gradeFilter) return false;
      if (q && !`${r.supplierName} ${r.category} ${r.tierGrade}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, gradeFilter, searchQuery]);

  const kpis = useMemo(() => {
    const totalLots = filtered.reduce((s, r) => s + r.totalLots, 0);
    const passedLots = filtered.reduce((s, r) => s + r.passedLots, 0);
    const quarantined = filtered.reduce((s, r) => s + r.quarantinedLots, 0);
    const overallPass = totalLots > 0 ? Number(((passedLots / totalLots) * 100).toFixed(1)) : 0;
    const atRiskCount = filtered.filter((r) => r.tierGrade === 'AT RISK' || r.tierGrade === 'C').length;
    return { suppliers: filtered.length, totalLots, overallPass, quarantined, atRiskCount };
  }, [filtered]);

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'INCOMING FABRIC & SUPPLIER QUALITY REPORT (ASTM D5430)',
      docCode: 'RPT-IQC-11',
      department: 'Incoming Quality Control & Sourcing',
      scopeLabel: gradeFilter === 'ALL' ? 'All Suppliers & Fabric Mills' : `Grade: ${gradeFilter}`,
      kpis: [
        { label: 'Active Suppliers', value: String(kpis.suppliers), color: '#2563eb' },
        { label: 'Inspected Lots', value: String(kpis.totalLots), color: '#4f46e5' },
        { label: 'Lot Pass Rate', value: `${kpis.overallPass}%`, color: '#059669' },
        { label: 'Quarantined / Failed', value: String(kpis.quarantined), color: '#dc2626' },
        { label: 'At-Risk Suppliers', value: String(kpis.atRiskCount), color: '#d97706' },
      ],
      columns: [
        { label: 'Supplier / Mill' },
        { label: 'Category' },
        { label: 'Lots', align: 'right' },
        { label: 'Passed', align: 'right' },
        { label: 'Quarantined', align: 'right' },
        { label: 'Pass Rate', align: 'right' },
        { label: 'Avg 4-Pt Score', align: 'right' },
        { label: 'Audit Score', align: 'right' },
        { label: 'Grade', align: 'center' },
      ],
      rows: filtered.map((r) => [
        r.supplierName,
        r.category,
        String(r.totalLots),
        String(r.passedLots),
        String(r.quarantinedLots),
        r.totalLots > 0 ? `${r.passRate}%` : '—',
        r.avgPointsPer100 > 0 ? `${r.avgPointsPer100} pts` : '—',
        r.auditScore !== null ? `${r.auditScore}%` : '—',
        r.tierGrade,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Incoming_Supplier_Quality_Report',
      sheetTitle: 'Incoming Fabric & Supplier Quality (ASTM D5430)',
      scopeLabel: gradeFilter === 'ALL' ? 'All Suppliers' : `Grade: ${gradeFilter}`,
      columns: [
        'Supplier / Mill',
        'Category',
        'Total Lots',
        'Passed Lots',
        'Quarantined Lots',
        'Pass Rate %',
        'Total Received Qty',
        'Avg 4-Pt Penalty / 100 sq.yd',
        'Compliance Audit Score %',
        'Tier Grade',
      ],
      rows: filtered.map((r) => [
        r.supplierName,
        r.category,
        r.totalLots,
        r.passedLots,
        r.quarantinedLots,
        r.passRate,
        r.totalReceivedQty,
        r.avgPointsPer100,
        r.auditScore ?? '',
        r.tierGrade,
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
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              Incoming Fabric &amp; Supplier Quality (ASTM D5430)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              4-point inspection penalty ranking, quarantine rates &amp; sub-supplier audit grades {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-xs font-bold text-white cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-blue-600">
            <span>Suppliers Tracked</span>
            <Building2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.suppliers}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.totalLots} incoming QC lots inspected</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>Lot Pass Rate</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.overallPass}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">ASTM D5430 ≤ 28 pts/100 sq.yd</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
            <span>Quarantined / Failed Lots</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.quarantined}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Held from cutting allocation</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600">
            <span>Watchlist / At-Risk</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.atRiskCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Grade C or At-Risk mills</div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search supplier, fabric mill, or category..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold"
        >
          <option value="ALL">All Grades</option>
          <option value="A">Grade A (Preferred)</option>
          <option value="B">Grade B (Standard)</option>
          <option value="C">Grade C (Monitor)</option>
          <option value="AT RISK">At Risk</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Supplier / Mill</th>
                <th className="px-3 py-3 font-bold">Category</th>
                <th className="px-3 py-3 font-bold text-right">Lots</th>
                <th className="px-3 py-3 font-bold text-right">Passed</th>
                <th className="px-3 py-3 font-bold text-right">Quarantined</th>
                <th className="px-3 py-3 font-bold text-right">Pass Rate</th>
                <th className="px-3 py-3 font-bold text-right">Avg 4-Pt Score</th>
                <th className="px-3 py-3 font-bold text-right">Audit Score</th>
                <th className="px-4 py-3 font-bold text-center">Tier Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    No supplier quality records match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const badgeCls =
                    row.tierGrade === 'A'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : row.tierGrade === 'B'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : row.tierGrade === 'C'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200';
                  return (
                    <tr key={row.supplierName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{row.supplierName}</td>
                      <td className="px-3 py-3 text-slate-500">{row.category}</td>
                      <td className="px-3 py-3 text-right font-mono">{row.totalLots}</td>
                      <td className="px-3 py-3 text-right font-mono text-emerald-600 font-semibold">{row.passedLots}</td>
                      <td className="px-3 py-3 text-right font-mono text-rose-600 font-semibold">{row.quarantinedLots}</td>
                      <td className="px-3 py-3 text-right font-mono font-bold">
                        {row.totalLots > 0 ? `${row.passRate}%` : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {row.avgPointsPer100 > 0 ? (
                          <span className={row.avgPointsPer100 > 28 ? 'text-rose-600 font-bold' : 'text-slate-700 dark:text-slate-300'}>
                            {row.avgPointsPer100} pts
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {row.auditScore !== null ? `${row.auditScore}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${badgeCls}`}>
                          {row.tierGrade}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
