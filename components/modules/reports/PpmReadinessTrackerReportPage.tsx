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
  AlertTriangle,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './extended-reports-sync';

interface PpmReadinessTrackerReportPageProps {
  onBack: () => void;
}

interface PpmReadinessRow {
  orderId: string;
  orderNumber: string;
  buyerName: string;
  styleNumber: string;
  orderQty: number;
  cuttingStartDate: string;
  shipDate: string;
  ppmCode: string | null;
  ppmStatus: 'GATE PASSED' | 'IN PROGRESS' | 'NO PPM SCHEDULED';
  checklistPct: number;
  overdueActions: number;
  riskFlag: 'READY' | 'WATCH' | 'BLOCKED';
}

export function PpmReadinessTrackerReportPage({ onBack }: PpmReadinessTrackerReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['buyerOrders', 'ppmMeetings'],
    onBack
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');

  const { rows, kpis } = useMemo(() => {
    const nowMs = Date.now();

    const findMatchingPpm = (order: any) => {
      const po = String(order.orderNumber || '').trim().toLowerCase();
      return data.ppmMeetings.find((m) => {
        if (m.orderId && order.id && m.orderId === order.id) return true;
        if (m.poNumber && String(m.poNumber).trim().toLowerCase() === po) return true;
        if (Array.isArray(m.combinedPoNumbers) && m.combinedPoNumbers.some((p: string) => String(p).trim().toLowerCase() === po)) {
          return true;
        }
        return false;
      });
    };

    const list: PpmReadinessRow[] = data.buyerOrders.map((o) => {
      const ppm = findMatchingPpm(o);
      let ppmStatus: PpmReadinessRow['ppmStatus'] = 'NO PPM SCHEDULED';
      let checklistPct = 0;
      let overdueActions = 0;

      if (ppm) {
        const st = String(ppm.status || '').toUpperCase();
        ppmStatus = st.includes('APPROV') || st.includes('PASS') || st.includes('COMPLET') || st.includes('SIGN')
          ? 'GATE PASSED'
          : 'IN PROGRESS';

        const checks = Array.isArray(ppm.checklist) ? ppm.checklist : Array.isArray(ppm.checklistItems) ? ppm.checklistItems : [];
        if (checks.length > 0) {
          const done = checks.filter(
            (c: any) =>
              c.checked ||
              c.completed ||
              ['APPROVED', 'PASS', 'PASSED', 'DONE', 'COMPLETED'].includes(String(c.status || '').toUpperCase())
          ).length;
          checklistPct = Math.round((done / checks.length) * 100);
        } else if (ppmStatus === 'GATE PASSED') {
          checklistPct = 100;
        }

        const actions = Array.isArray(ppm.actionItems) ? ppm.actionItems : Array.isArray(ppm.actions) ? ppm.actions : [];
        overdueActions = actions.filter((a: any) => {
          const ast = String(a.status || '').toUpperCase();
          if (['DONE', 'COMPLETED', 'CLOSED'].includes(ast)) return false;
          const due = a.deadline || a.dueDate || a.targetDate;
          return due ? Date.parse(due) < nowMs : false;
        }).length;
      }

      let riskFlag: PpmReadinessRow['riskFlag'] = 'READY';
      if (ppmStatus === 'NO PPM SCHEDULED' || overdueActions > 0) riskFlag = 'BLOCKED';
      else if (ppmStatus === 'IN PROGRESS' || checklistPct < 100) riskFlag = 'WATCH';

      return {
        orderId: o.id,
        orderNumber: o.orderNumber || o.id,
        buyerName: o.buyerName || 'Buyer',
        styleNumber: o.styleNumber || '—',
        orderQty: Number(o.orderQuantity || 0),
        cuttingStartDate: o.cuttingStartDate || '—',
        shipDate: o.shipDate || o.crdDate || '—',
        ppmCode: ppm?.meetingCode || null,
        ppmStatus,
        checklistPct,
        overdueActions,
        riskFlag,
      };
    });

    const totalOrders = list.length;
    const gatePassed = list.filter((r) => r.ppmStatus === 'GATE PASSED').length;
    const missingPpm = list.filter((r) => r.ppmStatus === 'NO PPM SCHEDULED').length;
    const totalOverdueActions = list.reduce((s, r) => s + r.overdueActions, 0);
    const readinessRate = totalOrders > 0 ? Number(((gatePassed / totalOrders) * 100).toFixed(1)) : 0;

    return {
      rows: list.sort((a, b) => (a.riskFlag === 'BLOCKED' ? -1 : 1) - (b.riskFlag === 'BLOCKED' ? -1 : 1)),
      kpis: { totalOrders, gatePassed, missingPpm, totalOverdueActions, readinessRate },
    };
  }, [data]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (riskFilter !== 'ALL' && r.riskFlag !== riskFilter) return false;
      if (q && !`${r.orderNumber} ${r.buyerName} ${r.styleNumber} ${r.ppmCode || ''} ${r.ppmStatus}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, riskFilter, searchQuery]);

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'PRE-PRODUCTION MEETING (PPM) READINESS & GATE-PASS TRACKER',
      docCode: 'RPT-PPM-16',
      department: 'Merchandising, Technical QA & Pre-Production',
      scopeLabel: riskFilter === 'ALL' ? 'All Active Buyer Orders' : `Gate Risk: ${riskFilter}`,
      kpis: [
        { label: 'PPM Gate Readiness', value: `${kpis.readinessRate}%`, color: '#059669' },
        { label: 'Gate-Passed Orders', value: `${kpis.gatePassed}/${kpis.totalOrders}`, color: '#2563eb' },
        { label: 'Missing PPM Sign-off', value: String(kpis.missingPpm), color: '#dc2626' },
        { label: 'Overdue PPM Actions', value: String(kpis.totalOverdueActions), color: '#d97706' },
      ],
      columns: [
        { label: 'PO / Style' },
        { label: 'Buyer' },
        { label: 'Order Qty', align: 'right' },
        { label: 'Cut Start' },
        { label: 'Ship / CRD' },
        { label: 'PPM Ref' },
        { label: 'Checklist', align: 'right' },
        { label: 'Overdue Acts', align: 'right' },
        { label: 'Gate Status', align: 'center' },
      ],
      rows: filtered.map((r) => [
        `${r.orderNumber} / ${r.styleNumber}`,
        r.buyerName,
        r.orderQty.toLocaleString(),
        r.cuttingStartDate,
        r.shipDate,
        r.ppmCode || 'Not Scheduled',
        `${r.checklistPct}%`,
        String(r.overdueActions),
        r.riskFlag,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'PPM_Readiness_Gate_Tracker',
      sheetTitle: 'PPM Readiness & Gate-Pass Tracker',
      scopeLabel: riskFilter === 'ALL' ? 'All Active Orders' : riskFilter,
      columns: ['Order Number', 'Buyer', 'Style', 'Order Qty', 'Cut Start Date', 'Ship / CRD', 'PPM Code', 'PPM Status', 'Checklist %', 'Overdue Actions', 'Gate Flag'],
      rows: filtered.map((r) => [
        r.orderNumber,
        r.buyerName,
        r.styleNumber,
        r.orderQty,
        r.cuttingStartDate,
        r.shipDate,
        r.ppmCode || '',
        r.ppmStatus,
        r.checklistPct,
        r.overdueActions,
        r.riskFlag,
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
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              PPM Readiness &amp; Pre-Production Gate Tracker
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Active PO cutting-start readiness, 11-point checklist status &amp; overdue PPM action tracking {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-xs font-bold text-white cursor-pointer"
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
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>PPM Gate Readiness</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.readinessRate}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.gatePassed} of {kpis.totalOrders} POs gate-passed</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
            <span>Missing PPM Sign-off</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.missingPpm}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">POs without a scheduled PPM</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600">
            <span>Overdue PPM Actions</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.totalOverdueActions}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Open tasks past target date</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-violet-600">
            <span>PPM Records Logged</span>
            <ClipboardCheck className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{data.ppmMeetings.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Synced pre-production gates</div>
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
            placeholder="Search PO, buyer, style, or PPM code..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {['ALL', 'BLOCKED', 'WATCH', 'READY'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setRiskFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                riskFilter === f ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f === 'ALL' ? 'All POs' : f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">PO &amp; Style</th>
                <th className="px-3 py-3 font-bold">Buyer</th>
                <th className="px-3 py-3 font-bold text-right">Order Qty</th>
                <th className="px-3 py-3 font-bold">Cut Start / CRD</th>
                <th className="px-3 py-3 font-bold">PPM Reference</th>
                <th className="px-3 py-3 font-bold text-right">11-Pt Checklist</th>
                <th className="px-3 py-3 font-bold text-right">Overdue</th>
                <th className="px-4 py-3 font-bold text-center">Gate Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No buyer orders match this PPM filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.orderId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">{r.orderNumber}</div>
                      <div className="text-[11px] text-slate-500">{r.styleNumber}</div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-300">{r.buyerName}</td>
                    <td className="px-3 py-3 text-right font-mono">{r.orderQty.toLocaleString()}</td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-500">
                      <div>Cut: {r.cuttingStartDate}</div>
                      <div>CRD: {r.shipDate}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">{r.ppmCode || '—'}</div>
                      <div className="text-[10px] text-slate-500">{r.ppmStatus}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold">{r.checklistPct}%</td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-rose-600">{r.overdueActions}</td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          r.riskFlag === 'READY'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : r.riskFlag === 'WATCH'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {r.riskFlag}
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
