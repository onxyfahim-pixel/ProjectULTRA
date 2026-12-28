'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  FlaskConical,
  Gauge,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
} from './extended-reports-sync';

interface LabCalibrationComplianceReportPageProps {
  onBack: () => void;
}

export function LabCalibrationComplianceReportPage({ onBack }: LabCalibrationComplianceReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['testingRecords', 'calibrationDevices'],
    onBack
  );

  const [sectionTab, setSectionTab] = useState<'LAB' | 'CALIBRATION'>('LAB');
  const [searchQuery, setSearchQuery] = useState('');

  const { labRows, calRows, kpis } = useMemo(() => {
    const nowMs = Date.now();
    const labs = data.testingRecords.map((t) => ({
      id: t.id,
      reportNo: t.testReportNo || t.id,
      buyer: t.buyerName || '—',
      style: t.styleNumber || t.fabricBatch || '—',
      testType: t.testType || 'Fabric Test',
      standard: t.testStandard || '—',
      actualResult: t.actualResult || '—',
      verdict: String(t.verdict || 'PENDING').toUpperCase(),
      testDate: t.testDate || '—',
      labName: t.labName || 'In-House Lab',
    }));

    const cals = data.calibrationDevices.map((c) => {
      const dueStr = c.nextDueDate || c.nextCalibrationDate || '';
      const dueMs = dueStr ? Date.parse(dueStr) : NaN;
      const daysLeft = !Number.isNaN(dueMs) ? Math.ceil((dueMs - nowMs) / 86400000) : null;
      let status: 'VALID' | 'DUE_SOON' | 'OVERDUE' = 'VALID';
      if (daysLeft !== null && daysLeft < 0) status = 'OVERDUE';
      else if (daysLeft !== null && daysLeft <= 30) status = 'DUE_SOON';
      return {
        id: c.id,
        tag: c.deviceTag || c.id,
        name: c.deviceName || 'Instrument',
        brand: [c.brandName, c.model].filter(Boolean).join(' ') || '—',
        department: c.department || c.location || 'QA Lab',
        standard: c.standardBasis || 'ISO 17025',
        lastCal: c.lastCalibrationDate || '—',
        nextDue: dueStr || '—',
        daysLeft,
        status,
      };
    });

    const labPassed = labs.filter((l) => l.verdict === 'PASS' || l.verdict === 'PASSED').length;
    const labFailed = labs.filter((l) => l.verdict === 'FAIL' || l.verdict === 'FAILED').length;
    const labPassRate = labs.length > 0 ? Number(((labPassed / labs.length) * 100).toFixed(1)) : 0;

    const calValid = cals.filter((c) => c.status === 'VALID').length;
    const calDueSoon = cals.filter((c) => c.status === 'DUE_SOON').length;
    const calOverdue = cals.filter((c) => c.status === 'OVERDUE').length;
    const calCompliance = cals.length > 0 ? Number((((cals.length - calOverdue) / cals.length) * 100).toFixed(1)) : 100;

    return {
      labRows: labs,
      calRows: cals.sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999)),
      kpis: {
        totalLabs: labs.length,
        labPassRate,
        labFailed,
        totalCals: cals.length,
        calCompliance,
        calDueSoon,
        calOverdue,
        calValid,
      },
    };
  }, [data]);

  const filteredLabs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return labRows;
    return labRows.filter((r) => `${r.reportNo} ${r.buyer} ${r.style} ${r.testType} ${r.standard} ${r.verdict}`.toLowerCase().includes(q));
  }, [labRows, searchQuery]);

  const filteredCals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return calRows;
    return calRows.filter((r) => `${r.tag} ${r.name} ${r.brand} ${r.department} ${r.status}`.toLowerCase().includes(q));
  }, [calRows, searchQuery]);

  const handleExportPdf = () => {
    if (sectionTab === 'LAB') {
      exportGenericReportPdf({
        title: 'LAB TESTING & FABRIC FASTNESS COMPLIANCE REPORT',
        docCode: 'RPT-LAB-15A',
        department: 'Textile Testing Laboratory',
        scopeLabel: 'All Lab Test Reports (AATCC / ISO / ASTM)',
        kpis: [
          { label: 'Total Lab Tests', value: String(kpis.totalLabs), color: '#2563eb' },
          { label: 'Lab Pass Rate', value: `${kpis.labPassRate}%`, color: '#059669' },
          { label: 'Failed Tests', value: String(kpis.labFailed), color: '#dc2626' },
          { label: 'ISO 17025 Cal Compliance', value: `${kpis.calCompliance}%`, color: '#7c3aed' },
        ],
        columns: [
          { label: 'Report #' },
          { label: 'Buyer / Style' },
          { label: 'Test Type' },
          { label: 'Standard' },
          { label: 'Result' },
          { label: 'Date' },
          { label: 'Verdict', align: 'center' },
        ],
        rows: filteredLabs.map((r) => [r.reportNo, `${r.buyer} / ${r.style}`, r.testType, r.standard, r.actualResult, r.testDate, r.verdict]),
      });
    } else {
      exportGenericReportPdf({
        title: 'ISO 17025 EQUIPMENT CALIBRATION COMPLIANCE REPORT',
        docCode: 'RPT-CAL-15B',
        department: 'Metrology & QA Instrumentation',
        scopeLabel: 'All Registered QA Instruments',
        kpis: [
          { label: 'Total Instruments', value: String(kpis.totalCals), color: '#2563eb' },
          { label: 'Compliance %', value: `${kpis.calCompliance}%`, color: '#059669' },
          { label: 'Due Within 30d', value: String(kpis.calDueSoon), color: '#d97706' },
          { label: 'Overdue Instruments', value: String(kpis.calOverdue), color: '#dc2626' },
        ],
        columns: [
          { label: 'Tag #' },
          { label: 'Instrument' },
          { label: 'Department' },
          { label: 'Standard' },
          { label: 'Last Calibrated' },
          { label: 'Next Due' },
          { label: 'Status', align: 'center' },
        ],
        rows: filteredCals.map((r) => [r.tag, `${r.name} (${r.brand})`, r.department, r.standard, r.lastCal, r.nextDue, r.status]),
      });
    }
  };

  const handleExportExcel = () => {
    if (sectionTab === 'LAB') {
      exportGenericReportExcel({
        fileName: 'Lab_Testing_Compliance_Report',
        sheetTitle: 'Lab Testing & Fabric Fastness',
        scopeLabel: 'All Lab Tests',
        columns: ['Report No', 'Buyer', 'Style / Batch', 'Test Type', 'Standard', 'Actual Result', 'Lab Name', 'Date', 'Verdict'],
        rows: filteredLabs.map((r) => [r.reportNo, r.buyer, r.style, r.testType, r.standard, r.actualResult, r.labName, r.testDate, r.verdict]),
      });
    } else {
      exportGenericReportExcel({
        fileName: 'ISO17025_Calibration_Compliance_Report',
        sheetTitle: 'ISO 17025 Calibration Register',
        scopeLabel: 'All QA Instruments',
        columns: ['Device Tag', 'Instrument', 'Brand / Model', 'Department', 'Standard', 'Last Calibration', 'Next Due', 'Days Remaining', 'Status'],
        rows: filteredCals.map((r) => [r.tag, r.name, r.brand, r.department, r.standard, r.lastCal, r.nextDue, r.daysLeft ?? '', r.status]),
      });
    }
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
              Lab Testing &amp; Calibration Compliance (ISO 17025)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Wash fastness, shrinkage &amp; physical testing pass rates + instrument calibration matrix {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-xs font-bold text-white cursor-pointer"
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
          <div className="flex items-center justify-between text-xs font-bold text-cyan-600">
            <span>Lab Test Pass Rate</span>
            <FlaskConical className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.labPassRate}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.totalLabs} tests ({kpis.labFailed} failed)</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>Calibration Compliance</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.calCompliance}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{kpis.totalCals} registered instruments</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600">
            <span>Due Within 30 Days</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.calDueSoon}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Schedule third-party cal</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
            <span>Overdue Instruments</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.calOverdue}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">ISO 17025 audit risk</div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSectionTab('LAB')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              sectionTab === 'LAB' ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Lab Testing ({labRows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('CALIBRATION')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              sectionTab === 'CALIBRATION' ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>ISO 17025 Calibration ({calRows.length})</span>
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={sectionTab === 'LAB' ? 'Search report #, style, buyer, standard...' : 'Search tag, instrument, department...'}
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          {sectionTab === 'LAB' ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-bold">Report #</th>
                  <th className="px-3 py-3 font-bold">Buyer &amp; Style</th>
                  <th className="px-3 py-3 font-bold">Test Type</th>
                  <th className="px-3 py-3 font-bold">Standard</th>
                  <th className="px-3 py-3 font-bold">Actual Result</th>
                  <th className="px-3 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold text-center">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLabs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      No lab test records found.
                    </td>
                  </tr>
                ) : (
                  filteredLabs.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">{r.reportNo}</td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{r.buyer}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{r.style}</div>
                      </td>
                      <td className="px-3 py-3 text-slate-700 dark:text-slate-300">{r.testType}</td>
                      <td className="px-3 py-3 font-mono text-slate-500">{r.standard}</td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">{r.actualResult}</td>
                      <td className="px-3 py-3 font-mono text-slate-500">{r.testDate}</td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            r.verdict.includes('PASS')
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : r.verdict.includes('FAIL')
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {r.verdict}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-bold">Tag &amp; Instrument</th>
                  <th className="px-3 py-3 font-bold">Department</th>
                  <th className="px-3 py-3 font-bold">Standard</th>
                  <th className="px-3 py-3 font-bold">Last Calibrated</th>
                  <th className="px-3 py-3 font-bold">Next Due</th>
                  <th className="px-3 py-3 font-bold text-right">Days Left</th>
                  <th className="px-4 py-3 font-bold text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      No calibration devices found.
                    </td>
                  </tr>
                ) : (
                  filteredCals.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{r.tag}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.name} &bull; {r.brand}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{r.department}</td>
                      <td className="px-3 py-3 font-mono text-slate-500">{r.standard}</td>
                      <td className="px-3 py-3 font-mono text-slate-500">{r.lastCal}</td>
                      <td className="px-3 py-3 font-mono font-semibold text-slate-800 dark:text-slate-200">{r.nextDue}</td>
                      <td className="px-3 py-3 text-right font-mono font-bold">
                        {r.daysLeft === null ? '—' : r.daysLeft < 0 ? `${Math.abs(r.daysLeft)}d overdue` : `${r.daysLeft}d`}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            r.status === 'VALID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : r.status === 'DUE_SOON'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {r.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
