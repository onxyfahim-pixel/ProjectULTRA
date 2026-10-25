'use client';

import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Printer,
  FileDown,
  Check,
  ShieldCheck,
  Calendar,
  Layers,
  Sparkles,
  Sliders,
} from 'lucide-react';
import { DailyProductionReportRecord } from './daily-production-report-types';
import {
  exportDailyProductionExcel,
  exportDailyProductionCsv,
  printDailyProductionReportPdf,
} from './daily-production-export-utils';
import {
  loadPdfHeaderSettings,
  getModuleExportConfig,
  getModuleSignatureSettings,
  PdfSignatureMode,
} from '@/lib/pdf/pdf-header-store';

interface DailyProductionExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  allRecords: DailyProductionReportRecord[];
  selectedRecords: DailyProductionReportRecord[];
}

export function DailyProductionExportModal({
  isOpen,
  onClose,
  allRecords,
  selectedRecords,
}: DailyProductionExportModalProps) {
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>(
    selectedRecords.length > 0 ? 'selected' : 'filtered'
  );

  const pdfSettings = loadPdfHeaderSettings();
  const moduleConfig = getModuleExportConfig(pdfSettings, 'report_analysis', 'register');
  const sigSettings = getModuleSignatureSettings(pdfSettings, 'report_analysis');

  const [signatureMode, setSignatureMode] = useState<PdfSignatureMode>(
    sigSettings.enabled ? sigSettings.mode || 'dual' : 'none'
  );

  React.useEffect(() => {
    if (selectedRecords.length > 0) {
      setExportScope('selected');
    } else {
      setExportScope('filtered');
    }
  }, [selectedRecords.length, isOpen]);

  if (!isOpen) return null;

  const activeRecords =
    exportScope === 'selected' && selectedRecords.length > 0 ? selectedRecords : allRecords;

  const totalTarget = activeRecords.reduce((s, r) => s + (r.target || 0), 0);
  const totalProduction = activeRecords.reduce((s, r) => s + (r.production || 0), 0);
  const netVariance = totalProduction - totalTarget;
  const avgAchieve = totalTarget > 0 ? ((totalProduction / totalTarget) * 100).toFixed(1) : '0.0';

  const handleExportExcel = () => {
    exportDailyProductionExcel(activeRecords);
    onClose();
  };

  const handleExportCsv = () => {
    exportDailyProductionCsv(activeRecords);
    onClose();
  };

  const handleExportPdf = () => {
    printDailyProductionReportPdf(activeRecords, { signatureMode });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Export Daily Production Report
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Detailed 15-hour floor ledger with production &amp; quality metrics
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Linked PDF Header Notice */}
        <div className="px-6 py-2.5 bg-blue-50/70 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/50 flex items-center justify-between text-xs text-blue-900 dark:text-blue-200">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">
              <strong>PDF Settings Linked:</strong> {pdfSettings.companyName || 'Valiant Garments'} &bull; {moduleConfig.fullDocCode} ({pdfSettings.layoutStyle.replace('_', ' ')})
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
            Live Settings
          </span>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Export Scope Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              1. Select Export Scope
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setExportScope('filtered')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  exportScope === 'filtered'
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">All Filtered Records</span>
                  {exportScope === 'filtered' && <Check className="w-4 h-4 text-blue-600" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {allRecords.length} lines currently listed in table
                </p>
              </button>

              <button
                type="button"
                disabled={selectedRecords.length === 0}
                onClick={() => setExportScope('selected')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  selectedRecords.length === 0
                    ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-800'
                    : exportScope === 'selected'
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">Selected Rows</span>
                  {exportScope === 'selected' && <Check className="w-4 h-4 text-blue-600" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedRecords.length} specific lines checked
                </p>
              </button>
            </div>
          </div>

          {/* Quick Summary Pill */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
              <Layers className="w-4 h-4 text-blue-500" />
              <span>
                <strong>{activeRecords.length}</strong> Lines Selected
              </span>
            </div>
            <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300">
              <span>Target: <strong>{totalTarget.toLocaleString()}</strong></span>
              <span>Output: <strong className="text-blue-600 dark:text-blue-400">{totalProduction.toLocaleString()}</strong></span>
              <span>Achieve: <strong className="text-emerald-600 dark:text-emerald-400">{avgAchieve}%</strong></span>
            </div>
          </div>

          {/* Signature Endorsement Mode for PDF */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                2. PDF Authorization Signatures
              </label>
              <span className="text-[10px] text-slate-400">Settings &rarr; Export Templates</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
              {(
                [
                  { id: 'single', label: '1 Sig' },
                  { id: 'dual', label: '2 Sigs' },
                  { id: 'triple', label: '3 Sigs' },
                  { id: 'quad', label: '4 Sigs' },
                  { id: 'none', label: 'None' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSignatureMode(m.id)}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                    signatureMode === m.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Export Action Options */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              3. Choose Export Format
            </label>

            {/* Printable PDF Option */}
            <div
              onClick={handleExportPdf}
              className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-purple-500 dark:hover:border-purple-500 hover:bg-purple-50/30 dark:hover:bg-purple-950/20 transition-all cursor-pointer flex items-center justify-between"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                    Printable PDF Document
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    High-res landscape document with company letterhead, summary cards, and executive sign-off blocks
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold shadow-xs hover:bg-purple-700 transition-colors pointer-events-none"
              >
                Print / PDF
              </button>
            </div>

            {/* Excel Option */}
            <div
              onClick={handleExportExcel}
              className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20 transition-all cursor-pointer flex items-center justify-between"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    Excel Workbook (.XLS)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Comprehensive spreadsheet with formatted KPI rows, all 15 hourly breakdown columns, and auto-totals
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-xs hover:bg-emerald-700 transition-colors pointer-events-none"
              >
                Export Excel
              </button>
            </div>

            {/* CSV Option */}
            <div
              onClick={handleExportCsv}
              className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-all cursor-pointer flex items-center justify-between"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
                  <FileDown className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    CSV Spreadsheet (.CSV)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Lightweight comma-separated format compatible with Python, BI tools, and data warehouses
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-xs hover:bg-blue-700 transition-colors pointer-events-none"
              >
                Export CSV
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Authenticated Floor Sync &bull; ISO 9001 Compliant Audit</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
