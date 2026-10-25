'use client';

import React from 'react';
import {
  X,
  Printer,
  FileSpreadsheet,
  FileDown,
  ShieldCheck,
  Factory,
  Layers,
  Calendar,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ProductionOrder } from '@/lib/types/erp';
import {
  exportSingleProductionOrderPdf,
  exportSingleProductionOrderExcel,
} from './production-export-utils';
import { loadPdfHeaderSettings } from '@/lib/pdf/pdf-header-store';
import {
  calculateRecordTargetQty,
  calculateRecordEfficiency,
  getRecordTop3Defects,
} from '@/lib/db/production-records-store';

interface ProductionSingleExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: ProductionOrder | null;
}

export function ProductionSingleExportModal({
  isOpen,
  onClose,
  order,
}: ProductionSingleExportModalProps) {
  if (!isOpen || !order) return null;

  const pdfSettings = loadPdfHeaderSettings();
  const dailyTarget = calculateRecordTargetQty(order);
  const variance = (order.completedQuantity || 0) - dailyTarget;
  const eff = calculateRecordEfficiency(order);
  const topDefects = getRecordTop3Defects(order);

  const [includeSignatures, setIncludeSignatures] = React.useState<boolean>(
    () => pdfSettings.signatureSettings?.enabled ?? true
  );
  const [signatureMode, setSignatureMode] = React.useState<'dual' | 'triple' | 'single'>(
    () => (pdfSettings.signatureSettings?.mode === 'triple' ? 'triple' : pdfSettings.signatureSettings?.mode === 'single' ? 'single' : 'dual')
  );

  const handleExportPdf = () => {
    exportSingleProductionOrderPdf(order, {
      signatureMode: includeSignatures ? signatureMode : 'none',
    });
    onClose();
  };

  const handleExportExcel = () => {
    exportSingleProductionOrderExcel(order);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden space-y-0 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-400">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold font-mono">{order.orderNumber}</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  {order.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Export daily production log, hourly run &amp; quality defect sheet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Linked PDF Header Notice */}
        <div className="px-5 py-2.5 bg-blue-50 border-b border-blue-100 flex items-center justify-between text-xs text-blue-900">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="truncate">
              <strong>Header Linked from Settings:</strong> {pdfSettings.companyName || 'Valiant Garments'}
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 shrink-0">
            Live Synced
          </span>
        </div>

        <div className="p-5 space-y-4">
          {/* Order Details Preview Box */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-bold text-slate-900">{order.styleName}</div>
                <div className="text-[11px] text-slate-500">
                  Buyer: <strong className="text-blue-700">{order.buyer}</strong> • Ref: {order.styleNumber || '-'}
                </div>
                <div className="text-[11px] text-slate-600 font-medium">
                  {order.sewingLine} ({order.section || 'Sewing Floor'})
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-mono font-bold text-emerald-700">
                  {(order.completedQuantity || 0).toLocaleString()} pcs
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  Daily Target: {dailyTarget.toLocaleString()} pcs
                </div>
                {order.targetQuantity > 0 && (
                  <div className="text-[9px] text-slate-400 font-mono">
                    WIP Order: {(order.targetQuantity || 0).toLocaleString()} pcs
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80 grid grid-cols-3 gap-2 text-[10px] text-slate-600">
              <div>
                <span className="text-slate-400 block">Line Efficiency:</span>
                <span className="font-mono font-bold text-blue-700">{eff}%</span>
              </div>
              <div>
                <span className="text-slate-400 block">DHU / Defect:</span>
                <span className="font-semibold text-amber-700">{order.dhuRate ?? order.defectRate ?? 0}%</span>
              </div>
              <div>
                <span className="text-slate-400 block">Supervisor:</span>
                <span className="font-semibold text-slate-800 truncate block">
                  {order.supervisorName || '-'}
                </span>
              </div>
            </div>

            {/* Top 3 Defects Preview */}
            <div className="pt-2 border-t border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Top Quality Defects:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {topDefects.length > 0 ? (
                  topDefects.map((td, i) => (
                    <span
                      key={td.defectType}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 font-mono"
                    >
                      <span className="text-amber-600">#{i + 1}</span> {td.defectType} ({td.count} pcs)
                    </span>
                  ))
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    ✓ Clean Pass — 0 defects recorded
                  </span>
                )}
              </div>
            </div>

            {/* Review Status & User / Role Indicator */}
            {(order.isReviewed || order.reviewStatus === 'REVIEWED' || order.reviewedBy) ? (
              <div className="pt-2 border-t border-purple-200/60 flex items-center justify-between text-[11px] bg-purple-50/70 -mx-3.5 -mb-2 p-2.5 rounded-b-xl">
                <div className="flex items-center gap-1.5 text-purple-900">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>
                    Reviewed By: <strong className="font-bold text-purple-950">{order.reviewedBy}</strong>
                    <span className="text-purple-700 font-medium"> ({order.reviewedByRole || 'QC Manager'})</span>
                  </span>
                </div>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-200/80 text-purple-800 border border-purple-300">
                  REVIEWED
                </span>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
                <span>Technical Review Status:</span>
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  Pending Review
                </span>
              </div>
            )}
          </div>

          {/* Optional Signature Endorsement Control */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={includeSignatures}
                  onChange={(e) => setIncludeSignatures(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <span>Include Official Signatures at Bottom</span>
              </label>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  includeSignatures
                    ? 'bg-purple-100 text-purple-800 border border-purple-200'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {includeSignatures ? 'Signatures ON' : 'Signatures OFF'}
              </span>
            </div>

            {includeSignatures && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80 text-[11px]">
                <span className="text-slate-500 font-medium">Signature Layout:</span>
                <select
                  value={signatureMode}
                  onChange={(e) => setSignatureMode(e.target.value as any)}
                  className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="dual">Dual (Prepared &amp; Approved)</option>
                  <option value="triple">Triple (Prepared, Checked &amp; Approved)</option>
                  <option value="single">Single (Authorization Only)</option>
                </select>
              </div>
            )}
          </div>

          {/* Export Format Cards */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Choose Export Format
            </label>

            {/* Option 1: PDF */}
            <div
              onClick={handleExportPdf}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/20 transition-all cursor-pointer group flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      PDF Production Sheet
                    </h4>
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                      Printable
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Detailed floor report with hourly output track &amp; top defect log.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 text-xs font-bold text-blue-700 bg-blue-50 group-hover:bg-blue-600 group-hover:text-white rounded-lg transition-colors shrink-0"
              >
                Export PDF
              </button>
            </div>

            {/* Option 2: Excel */}
            <div
              onClick={handleExportExcel}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/20 transition-all cursor-pointer group flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      Excel Workbook
                    </h4>
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      .XLS
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Floor execution workbook with hourly numbers &amp; manpower data.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 group-hover:bg-emerald-600 group-hover:text-white rounded-lg transition-colors shrink-0"
              >
                Export Excel
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
