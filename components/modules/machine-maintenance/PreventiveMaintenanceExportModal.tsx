'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  FileDown,
  X,
  CheckCircle2,
  FileText,
  Calendar,
  Building2,
} from 'lucide-react';
import { PreventiveMaintenanceRecord } from '@/lib/types/machine-maintenance';
import {
  exportPreventiveMaintenanceCsv,
  printPreventiveMaintenanceChecklist,
} from './machine-maintenance-export-utils';
import { loadPdfHeaderSettings } from '@/lib/pdf/pdf-header-store';

interface PreventiveMaintenanceExportModalProps {
  isOpen: boolean;
  records: PreventiveMaintenanceRecord[];
  onClose: () => void;
}

export function PreventiveMaintenanceExportModal({
  isOpen,
  records,
  onClose,
}: PreventiveMaintenanceExportModalProps) {
  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    records[0]?.id || ''
  );

  const pdfSettings = loadPdfHeaderSettings();

  if (!isOpen) return null;

  const handleExportCsv = () => {
    exportPreventiveMaintenanceCsv(records, 'preventive-maintenance-schedules');
    onClose();
  };

  const handlePrintChecklist = () => {
    const target = records.find((r) => r.id === selectedRecordId) || records[0];
    if (target) {
      printPreventiveMaintenanceChecklist(target);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Export Preventive Maintenance
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                11-Point Inspection Checklist &amp; Maintenance Schedule
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PDF Header Sync Banner */}
        <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
              {pdfSettings.companyName || 'Apex Textile & Apparel Mills Ltd.'}
            </div>
            <div className="text-[11px] text-slate-400">
              Synced with Organization PDF Letterhead settings
            </div>
          </div>
        </div>

        {/* Target Record for Checklist Print */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Select Record to Print Official 11-Point Checklist
          </label>
          <select
            value={selectedRecordId}
            onChange={(e) => setSelectedRecordId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.pmCode} — {r.machineId} ({r.frequency} • Due: {r.dueDate})
              </option>
            ))}
          </select>
        </div>

        {/* Action formats */}
        <div className="space-y-3 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Export Options
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handlePrintChecklist}
              className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs text-center"
            >
              <Printer className="w-6 h-6 text-emerald-600" />
              <span className="text-xs font-black">Print 11-Pt Checklist</span>
              <span className="text-[10px] text-emerald-600/80">ISO 9001 Compliance Sheet</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs text-center"
            >
              <FileSpreadsheet className="w-6 h-6 text-slate-600 dark:text-slate-400" />
              <span className="text-xs font-black">Export All PMs (.CSV)</span>
              <span className="text-[10px] text-slate-500">{records.length} schedule records</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
