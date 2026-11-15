'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  FileDown,
  X,
  AlertTriangle,
  Wrench,
  Building2,
} from 'lucide-react';
import { BreakdownRepairRecord } from '@/lib/types/machine-maintenance';
import {
  exportBreakdownLogCsv,
  printBreakdownWorkOrder,
} from './machine-maintenance-export-utils';
import { loadPdfHeaderSettings } from '@/lib/pdf/pdf-header-store';

interface BreakdownExportModalProps {
  isOpen: boolean;
  records: BreakdownRepairRecord[];
  onClose: () => void;
}

export function BreakdownExportModal({
  isOpen,
  records,
  onClose,
}: BreakdownExportModalProps) {
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    records[0]?.id || ''
  );

  const pdfSettings = loadPdfHeaderSettings();

  if (!isOpen) return null;

  const handleExportCsv = () => {
    exportBreakdownLogCsv(records, 'breakdown-and-repair-log');
    onClose();
  };

  const handlePrintWorkOrder = () => {
    const target = records.find((r) => r.id === selectedTicketId) || records[0];
    if (target) {
      printBreakdownWorkOrder(target);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Export Work Orders &amp; Breakdown Log
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official Maintenance Work Orders &amp; Stoppage Logs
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
          <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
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

        {/* Target Record for Work Order Print */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Select Breakdown Incident to Print Work Order
          </label>
          <select
            value={selectedTicketId}
            onChange={(e) => setSelectedTicketId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.breakdownTicket} &mdash; {r.machineId} ({r.faultCategory} • {r.repairStatus})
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
              onClick={handlePrintWorkOrder}
              className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs text-center"
            >
              <Printer className="w-6 h-6 text-rose-600" />
              <span className="text-xs font-black">Print Work Order</span>
              <span className="text-[10px] text-rose-600/80">RCA &amp; Spare Parts Breakdown</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs text-center"
            >
              <FileSpreadsheet className="w-6 h-6 text-slate-600 dark:text-slate-400" />
              <span className="text-xs font-black">Export Log (.CSV)</span>
              <span className="text-[10px] text-slate-500">{records.length} breakdown records</span>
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
