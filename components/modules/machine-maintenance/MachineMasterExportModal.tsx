'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  FileDown,
  X,
  CheckCircle2,
  FileText,
  Layers,
} from 'lucide-react';
import { MachineMasterRecord } from '@/lib/types/machine-maintenance';
import {
  exportMachineMasterCsv,
  exportMachineMasterExcel,
  printMachineMasterReport,
} from './machine-maintenance-export-utils';

interface MachineMasterExportModalProps {
  isOpen: boolean;
  machines: MachineMasterRecord[];
  selectedMachines?: MachineMasterRecord[];
  onClose: () => void;
}

export function MachineMasterExportModal({
  isOpen,
  machines,
  selectedMachines = [],
  onClose,
}: MachineMasterExportModalProps) {
  const [exportScope, setExportScope] = useState<'selected' | 'all'>(
    selectedMachines.length > 0 ? 'selected' : 'all'
  );
  const [reportTitle, setReportTitle] = useState('Factory Machine Master Asset Registry');

  if (!isOpen) return null;

  const targetList = exportScope === 'selected' && selectedMachines.length > 0 ? selectedMachines : machines;

  const handleExportCsv = () => {
    exportMachineMasterCsv(targetList, 'machine-master-export');
    onClose();
  };

  const handleExportExcel = () => {
    exportMachineMasterExcel(targetList, 'machine-master-export');
    onClose();
  };

  const handlePrint = () => {
    printMachineMasterReport(targetList, reportTitle);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Export Machine Master</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Download data sheets or print-ready reports</p>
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

        {/* Scope selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Export Scope
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setExportScope('all')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                exportScope === 'all'
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">All Machines</span>
                {exportScope === 'all' && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{machines.length} records in fleet</p>
            </button>

            <button
              type="button"
              disabled={selectedMachines.length === 0}
              onClick={() => setExportScope('selected')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedMachines.length === 0 ? 'opacity-50 cursor-not-allowed' : ''
              } ${
                exportScope === 'selected'
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">Selected Machines</span>
                {exportScope === 'selected' && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {selectedMachines.length} selected in table
              </p>
            </button>
          </div>
        </div>

        {/* Title customization */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Document Title (for PDF/Print)
          </label>
          <input
            type="text"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Action formats */}
        <div className="space-y-3 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Choose Export Format
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleExportExcel}
              className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
              <span className="text-xs font-black">Excel (.XLS)</span>
              <span className="text-[10px] text-emerald-600/80">Formatted Sheets</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              <FileText className="w-6 h-6 text-slate-600 dark:text-slate-400" />
              <span className="text-xs font-black">CSV Data</span>
              <span className="text-[10px] text-slate-500">Raw Data Export</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              <Printer className="w-6 h-6 text-blue-600" />
              <span className="text-xs font-black">Print / PDF</span>
              <span className="text-[10px] text-blue-600/80">ISO Header Registry</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400">
          <span>Targeting {targetList.length} machine asset(s)</span>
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
