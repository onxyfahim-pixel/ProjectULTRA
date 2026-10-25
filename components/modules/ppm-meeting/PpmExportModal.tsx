'use client';

import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Printer,
  FileDown,
  ShieldCheck,
  Check,
  CalendarCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { PpmMeetingItem } from '@/lib/types/modules';
import {
  exportPpmRegisterPdf,
  exportPpmSummaryExcel,
  downloadPpmCsv,
} from './ppm-export-utils';
import { computePpmStats } from '@/lib/db/ppm-meetings-data';
import { loadPdfHeaderSettings } from '@/lib/pdf/pdf-header-store';

interface PpmExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  allMeetings: PpmMeetingItem[];
  selectedMeetings: PpmMeetingItem[];
}

export function PpmExportModal({
  isOpen,
  onClose,
  allMeetings,
  selectedMeetings,
}: PpmExportModalProps) {
  const [exportScope, setExportScope] = useState<'all' | 'selected'>(
    selectedMeetings.length > 0 ? 'selected' : 'all'
  );

  React.useEffect(() => {
    if (selectedMeetings.length > 0) {
      setExportScope('selected');
    } else {
      setExportScope('all');
    }
  }, [selectedMeetings.length, isOpen]);

  if (!isOpen) return null;

  const targetMeetings =
    exportScope === 'selected' && selectedMeetings.length > 0
      ? selectedMeetings
      : allMeetings;

  const stats = computePpmStats(targetMeetings);
  const pdfSettings = loadPdfHeaderSettings();

  const handleExportPdf = () => {
    const scopeLabel =
      exportScope === 'selected'
        ? `Selected PPM Meetings (${targetMeetings.length} of ${allMeetings.length} Records)`
        : `All Active PPM Sessions (${allMeetings.length} Records)`;
    exportPpmRegisterPdf(targetMeetings, scopeLabel);
    onClose();
  };

  const handleExportExcel = () => {
    const scopeLabel =
      exportScope === 'selected'
        ? `Selected PPM Meetings (${targetMeetings.length} of ${allMeetings.length} Records)`
        : `All Active PPM Sessions (${allMeetings.length} Records)`;
    exportPpmSummaryExcel(targetMeetings, scopeLabel);
    onClose();
  };

  const handleExportCsv = () => {
    const headers = [
      'PPM Code',
      'Meeting Title',
      'Buyer Name',
      'Style Number',
      'PO Number',
      'Product Name',
      'Order Quantity',
      'FOB Price',
      'Currency',
      'Planned Production Start',
      'Meeting Date',
      'Meeting Time',
      'Venue',
      'Chairperson',
      'Status',
      'Risk Level',
      'Total Actions',
      'Checklist Total',
      'Checklist Approved',
      'Created By',
      'Created At',
    ];

    const rows = targetMeetings.map((m) => [
      m.meetingCode,
      m.title,
      m.buyerName,
      m.styleNumber,
      m.poNumber,
      m.productName,
      m.orderQuantity,
      m.fobPrice || '',
      m.currency || 'USD',
      m.plannedProductionStartDate,
      m.meetingDate,
      m.meetingTime,
      m.venue,
      m.chairperson,
      m.status,
      m.riskLevel || 'MEDIUM',
      (m.actionItems || []).length,
      (m.checklist || []).length,
      (m.checklist || []).filter((c) => c.status === 'APPROVED' || c.status === 'VERIFIED').length,
      m.createdBy,
      m.createdAt,
    ]);

    downloadPpmCsv(
      `PPM_Meeting_Register_${new Date().toISOString().split('T')[0]}.csv`,
      headers,
      rows
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/50 dark:border-blue-700/50">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Export PPM Master Register
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                  ISO 9001:2015
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generate high-resolution PDF dossier register, Excel spreadsheet, or raw CSV data.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Export Scope Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              Export Scope
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  exportScope === 'all'
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 text-blue-950 dark:text-blue-200 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="exportScope"
                  value="all"
                  checked={exportScope === 'all'}
                  onChange={() => setExportScope('all')}
                  className="mt-0.5 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    All Active Records ({allMeetings.length})
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Export entire Pre-Production Meeting registry across all styles.
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  exportScope === 'selected'
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 text-blue-950 dark:text-blue-200 ring-2 ring-blue-500/20'
                    : selectedMeetings.length === 0
                    ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="exportScope"
                  value="selected"
                  disabled={selectedMeetings.length === 0}
                  checked={exportScope === 'selected'}
                  onChange={() => setExportScope('selected')}
                  className="mt-0.5 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Selected Only ({selectedMeetings.length})
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedMeetings.length > 0
                      ? `Export only the ${selectedMeetings.length} ticked meetings.`
                      : 'Tick checkboxes in table to enable selected export.'}
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Scope Statistics Mini-Grid */}
          <div className="grid grid-cols-4 gap-2.5 p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="text-center">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide block">
                Total Sessions
              </span>
              <span className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                {targetMeetings.length}
              </span>
            </div>
            <div className="text-center border-l border-slate-200 dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide block">
                Passed Bulk
              </span>
              <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                {stats.passedMeetings}
              </span>
            </div>
            <div className="text-center border-l border-slate-200 dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide block">
                Pending Actions
              </span>
              <span className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                {stats.pendingActionsMeetings}
              </span>
            </div>
            <div className="text-center border-l border-slate-200 dark:border-slate-700">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide block">
                Overdue Actions
              </span>
              <span className="text-base font-extrabold text-rose-600 dark:text-rose-400">
                {stats.overdueActions}
              </span>
            </div>
          </div>

          {/* Letterhead Preview Notice */}
          <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-200/60 dark:border-blue-900/50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                Exporting with official company letterhead: <strong>{pdfSettings.companyName}</strong>
              </span>
            </div>
            <span className="font-mono text-[10px] text-blue-700 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 rounded">
              PPM-REG-2026
            </span>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2">
            <button
              onClick={handleExportPdf}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-blue-200 dark:border-blue-800/80 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors shadow-xs group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Printer className="w-4 h-4 text-white" />
                <div className="text-left">
                  <div>Print &amp; Export Official PDF Master Register</div>
                  <div className="text-[10px] text-blue-100 font-normal">
                    Landscape formatted PDF with ISO 9001:2015 corporate header, KPIs &amp; meeting matrix.
                  </div>
                </div>
              </div>
              <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded">PDF</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 font-semibold text-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <div className="text-left">
                  <div>Export Microsoft Excel (.XLS) Spreadsheet</div>
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-normal">
                    Formatted multi-column workbook with KPI summaries and color status codes.
                  </div>
                </div>
              </div>
              <span className="text-[11px] bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded font-mono">
                XLS
              </span>
            </button>

            <button
              onClick={handleExportCsv}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <FileDown className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <div className="text-left">
                  <div>Download Raw CSV Data (.CSV)</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                    Raw UTF-8 comma-separated text compatible with PowerBI, Python, and ERP systems.
                  </div>
                </div>
              </div>
              <span className="text-[11px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-mono">
                CSV
              </span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
