'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  FileDown,
  X,
  CheckCircle2,
  FileText,
  Building2,
  Boxes,
  ShieldCheck,
  Layers,
  Wrench,
} from 'lucide-react';
import { MachineMasterRecord } from '@/lib/types/machine-maintenance';
import {
  exportMachineMasterCsv,
  exportMachineMasterExcel,
  printMachineMasterReport,
} from './machine-maintenance-export-utils';
import { loadPdfHeaderSettings } from '@/lib/pdf/pdf-header-store';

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
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const pdfSettings = loadPdfHeaderSettings();

  if (!isOpen) return null;

  const targetList =
    exportScope === 'selected' && selectedMachines.length > 0 ? selectedMachines : machines;

  const totalAllUnits = machines.reduce((sum, m) => sum + (m.quantity || 1), 0);
  const totalTargetUnits = targetList.reduce((sum, m) => sum + (m.quantity || 1), 0);
  const operationalUnits = targetList
    .filter((m) => m.currentCondition === 'OPERATIONAL')
    .reduce((sum, m) => sum + (m.quantity || 1), 0);
  const maintenanceUnits = targetList
    .filter((m) => m.currentCondition !== 'OPERATIONAL')
    .reduce((sum, m) => sum + (m.quantity || 1), 0);
  const totalValuation = targetList.reduce(
    (sum, m) => sum + (m.purchasePriceUSD || 0) * (m.quantity || 1),
    0
  );

  const handleExportCsv = () => {
    setIsExporting('csv');
    try {
      exportMachineMasterCsv(targetList, 'machine-master-export');
      onClose();
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportExcel = () => {
    setIsExporting('excel');
    try {
      exportMachineMasterExcel(targetList, 'machine-master-export');
      onClose();
    } finally {
      setIsExporting(null);
    }
  };

  const handleDetailedPdf = () => {
    setIsExporting('pdf');
    try {
      printMachineMasterReport(targetList, reportTitle);
      onClose();
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-xs">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Detailed Export &amp; Asset Reports
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official ISO machinery registry, physical quantity breakdown &amp; Excel sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Synchronized Header Info Strip */}
        <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              Header Sync:{' '}
              <strong className="text-slate-900 dark:text-white">
                {pdfSettings.companyName || 'Valiant Apparel Group'}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 font-bold">
            Doc: VAL-ENG-MC-001
          </div>
        </div>

        {/* Scope selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Select Export Scope
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setExportScope('all')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                exportScope === 'all'
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 ring-2 ring-blue-500/20 shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">All Fleet Machines</span>
                {exportScope === 'all' && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {machines.length} records ({totalAllUnits} physical units)
              </p>
            </button>

            <button
              type="button"
              disabled={selectedMachines.length === 0}
              onClick={() => setExportScope('selected')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedMachines.length === 0 ? 'opacity-50 cursor-not-allowed' : ''
              } ${
                exportScope === 'selected'
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 ring-2 ring-blue-500/20 shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">Selected Machines</span>
                {exportScope === 'selected' && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {selectedMachines.length > 0
                  ? `${selectedMachines.length} records (${selectedMachines.reduce((sum, m) => sum + (m.quantity || 1), 0)} units)`
                  : 'None selected in table'}
              </p>
            </button>
          </div>
        </div>

        {/* Scope Summary KPI Strip */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            Target Scope Summary Metrics
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Total Units</div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                {totalTargetUnits}
              </div>
              <div className="text-[10px] text-slate-400">{targetList.length} entries</div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Operational</div>
              <div className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {operationalUnits}
              </div>
              <div className="text-[10px] text-emerald-500/80 font-medium">
                {totalTargetUnits > 0 ? Math.round((operationalUnits / totalTargetUnits) * 100) : 100}% ready
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold text-slate-400 uppercase">In Repair</div>
              <div className="text-base font-black text-rose-600 dark:text-rose-400 mt-0.5">
                {maintenanceUnits}
              </div>
              <div className="text-[10px] text-rose-500/80 font-medium">Service / Stop</div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Fleet Value</div>
              <div className="text-sm font-black text-blue-600 dark:text-blue-400 mt-0.5">
                ${(totalValuation / 1000).toFixed(1)}k
              </div>
              <div className="text-[10px] text-slate-400 font-mono">USD Book Value</div>
            </div>
          </div>
        </div>

        {/* Title customization */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Document Title (for Detailed PDF &amp; Print)
          </label>
          <input
            type="text"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Action formats */}
        <div className="space-y-2 pt-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Select Export Output Format
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Detailed PDF */}
            <button
              type="button"
              onClick={handleDetailedPdf}
              disabled={isExporting !== null}
              className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs group"
            >
              <Printer className="w-6 h-6 text-blue-600 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-black">Detailed PDF</span>
              <span className="text-[10px] text-blue-600/80">ISO Header &amp; Quantities</span>
            </button>

            {/* Excel */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting !== null}
              className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs group"
            >
              <FileSpreadsheet className="w-6 h-6 text-emerald-600 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-black">Excel (.XLS)</span>
              <span className="text-[10px] text-emerald-600/80">Multi-Column Breakdown</span>
            </button>

            {/* CSV */}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting !== null}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs group"
            >
              <FileText className="w-6 h-6 text-slate-600 dark:text-slate-400 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-black">CSV Raw</span>
              <span className="text-[10px] text-slate-500">Universal Spreadsheet</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400">
          <span>Targeting {targetList.length} machine asset(s) ({totalTargetUnits} units)</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
