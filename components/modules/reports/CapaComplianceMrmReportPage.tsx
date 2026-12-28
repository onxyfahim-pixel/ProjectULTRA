'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  ShieldCheck,
  AlertCircle,
  ClipboardCheck,
  Flame,
  DollarSign,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
  formatMoneyUsd,
} from './extended-reports-sync';

interface CapaComplianceMrmReportPageProps {
  onBack: () => void;
}

interface ComplianceItemRow {
  id: string;
  stream: 'CAPA 8D' | 'Customer Claim' | 'ISO / Buyer Audit' | 'FMEA High Risk';
  code: string;
  title: string;
  departmentOrBuyer: string;
  severity: string;
  status: string;
  dueDate: string;
  isOverdue: boolean;
  metricLabel: string;
}

export function CapaComplianceMrmReportPage({ onBack }: CapaComplianceMrmReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['capaRecords', 'customerComplaints', 'auditRecords', 'riskAssessments'],
    onBack
  );

  const [streamFilter, setStreamFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const { rows, kpis } = useMemo(() => {
    const nowMs = Date.now();
    const list: ComplianceItemRow[] = [];

    let openCapas = 0;
    let overdueCapas = 0;
    let closedCapas = 0;

    for (const c of data.capaRecords) {
      const st = String(c.status || 'OPEN').toUpperCase();
      const closed = ['CLOSED', 'VERIFIED', 'COMPLETED'].includes(st);
      const due = c.targetCompletionDate || c.dueDate || c.targetDate || '';
      const overdue = !closed && due ? Date.parse(due) < nowMs : false;
      if (closed) closedCapas++;
      else openCapas++;
      if (overdue) overdueCapas++;

      list.push({
        id: `capa-${c.id}`,
        stream: 'CAPA 8D',
        code: c.capaNumber || c.id,
        title: c.issueTitle || c.problemDescription || 'Corrective Action',
        departmentOrBuyer: c.department || c.processStage || 'QA',
        severity: String(c.severity || 'MAJOR').toUpperCase(),
        status: st,
        dueDate: due || '—',
        isOverdue: overdue,
        metricLabel: c.source || '8D Plan',
      });
    }

    let openClaimsUsd = 0;
    for (const cl of data.customerComplaints) {
      const st = String(cl.status || 'LOGGED').toUpperCase();
      const closed = ['CLOSED', 'SETTLED', 'RESOLVED'].includes(st);
      const amt = Number(cl.claimAmountUSD || 0);
      if (!closed) openClaimsUsd += amt;
      const due = cl.targetResolutionDate || '';
      const overdue = !closed && due ? Date.parse(due) < nowMs : false;

      list.push({
        id: `clm-${cl.id}`,
        stream: 'Customer Claim',
        code: cl.complaintNumber || cl.id,
        title: `${cl.defectCategory || 'Quality Claim'} — ${cl.styleNumber || cl.poNumber || ''}`,
        departmentOrBuyer: cl.buyerName || 'Buyer',
        severity: String(cl.severity || 'MAJOR').toUpperCase(),
        status: st,
        dueDate: due || '—',
        isOverdue: overdue,
        metricLabel: `$${amt.toLocaleString()}`,
      });
    }

    let auditScoreSum = 0;
    let auditPassed = 0;
    for (const a of data.auditRecords) {
      const score = Number(a.scorePercentage ?? 0);
      auditScoreSum += score;
      if (a.isPassed || score >= Number(a.passMarks || 75)) auditPassed++;

      list.push({
        id: `aud-${a.id}`,
        stream: 'ISO / Buyer Audit',
        code: a.auditCode || a.id,
        title: `${a.auditType || a.standard || 'Compliance Audit'}`,
        departmentOrBuyer: a.auditeeDepartment || a.auditorOrganization || 'Factory',
        severity: a.isPassed ? 'PASS' : 'NC FOUND',
        status: a.isPassed ? 'PASSED' : 'ACTION REQUIRED',
        dueDate: a.auditDate || '—',
        isOverdue: false,
        metricLabel: `${score}%`,
      });
    }

    let highRpnCount = 0;
    for (const r of data.riskAssessments) {
      const rpn = Number(r.rpn || 0);
      if (rpn < 120) continue;
      highRpnCount++;
      const st = String(r.status || 'OPEN').toUpperCase();
      const closed = ['CLOSED', 'MITIGATED', 'COMPLETED'].includes(st);
      list.push({
        id: `fmea-${r.id}`,
        stream: 'FMEA High Risk',
        code: r.fmeaCode || r.id,
        title: r.potentialFailureMode || r.title || 'Process Risk',
        departmentOrBuyer: r.department || r.buyer || 'Process',
        severity: rpn >= 200 ? 'CRITICAL' : 'HIGH',
        status: st,
        dueDate: r.targetDate || '—',
        isOverdue: !closed && r.targetDate ? Date.parse(r.targetDate) < nowMs : false,
        metricLabel: `RPN ${rpn}`,
      });
    }

    const totalCapas = openCapas + closedCapas;
    const capaClosureRate = totalCapas > 0 ? Number(((closedCapas / totalCapas) * 100).toFixed(1)) : 100;
    const avgAuditScore =
      data.auditRecords.length > 0 ? Number((auditScoreSum / data.auditRecords.length).toFixed(1)) : 0;

    return {
      rows: list,
      kpis: {
        capaClosureRate,
        openCapas,
        overdueCapas,
        openClaimsUsd,
        avgAuditScore,
        auditPassed,
        totalAudits: data.auditRecords.length,
        highRpnCount,
      },
    };
  }, [data]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (streamFilter !== 'ALL' && r.stream !== streamFilter) return false;
      if (q && !`${r.code} ${r.title} ${r.departmentOrBuyer} ${r.status} ${r.stream}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, streamFilter, searchQuery]);

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'CAPA, CUSTOMER COMPLAINTS & ISO AUDIT CLOSURE REPORT (MRM PACK)',
      docCode: 'RPT-MRM-12',
      department: 'QMS Governance & Compliance',
      scopeLabel: streamFilter === 'ALL' ? 'All Compliance Streams (MRM Consolidated)' : streamFilter,
      kpis: [
        { label: 'CAPA Closure Rate', value: `${kpis.capaClosureRate}%`, color: '#059669' },
        { label: 'Overdue CAPAs', value: String(kpis.overdueCapas), color: '#dc2626' },
        { label: 'Open Buyer Claims', value: formatMoneyUsd(kpis.openClaimsUsd), color: '#7c3aed' },
        { label: 'Avg Audit Score', value: `${kpis.avgAuditScore}%`, color: '#2563eb' },
        { label: 'High FMEA Risks', value: String(kpis.highRpnCount), color: '#d97706' },
      ],
      columns: [
        { label: 'Stream' },
        { label: 'Ref Code' },
        { label: 'Issue / Audit Title' },
        { label: 'Dept / Buyer' },
        { label: 'Severity', align: 'center' },
        { label: 'Status', align: 'center' },
        { label: 'Target / Date' },
        { label: 'Metric', align: 'right' },
      ],
      rows: filtered.map((r) => [
        r.stream,
        r.code,
        r.title,
        r.departmentOrBuyer,
        r.severity,
        r.isOverdue ? `${r.status} (OVERDUE)` : r.status,
        r.dueDate,
        r.metricLabel,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'MRM_CAPA_Compliance_Closure_Report',
      sheetTitle: 'CAPA, Complaints & ISO Audit Closure (MRM)',
      scopeLabel: streamFilter === 'ALL' ? 'All Compliance Streams' : streamFilter,
      columns: ['Stream', 'Ref Code', 'Title', 'Department / Buyer', 'Severity', 'Status', 'Overdue', 'Target Date', 'Key Metric'],
      rows: filtered.map((r) => [
        r.stream,
        r.code,
        r.title,
        r.departmentOrBuyer,
        r.severity,
        r.status,
        r.isOverdue ? 'YES' : 'NO',
        r.dueDate,
        r.metricLabel,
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
              CAPA, Complaints &amp; ISO Audit Closure (MRM Pack)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Consolidated ISO 9001:2015 Management Review compliance pack {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export MRM PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>CAPA Closure %</span>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.capaClosureRate}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.openCapas} currently open</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
            <span>Overdue CAPAs</span>
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.overdueCapas}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Past committed target date</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-purple-600">
            <span>Open Buyer Claims</span>
            <DollarSign className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.openClaimsUsd)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Active claim exposure</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-blue-600">
            <span>Avg Audit Score</span>
            <ClipboardCheck className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.avgAuditScore}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {kpis.auditPassed}/{kpis.totalAudits} audits passed
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600">
            <span>High FMEA Risks</span>
            <Flame className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.highRpnCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Items with RPN ≥ 120</div>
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
            placeholder="Search CAPA #, complaint, audit code, or buyer..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {['ALL', 'CAPA 8D', 'Customer Claim', 'ISO / Buyer Audit', 'FMEA High Risk'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStreamFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                streamFilter === st
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? `All (${rows.length})` : st}
            </button>
          ))}
        </div>
      </div>

      {/* Consolidated Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Stream &amp; Code</th>
                <th className="px-3 py-3 font-bold">Title / Description</th>
                <th className="px-3 py-3 font-bold">Dept / Buyer</th>
                <th className="px-3 py-3 font-bold text-center">Severity</th>
                <th className="px-3 py-3 font-bold text-center">Status</th>
                <th className="px-3 py-3 font-bold">Date / Target</th>
                <th className="px-4 py-3 font-bold text-right">Key Metric</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No compliance records match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {r.stream}
                      </span>
                      <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">{r.code}</div>
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-800 dark:text-slate-200 max-w-xs truncate">
                      {r.title}
                    </td>
                    <td className="px-3 py-3 text-slate-500">{r.departmentOrBuyer}</td>
                    <td className="px-3 py-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        {r.severity}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          r.isOverdue
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : ['CLOSED', 'VERIFIED', 'PASSED', 'SETTLED'].includes(r.status)
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {r.isOverdue ? `${r.status} • OVERDUE` : r.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-500">{r.dueDate}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {r.metricLabel}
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
