'use client';

import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Printer,
  FileDown,
  Check,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import { OrderStatusReportRecord } from './order-status-report-types';
import {
  exportOrderStatusExcel,
  exportOrderStatusCsv,
  printOrderStatusReportPdf,
} from './order-status-export-utils';
import {
  loadPdfHeaderSettings,
  getModuleExportConfig,
  getModuleSignatureSettings,
  PdfSignatureMode,
} from '@/lib/pdf/pdf-header-store';

interface OrderStatusExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  allRecords: OrderStatusReportRecord[];
  selectedRecords: OrderStatusReportRecord[];
}

export function OrderStatusExportModal({
  isOpen,
  onClose,
  allRecords,
  selectedRecords,
}: OrderStatusExportModalProps) {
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
    setExportScope(selectedRecords.length > 0 ? 'selected' : 'filtered');
  }, [selectedRecords.length, isOpen]);

  if (!isOpen) return null;

  const activeRecords =
    exportScope === 'selected' && selectedRecords.length > 0 ? selectedRecords : allRecords;

  const totalQty = activeRecords.reduce((s, r) => s + (r.orderQty || 0), 0);
  const totalValue = activeRecords.reduce((s, r) => s + (r.orderValue || 0), 0);
  const totalShipped = activeRecords.reduce((s, r) => s + (r.shippedQty || 0), 0);

  const handleExportExcel = () => {
    exportOrderStatusExcel(activeRecords);
    onClose();
  };

  const handleExportCsv = () => {
    exportOrderStatusCsv(activeRecords);
    onClose();
  };

  const handleExportPdf = () => {
    printOrderStatusReportPdf(activeRecords, { signatureMode });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Export Order Status Report
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buyer Order ledger with WIP stages, BOM fulfillment, FOB value &amp; shipment balance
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

        <div className="px-6 py-2.5 bg-emerald-50/70 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">
              <strong>PDF Settings Linked:</strong> {pdfSettings.companyName || 'Valiant Garments'} &bull;{' '}
              {moduleConfig.fullDocCode} ({pdfSettings.layoutStyle.replace('_', ' ')})
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
            Live Settings
          </span>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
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
                    ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">All Filtered Orders</span>
                  {exportScope === 'filtered' && <Check className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {allRecords.length} buyer orders currently listed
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
                      ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 shadow-2xs'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">Selected Orders</span>
                  {exportScope === 'selected' && <Check className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedRecords.length} specific orders checked
                </p>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
              <Layers className="w-4 h-4 text-emerald-500" />
              <span>
                <strong>{activeRecords.length}</strong> Orders Selected
              </span>
            </div>
            <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300">
              <span>Qty: <strong>{totalQty.toLocaleString()}</strong></span>
              <span>Shipped: <strong className="text-emerald-600 dark:text-emerald-400">{totalShipped.toLocaleString()}</strong></span>
              <span>Value: <strong>${totalValue.toLocaleString()}</strong></span>
            </div>
          </div>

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
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              3. Choose Export Format
            </label>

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
                    High-res landscape Buyer Order &amp; WIP summary with letterhead &amp; sign-off blocks
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold shadow-xs pointer-events-none"
              >
                Print / PDF
              </button>
            </div>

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
                    Formatted spreadsheet with Cutting, Sewing, Finishing, Packing &amp; Shipment columns
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-xs pointer-events-none"
              >
                Export Excel
              </button>
            </div>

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
                    Comma-separated Buyer Order dataset for merchandising &amp; BI systems
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-xs pointer-events-none"
              >
                Export CSV
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Live Synced Order Ledger &bull; Buyer &amp; Order Module</span>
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
