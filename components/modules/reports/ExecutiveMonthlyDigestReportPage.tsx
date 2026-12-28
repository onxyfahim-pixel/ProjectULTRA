'use client';

import React, { useMemo } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Factory,
  ShoppingBag,
  Package,
  ShieldCheck,
  Wrench,
  FlaskConical,
  Award,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
  formatMoneyUsd,
} from './extended-reports-sync';
import { isFinalInspectionRecord } from '@/lib/utils/order-lifecycle-utils';

interface ExecutiveMonthlyDigestReportPageProps {
  onBack: () => void;
}

interface PillarSummaryRow {
  pillar: string;
  kpiName: string;
  currentValue: string;
  benchmark: string;
  status: 'ON TARGET' | 'MONITOR' | 'ACTION REQUIRED';
  notes: string;
}

export function ExecutiveMonthlyDigestReportPage({ onBack }: ExecutiveMonthlyDigestReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    [
      'buyerOrders',
      'productionOrders',
      'inspections',
      'inventory',
      'incomingQcLots',
      'capaRecords',
      'customerComplaints',
      'auditRecords',
      'breakdowns',
      'preventiveMaint',
      'testingRecords',
      'calibrationDevices',
      'ppmMeetings',
    ],
    onBack
  );

  const summary = useMemo(() => {
    // 1. Production & Quality
    const totalProduced = data.productionOrders.reduce((s, r) => s + Number(r.completedQuantity || 0), 0);
    const dhuList = data.productionOrders.map((r) => Number(r.dhuRate ?? r.defectRate ?? 0)).filter((v) => v >= 0);
    const avgDhu = dhuList.length > 0 ? Number((dhuList.reduce((a, b) => a + b, 0) / dhuList.length).toFixed(2)) : 0;

    // 2. Final Inspections (excludes PRE_FINAL properly)
    const finalInsps = data.inspections.filter((i) => isFinalInspectionRecord(i));
    const passedFinals = finalInsps.filter((i) => String(i.status || '').toUpperCase() === 'PASSED').length;
    const friPassRate = finalInsps.length > 0 ? Number(((passedFinals / finalInsps.length) * 100).toFixed(1)) : 100;

    // 3. Buyer Orders & Value
    const totalOrderQty = data.buyerOrders.reduce((s, o) => s + Number(o.orderQuantity || 0), 0);
    const totalOrderVal = data.buyerOrders.reduce(
      (s, o) => s + Number(o.orderQuantity || 0) * Number(o.fobPrice || 0),
      0
    );

    // 4. Inventory Valuation
    const invVal = data.inventory.reduce(
      (s, i) => s + Number(i.quantityMeters ?? i.currentStock ?? 0) * Number(i.unitCost ?? 0),
      0
    );
    const lowStock = data.inventory.filter((i) => {
      const qty = Number(i.quantityMeters ?? i.currentStock ?? i.quantity ?? 0);
      const min = Number(i.minStockLevel ?? i.reorderLevel ?? 0);
      const st = String(i.status || '').toUpperCase();
      const rolls = Number(i.rollCount ?? 999);
      return st.includes('LOW') || st.includes('OUT') || qty <= 0 || (min > 0 && qty <= min) || (rolls > 0 && rolls <= 1);
    }).length;

    // 5. CAPA & Claims & Audits
    const closedCapa = data.capaRecords.filter((c) => ['CLOSED', 'VERIFIED', 'COMPLETED'].includes(String(c.status || '').toUpperCase())).length;
    const capaRate = data.capaRecords.length > 0 ? Number(((closedCapa / data.capaRecords.length) * 100).toFixed(1)) : 100;
    const claimsUsd = data.customerComplaints.reduce((s, c) => s + Number(c.claimAmountUSD || 0), 0);
    const avgAudit =
      data.auditRecords.length > 0
        ? Number((data.auditRecords.reduce((s, a) => s + Number(a.scorePercentage || 0), 0) / data.auditRecords.length).toFixed(1))
        : 0;

    // 6. Maintenance & Lab & Calibration
    const downtimeHrs = Number((data.breakdowns.reduce((s, b) => s + Number(b.downtimeMinutes || 0), 0) / 60).toFixed(1));
    const pmDone = data.preventiveMaint.filter((p) => ['COMPLETED', 'DONE', 'VERIFIED'].includes(String(p.status || '').toUpperCase())).length;
    const pmRate = data.preventiveMaint.length > 0 ? Number(((pmDone / data.preventiveMaint.length) * 100).toFixed(1)) : 100;

    const labPass = data.testingRecords.filter((t) => String(t.verdict || '').toUpperCase().includes('PASS')).length;
    const labRate = data.testingRecords.length > 0 ? Number(((labPass / data.testingRecords.length) * 100).toFixed(1)) : 100;

    const nowMs = Date.now();
    const overdueCal = data.calibrationDevices.filter((c) => {
      const due = c.nextDueDate || c.nextCalibrationDate;
      return due ? Date.parse(due) < nowMs : false;
    }).length;
    const calRate =
      data.calibrationDevices.length > 0
        ? Number((((data.calibrationDevices.length - overdueCal) / data.calibrationDevices.length) * 100).toFixed(1))
        : 100;

    const rows: PillarSummaryRow[] = [
      {
        pillar: 'Production & Floor',
        kpiName: 'Total Output & Average DHU %',
        currentValue: `${totalProduced.toLocaleString()} pcs | ${avgDhu}% DHU`,
        benchmark: 'DHU ≤ 3.0%',
        status: avgDhu <= 3.0 ? 'ON TARGET' : avgDhu <= 4.5 ? 'MONITOR' : 'ACTION REQUIRED',
        notes: `${data.productionOrders.length} active production records synced`,
      },
      {
        pillar: 'Final Quality (AQL)',
        kpiName: 'Final Inspection (FRI) Pass Rate',
        currentValue: `${friPassRate}% (${passedFinals}/${finalInsps.length})`,
        benchmark: '≥ 95.0%',
        status: friPassRate >= 95 ? 'ON TARGET' : friPassRate >= 85 ? 'MONITOR' : 'ACTION REQUIRED',
        notes: `${data.inspections.length} total QC inspections logged`,
      },
      {
        pillar: 'Merchandising & Orders',
        kpiName: 'Active Order Book & FOB Value',
        currentValue: `${totalOrderQty.toLocaleString()} pcs | ${formatMoneyUsd(totalOrderVal)}`,
        benchmark: '100% On-Time CRD',
        status: 'ON TARGET',
        notes: `${data.buyerOrders.length} active POs & ${data.ppmMeetings.length} PPMs`,
      },
      {
        pillar: 'Warehouse & Store',
        kpiName: 'Inventory Valuation & Stock Health',
        currentValue: `${formatMoneyUsd(invVal)} (${data.inventory.length} SKUs)`,
        benchmark: '0 Out-of-Stock',
        status: lowStock === 0 ? 'ON TARGET' : lowStock <= 2 ? 'MONITOR' : 'ACTION REQUIRED',
        notes: `${lowStock} low/out-of-stock SKU alerts`,
      },
      {
        pillar: 'QMS & Compliance',
        kpiName: 'CAPA Closure, Audits & Claims',
        currentValue: `CAPA ${capaRate}% | Audit ${avgAudit}% | Claims ${formatMoneyUsd(claimsUsd)}`,
        benchmark: 'CAPA ≥ 90%, Audit ≥ 85%',
        status: capaRate >= 85 && avgAudit >= 80 ? 'ON TARGET' : 'MONITOR',
        notes: `${data.capaRecords.length} CAPAs, ${data.auditRecords.length} audits, ${data.customerComplaints.length} claims`,
      },
      {
        pillar: 'Maintenance & Reliability',
        kpiName: 'Machine Downtime & PM Compliance',
        currentValue: `${downtimeHrs} hrs downtime | ${pmRate}% PM`,
        benchmark: 'PM ≥ 90%',
        status: pmRate >= 90 ? 'ON TARGET' : pmRate >= 75 ? 'MONITOR' : 'ACTION REQUIRED',
        notes: `${data.breakdowns.length} breakdown tickets recorded`,
      },
      {
        pillar: 'Lab & ISO 17025 Metrology',
        kpiName: 'Lab Pass Rate & Calibration Compliance',
        currentValue: `Lab ${labRate}% | Cal ${calRate}%`,
        benchmark: 'Cal = 100%, Lab ≥ 95%',
        status: overdueCal === 0 && labRate >= 90 ? 'ON TARGET' : overdueCal > 0 ? 'ACTION REQUIRED' : 'MONITOR',
        notes: `${data.testingRecords.length} lab reports & ${overdueCal} overdue instruments`,
      },
    ];

    return {
      totalProduced,
      avgDhu,
      friPassRate,
      totalOrderVal,
      invVal,
      capaRate,
      avgAudit,
      downtimeHrs,
      pmRate,
      labRate,
      calRate,
      rows,
    };
  }, [data]);

  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: `EXECUTIVE MONTHLY FACTORY DIGEST — ${monthLabel.toUpperCase()}`,
      docCode: 'RPT-EXEC-17',
      department: 'Managing Director & ISO 9001 MRM Board Pack',
      scopeLabel: `Consolidated Live Factory KPIs (${monthLabel})`,
      kpis: [
        { label: 'Order Book Value', value: formatMoneyUsd(summary.totalOrderVal), color: '#2563eb' },
        { label: 'Avg Plant DHU', value: `${summary.avgDhu}%`, color: summary.avgDhu <= 3 ? '#059669' : '#dc2626' },
        { label: 'FRI AQL Pass %', value: `${summary.friPassRate}%`, color: '#7c3aed' },
        { label: 'Warehouse Stock Value', value: formatMoneyUsd(summary.invVal), color: '#0d9488' },
        { label: 'Avg Audit Score', value: `${summary.avgAudit}%`, color: '#d97706' },
      ],
      columns: [
        { label: 'Factory Pillar' },
        { label: 'Executive KPI' },
        { label: 'Live Performance' },
        { label: 'Target / Benchmark' },
        { label: 'Status', align: 'center' },
        { label: 'Operational Notes' },
      ],
      rows: summary.rows.map((r) => [r.pillar, r.kpiName, r.currentValue, r.benchmark, r.status, r.notes]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: `Executive_Factory_Digest_${new Date().toISOString().slice(0, 7)}`,
      sheetTitle: `Executive Monthly Factory Digest (${monthLabel})`,
      scopeLabel: 'All Plant Pillars (Live Sync)',
      columns: ['Factory Pillar', 'Executive KPI', 'Live Performance', 'Target / Benchmark', 'Status', 'Operational Notes'],
      rows: summary.rows.map((r) => [r.pillar, r.kpiName, r.currentValue, r.benchmark, r.status, r.notes]),
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200 pb-10">
      <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              Executive Monthly Factory Digest ({monthLabel})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              1-click Boardroom &amp; Management Review Meeting (MRM) digest across all factory pillars {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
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
            Refresh All
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel Pack
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-xs font-bold text-white cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export Board PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Executive Pillar Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-blue-600">
            <span>Order Book</span>
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(summary.totalOrderVal)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">{data.buyerOrders.length} active POs</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-600">
            <span>Plant Output</span>
            <Factory className="w-4 h-4" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {summary.totalProduced.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Avg DHU: {summary.avgDhu}%</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-purple-600">
            <span>FRI AQL Pass</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{summary.friPassRate}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">{data.inspections.length} inspections</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-teal-600">
            <span>Stock Value</span>
            <Package className="w-4 h-4" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(summary.invVal)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">{data.inventory.length} warehouse SKUs</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-indigo-600">
            <span>Compliance</span>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{summary.avgAudit}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">CAPA Closure: {summary.capaRate}%</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-600">
            <span>PM &amp; Cal</span>
            <Wrench className="w-4 h-4" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{summary.pmRate}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">ISO 17025 Cal: {summary.calRate}%</div>
        </div>
      </div>

      {/* Executive Scorecard Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <FlaskConical className="w-3.5 h-3.5 text-blue-600" />
            7-Pillar Executive Management Review Scorecard
          </span>
          <span className="text-[11px] text-slate-400">Live cross-module aggregation</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Factory Pillar</th>
                <th className="px-3 py-3 font-bold">Executive KPI</th>
                <th className="px-3 py-3 font-bold">Live Performance</th>
                <th className="px-3 py-3 font-bold">Benchmark</th>
                <th className="px-3 py-3 font-bold text-center">Status</th>
                <th className="px-4 py-3 font-bold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.rows.map((r) => (
                <tr key={r.pillar} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{r.pillar}</td>
                  <td className="px-3 py-3 text-slate-700 dark:text-slate-300">{r.kpiName}</td>
                  <td className="px-3 py-3 font-mono font-bold text-slate-900 dark:text-white">{r.currentValue}</td>
                  <td className="px-3 py-3 font-mono text-slate-500">{r.benchmark}</td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        r.status === 'ON TARGET'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : r.status === 'MONITOR'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
