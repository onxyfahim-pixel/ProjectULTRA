'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  DollarSign,
  AlertTriangle,
  Wrench,
  TrendingDown,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
  formatMoneyUsd,
} from './extended-reports-sync';

interface CopqFinancialLossReportPageProps {
  onBack: () => void;
}

interface CopqRow {
  buyer: string;
  styleNumber: string;
  orderNumber: string;
  fobPrice: number;
  rejectQty: number;
  reworkQty: number;
  rejectLossUsd: number;
  reworkCostUsd: number;
  claimCostUsd: number;
  totalCopqUsd: number;
  line: string;
}

const DEFAULT_REWORK_COST_PER_PC = 0.65; // Standard sewing rework labor + thread + pressing cost ($)

export function CopqFinancialLossReportPage({ onBack }: CopqFinancialLossReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['productionOrders', 'buyerOrders', 'customerComplaints', 'breakdowns'],
    onBack
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [buyerFilter, setBuyerFilter] = useState('ALL');
  const [reworkUnitCost, setReworkUnitCost] = useState<number>(DEFAULT_REWORK_COST_PER_PC);

  const { rows, buyerOptions, breakdownRepairTotalUsd, totalClaimsUsd } = useMemo(() => {
    const orderLookup = new Map<string, any>();
    for (const o of data.buyerOrders) {
      if (o.orderNumber) orderLookup.set(String(o.orderNumber).toLowerCase(), o);
      if (o.styleNumber) orderLookup.set(String(o.styleNumber).toLowerCase(), o);
    }

    const grouped = new Map<string, CopqRow>();

    // 1. Production reject & rework losses
    for (const rec of data.productionOrders) {
      const key = `${rec.buyer || 'General'}::${rec.styleNumber || rec.orderNumber || rec.id}`;
      const matchedOrder =
        orderLookup.get(String(rec.orderNumber || '').toLowerCase()) ||
        orderLookup.get(String(rec.styleNumber || '').toLowerCase());
      const fob = Number(matchedOrder?.fobPrice) || 6.5;

      const hourlyArr = Array.isArray(rec.hourlyReports)
        ? rec.hourlyReports
        : Array.isArray(rec.hourlyRecords)
          ? rec.hourlyRecords
          : [];

      const rejectQty =
        Number(rec.rejectQuantity ?? rec.rejectedQty ?? rec.totalRejects ?? 0) ||
        hourlyArr.reduce((s: number, h: any) => s + (Number(h.rejectQty || h.rejectedQty) || 0), 0);

      const reworkQty =
        Number(rec.alterQuantity ?? rec.reworkQuantity ?? rec.totalDefects ?? 0) ||
        hourlyArr.reduce((s: number, h: any) => s + (Number(h.alterQty || h.defectQty || h.defects) || 0), 0);

      const existing = grouped.get(key) || {
        buyer: rec.buyer || matchedOrder?.buyerName || 'Unassigned',
        styleNumber: rec.styleNumber || matchedOrder?.styleNumber || '—',
        orderNumber: rec.orderNumber || matchedOrder?.orderNumber || '—',
        fobPrice: fob,
        rejectQty: 0,
        reworkQty: 0,
        rejectLossUsd: 0,
        reworkCostUsd: 0,
        claimCostUsd: 0,
        totalCopqUsd: 0,
        line: rec.sewingLine || rec.section || '—',
      };

      existing.rejectQty += rejectQty;
      existing.reworkQty += reworkQty;
      existing.rejectLossUsd = Number((existing.rejectQty * existing.fobPrice).toFixed(2));
      existing.reworkCostUsd = Number((existing.reworkQty * reworkUnitCost).toFixed(2));
      existing.totalCopqUsd = Number((existing.rejectLossUsd + existing.reworkCostUsd + existing.claimCostUsd).toFixed(2));
      grouped.set(key, existing);
    }

    // 2. Customer complaint debit claims
    let claimsSum = 0;
    for (const clm of data.customerComplaints) {
      const claimAmt = Number(clm.claimAmountUSD || 0);
      claimsSum += claimAmt;
      const key = `${clm.buyerName || 'General'}::${clm.styleNumber || clm.poNumber || clm.complaintNumber}`;
      const existing = grouped.get(key) || {
        buyer: clm.buyerName || 'Unassigned',
        styleNumber: clm.styleNumber || '—',
        orderNumber: clm.poNumber || clm.complaintNumber || '—',
        fobPrice: 0,
        rejectQty: 0,
        reworkQty: 0,
        rejectLossUsd: 0,
        reworkCostUsd: 0,
        claimCostUsd: 0,
        totalCopqUsd: 0,
        line: clm.sewingLineOrUnit || '—',
      };
      existing.claimCostUsd = Number((existing.claimCostUsd + claimAmt).toFixed(2));
      existing.totalCopqUsd = Number((existing.rejectLossUsd + existing.reworkCostUsd + existing.claimCostUsd).toFixed(2));
      grouped.set(key, existing);
    }

    // 3. Machine breakdown spare parts + labor cost
    let repairSum = 0;
    for (const bd of data.breakdowns) {
      const partsCost =
        Number(bd.sparePartsCostUSD ?? 0) ||
        (Array.isArray(bd.sparePartsUsed)
          ? bd.sparePartsUsed.reduce(
              (s: number, p: any) =>
                s + Number(p.totalCostUSD ?? p.cost ?? p.unitCost ?? 0) * (p.totalCostUSD !== undefined ? 1 : Number(p.quantity) || 1),
              0
            )
          : 0);
      const laborCost = Number(bd.laborCostUSD ?? bd.laborCost ?? bd.repairCost ?? 0);
      const ticketCost = Number(bd.totalCostUSD ?? laborCost + partsCost) || 0;
      repairSum += ticketCost;
    }

    const list = Array.from(grouped.values()).sort((a, b) => b.totalCopqUsd - a.totalCopqUsd);
    const buyers = Array.from(new Set(list.map((r) => r.buyer))).sort();
    return {
      rows: list,
      buyerOptions: buyers,
      breakdownRepairTotalUsd: Number(repairSum.toFixed(2)),
      totalClaimsUsd: Number(claimsSum.toFixed(2)),
    };
  }, [data, reworkUnitCost]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (buyerFilter !== 'ALL' && r.buyer !== buyerFilter) return false;
      if (q) {
        const hay = `${r.buyer} ${r.styleNumber} ${r.orderNumber} ${r.line}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, buyerFilter, searchQuery]);

  const kpis = useMemo(() => {
    const rejectLoss = filteredRows.reduce((s, r) => s + r.rejectLossUsd, 0);
    const reworkCost = filteredRows.reduce((s, r) => s + r.reworkCostUsd, 0);
    const claimLoss = filteredRows.reduce((s, r) => s + r.claimCostUsd, 0);
    const grandTotal = rejectLoss + reworkCost + claimLoss + (buyerFilter === 'ALL' ? breakdownRepairTotalUsd : 0);
    const totalRejectPcs = filteredRows.reduce((s, r) => s + r.rejectQty, 0);
    const topBuyer = filteredRows[0];
    return { rejectLoss, reworkCost, claimLoss, grandTotal, totalRejectPcs, topBuyer };
  }, [filteredRows, breakdownRepairTotalUsd, buyerFilter]);

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'COST OF POOR QUALITY (COPQ) & FINANCIAL LOSS REPORT',
      docCode: 'RPT-COPQ-10',
      department: 'Executive Finance & Quality Assurance',
      scopeLabel: buyerFilter === 'ALL' ? 'All Buyers & Plant Operations' : `Buyer: ${buyerFilter}`,
      kpis: [
        { label: 'Total COPQ Loss', value: formatMoneyUsd(kpis.grandTotal), color: '#dc2626' },
        { label: 'Garment Reject Loss', value: formatMoneyUsd(kpis.rejectLoss), color: '#ea580c' },
        { label: 'Rework Labor Cost', value: formatMoneyUsd(kpis.reworkCost), color: '#d97706' },
        { label: 'Buyer Debit Claims', value: formatMoneyUsd(kpis.claimLoss), color: '#7c3aed' },
        { label: 'Maintenance Repair Cost', value: formatMoneyUsd(breakdownRepairTotalUsd), color: '#2563eb' },
      ],
      columns: [
        { label: 'Buyer' },
        { label: 'Order / Style' },
        { label: 'Line' },
        { label: 'FOB ($)', align: 'right' },
        { label: 'Rejects', align: 'right' },
        { label: 'Reject Loss', align: 'right' },
        { label: 'Rework Qty', align: 'right' },
        { label: 'Rework Cost', align: 'right' },
        { label: 'Buyer Claims', align: 'right' },
        { label: 'Total COPQ', align: 'right' },
      ],
      rows: filteredRows.map((r) => [
        r.buyer,
        `${r.orderNumber} / ${r.styleNumber}`,
        r.line,
        r.fobPrice > 0 ? `$${r.fobPrice.toFixed(2)}` : '—',
        r.rejectQty.toLocaleString(),
        `$${r.rejectLossUsd.toFixed(2)}`,
        r.reworkQty.toLocaleString(),
        `$${r.reworkCostUsd.toFixed(2)}`,
        `$${r.claimCostUsd.toFixed(2)}`,
        `$${r.totalCopqUsd.toFixed(2)}`,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'COPQ_Financial_Loss_Report',
      sheetTitle: 'Cost of Poor Quality (COPQ) Financial Impact',
      scopeLabel: buyerFilter === 'ALL' ? 'All Buyers' : `Buyer: ${buyerFilter}`,
      columns: [
        'Buyer',
        'Order Number',
        'Style Number',
        'Line / Unit',
        'Unit FOB ($)',
        'Reject Qty (pcs)',
        'Reject Loss ($)',
        'Rework Qty (pcs)',
        'Rework Cost ($)',
        'Buyer Claim ($)',
        'Total COPQ ($)',
      ],
      rows: filteredRows.map((r) => [
        r.buyer,
        r.orderNumber,
        r.styleNumber,
        r.line,
        r.fobPrice,
        r.rejectQty,
        r.rejectLossUsd,
        r.reworkQty,
        r.reworkCostUsd,
        r.claimCostUsd,
        r.totalCopqUsd,
      ]),
    });
  };

  const maxRowLoss = Math.max(1, ...filteredRows.map((r) => r.totalCopqUsd));

  return (
    <div className="space-y-5 animate-in fade-in duration-200 pb-10">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
            title="Back to Reports"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              Cost of Poor Quality (COPQ) &amp; Financial Loss
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Reject FOB loss + Rework labor + Buyer debit claims + Maintenance cost {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={refreshFromServer}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-xs cursor-pointer"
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
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/50 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400">
            <span>Total COPQ Impact</span>
            <DollarSign className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.grandTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{filteredRows.length} style/order cost centers</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-orange-600 dark:text-orange-400">
            <span>Garment Reject Loss</span>
            <TrendingDown className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.rejectLoss)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.totalRejectPcs.toLocaleString()} rejected pcs</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400">
            <span>Rework Labor Cost</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.reworkCost)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">@ ${reworkUnitCost.toFixed(2)}/pc rework rate</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-400">
            <span>Buyer Debit Claims</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.claimLoss)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{data.customerComplaints.length} complaint records</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
            <span>Breakdown Repair</span>
            <Wrench className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(breakdownRepairTotalUsd)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{data.breakdowns.length} machine tickets</div>
        </div>
      </div>

      {/* Filters & Rework Rate Control */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search buyer, PO, style, or line..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={buyerFilter}
          onChange={(e) => setBuyerFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold"
        >
          <option value="ALL">All Buyers ({buyerOptions.length})</option>
          {buyerOptions.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 h-9">
          <span className="text-slate-500 font-semibold">Rework $/pc:</span>
          <input
            type="number"
            step="0.05"
            min="0"
            max="20"
            value={reworkUnitCost}
            onChange={(e) => setReworkUnitCost(Math.max(0, Number(e.target.value) || 0))}
            className="w-16 bg-transparent font-mono font-bold text-slate-900 dark:text-white outline-none text-right"
          />
        </div>

        {(searchQuery || buyerFilter !== 'ALL' || reworkUnitCost !== DEFAULT_REWORK_COST_PER_PC) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setBuyerFilter('ALL');
              setReworkUnitCost(DEFAULT_REWORK_COST_PER_PC);
            }}
            className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Main Financial Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Buyer &amp; Style</th>
                <th className="px-3 py-3 font-bold">Line / Unit</th>
                <th className="px-3 py-3 font-bold text-right">FOB</th>
                <th className="px-3 py-3 font-bold text-right">Rejects</th>
                <th className="px-3 py-3 font-bold text-right">Reject Loss</th>
                <th className="px-3 py-3 font-bold text-right">Rework Cost</th>
                <th className="px-3 py-3 font-bold text-right">Buyer Claims</th>
                <th className="px-4 py-3 font-bold text-right">Total COPQ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No financial quality loss records found for the current filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const barPct = Math.min(100, Math.round((row.totalCopqUsd / maxRowLoss) * 100));
                  return (
                    <tr key={`${row.orderNumber}-${row.styleNumber}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">{row.buyer}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {row.orderNumber} &bull; {row.styleNumber}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{row.line}</td>
                      <td className="px-3 py-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        {row.fobPrice > 0 ? `$${row.fobPrice.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-rose-600">
                        {row.rejectQty.toLocaleString()}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                        ${row.rejectLossUsd.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-amber-700 dark:text-amber-400">
                        ${row.reworkCostUsd.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-purple-700 dark:text-purple-400">
                        ${row.claimCostUsd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-mono font-black text-rose-700 dark:text-rose-400">
                          ${row.totalCopqUsd.toFixed(2)}
                        </div>
                        <div className="w-24 ml-auto h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                          <div className="h-full bg-rose-500 rounded-full" style={{ width: `${barPct}%` }} />
                        </div>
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
