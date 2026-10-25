'use client';

import React, { useState } from 'react';
import {
  X,
  FileDown,
  Printer,
  FileSpreadsheet,
  Table2,
  CheckCircle2,
  Building2,
  ShieldAlert,
  AlertTriangle,
  Layers,
  Image as ImageIcon,
  Users,
  Settings2,
  BookOpen,
} from 'lucide-react';
import { RiskFmeaItem } from '@/lib/types/modules';
import {
  exportSingleRiskPdf,
  exportSingleRiskExcel,
  downloadRiskCsv,
  buildSingleRiskCsvData,
} from './risk-assessment-export-utils';
import { getRiskLevel } from './riskAssessmentData';
import { loadPdfHeaderSettings, getModuleExportConfig, PdfSignatureMode } from '@/lib/pdf/pdf-header-store';

interface RiskAssessmentSingleExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: RiskFmeaItem | null;
}

export function RiskAssessmentSingleExportModal({
  isOpen,
  onClose,
  record,
}: RiskAssessmentSingleExportModalProps) {
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const pdfSettings = loadPdfHeaderSettings();

  // Export options
  const [includeSignatures, setIncludeSignatures] = useState<boolean>(
    pdfSettings.signatureSettings?.enabled ?? true
  );
  const [signatureMode, setSignatureMode] = useState<PdfSignatureMode>(
    pdfSettings.signatureSettings?.mode || 'triple'
  );

  const hasSectionRisks = Array.isArray(record?.sectionRisks) && record.sectionRisks.length > 0;
  const hasPhotos = Boolean(record?.productImage) || Boolean(record?.processImage);
  const hasCft = Array.isArray(record?.assessorTeam) && record.assessorTeam.length > 0;

  const [includeSectionRisks, setIncludeSectionRisks] = useState<boolean>(true);
  const [includeVisualEvidence, setIncludeVisualEvidence] = useState<boolean>(true);
  const [includeRubricDetails, setIncludeRubricDetails] = useState<boolean>(true);
  const [includeCftTeam, setIncludeCftTeam] = useState<boolean>(true);

  if (!isOpen || !record) return null;

  const moduleConfig = getModuleExportConfig(pdfSettings, 'risk_assessment', 'single', record.fmeaCode);
  const docCode = moduleConfig.fullDocCode;
  const rpn = record.rpn || (record.severity || 1) * (record.occurrence || 1) * (record.detection || 1);
  const level = record.riskLevel || getRiskLevel(rpn, record.severity || 1);

  // Handle PDF Export
  const handlePdfExport = () => {
    setIsExporting('pdf');
    try {
      exportSingleRiskPdf(record, {
        signatureMode: includeSignatures ? signatureMode : 'none',
        includeVisualEvidence,
        includeSectionRisks,
        includeRubricDetails,
        includeCftTeam,
      });
    } finally {
      setIsExporting(null);
    }
  };

  // Handle Excel Export
  const handleExcelExport = () => {
    setIsExporting('excel');
    try {
      exportSingleRiskExcel(record, {
        includeSectionRisks,
        includeRubricDetails,
        includeSignatures,
      });
    } finally {
      setIsExporting(null);
    }
  };

  // Handle CSV Export
  const handleCsvExport = () => {
    setIsExporting('csv');
    try {
      const { headers, rows } = buildSingleRiskCsvData(record);
      downloadRiskCsv(`Risk_FMEA_${record.fmeaCode}_${record.styleNumber || 'Record'}`, headers, rows);
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-linear-to-r from-slate-50 via-white to-blue-50/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-xs">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Export Detailed FMEA Risk Dossier
                </h3>
                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  {docCode}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono">
                {record.fmeaCode} • {record.styleNumber || 'Standard'} {record.orderNumber ? `(PO: ${record.orderNumber})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* LIVE HEADER SYNC BADGE */}
          <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4 h-4 text-blue-700" />
              <div>
                <span className="text-xs font-bold text-blue-950 block">
                  {pdfSettings.companyName}
                </span>
                <span className="text-[10px] text-blue-700 font-medium">
                  {pdfSettings.isoStandardBadge || 'ISO 9001:2015 & Pre-Production FMEA Protocol'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Header Synced</span>
            </div>
          </div>

          {/* RECORD SUMMARY PREVIEW */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-slate-900 block">
                  {record.styleNumber ? `${record.styleNumber} — ` : ''}{record.title || record.processStep}
                </span>
                <span className="text-[11px] text-slate-500">
                  Buyer: {record.buyer || 'Global'}{record.orderNumber ? ` • PO: ${record.orderNumber}` : ''}
                  {record.season ? ` • ${record.season}` : ''}
                  {record.orderQuantity ? ` • ${record.orderQuantity.toLocaleString()} pcs` : ''}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                  level === 'CRITICAL'
                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                    : level === 'HIGH'
                    ? 'bg-orange-100 text-orange-800 border border-orange-200'
                    : level === 'MEDIUM'
                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{level} (RPN {rpn})</span>
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 space-y-1">
              <div>
                <span className="text-blue-900 font-bold">Process Step:</span>{' '}
                <span className="text-slate-800">{record.processStep}</span>
              </div>
              <div>
                <span className="text-rose-700 font-bold">Potential Failure Mode:</span>{' '}
                <span className="text-slate-800">{record.potentialFailureMode}</span>
              </div>
              {record.potentialEffect && (
                <div>
                  <span className="text-slate-500 font-bold">Effect:</span>{' '}
                  <span className="text-slate-600">{record.potentialEffect}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <div className="p-2 rounded-lg bg-white border border-slate-200 text-center">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Severity / Occ / Det</span>
                <span className="font-bold text-slate-800 font-mono">
                  S{record.severity} · O{record.occurrence} · D{record.detection}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-200 text-center">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Responsible Lead</span>
                <span className="font-semibold text-slate-800 truncate block">{record.responsibleLead}</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-200 text-center">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Multi-Section Risks</span>
                <span className="font-bold text-indigo-700 font-mono">
                  {hasSectionRisks ? `${record.sectionRisks!.length} Points` : 'Single Risk'}
                </span>
              </div>
            </div>
          </div>

          {/* EXPORT DETAIL INCLUSIONS CONFIGURATION */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center gap-2 pb-1 border-b border-slate-200 text-xs font-bold text-slate-800 uppercase tracking-wider">
              <Settings2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Export Detail Options &amp; Scope</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {/* Toggle 1: Section Risks */}
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-blue-300 transition-colors">
                <input
                  type="checkbox"
                  checked={includeSectionRisks}
                  onChange={(e) => setIncludeSectionRisks(e.target.checked)}
                  disabled={!hasSectionRisks}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block">Section Risk Breakdown</span>
                  <span className="text-[10px] text-slate-500">
                    {hasSectionRisks ? `${record.sectionRisks!.length} evaluated points` : 'No section points'}
                  </span>
                </div>
              </label>

              {/* Toggle 2: Visual Evidence */}
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-blue-300 transition-colors">
                <input
                  type="checkbox"
                  checked={includeVisualEvidence}
                  onChange={(e) => setIncludeVisualEvidence(e.target.checked)}
                  disabled={!hasPhotos}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block">Product &amp; Process Photos</span>
                  <span className="text-[10px] text-slate-500">
                    {hasPhotos ? 'Attached evidence photos' : 'No photos attached'}
                  </span>
                </div>
              </label>

              {/* Toggle 3: Rubric Definitions */}
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-blue-300 transition-colors">
                <input
                  type="checkbox"
                  checked={includeRubricDetails}
                  onChange={(e) => setIncludeRubricDetails(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block">FMEA Rubric Definitions</span>
                  <span className="text-[10px] text-slate-500">AIAG/VDA Severity, Occ, Det text</span>
                </div>
              </label>

              {/* Toggle 4: CFT Evaluation Team */}
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-blue-300 transition-colors">
                <input
                  type="checkbox"
                  checked={includeCftTeam}
                  onChange={(e) => setIncludeCftTeam(e.target.checked)}
                  disabled={!hasCft}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block">CFT Evaluation Team</span>
                  <span className="text-[10px] text-slate-500">
                    {hasCft ? `${record.assessorTeam!.length} cross-functional members` : 'No team members'}
                  </span>
                </div>
              </label>
            </div>

            {/* Signature Configuration Toggle */}
            <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={includeSignatures}
                  onChange={(e) => setIncludeSignatures(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <span>Include Official Signatures at Bottom</span>
              </label>

              {includeSignatures && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-[11px] font-medium">Layout:</span>
                  <select
                    value={signatureMode}
                    onChange={(e) => setSignatureMode(e.target.value as any)}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <option value="triple">Triple (Assessor, Production &amp; QA Dir)</option>
                    <option value="dual">Dual (Assessor &amp; QA Lead)</option>
                    <option value="single">Single (Authorization Only)</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* EXPORT FORMATS */}
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2.5">
              Available Formats
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* PDF DOSSIER */}
              <div className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/20 transition-all flex flex-col justify-between group">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center mb-2.5">
                    <Printer className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">PDF Technical Dossier</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Printable FMEA sheet with order details, photos, matrix &amp; section breakdown
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePdfExport}
                  disabled={isExporting !== null}
                  className="mt-3 w-full py-1.5 px-2.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isExporting === 'pdf' ? 'Preparing...' : 'Print PDF Dossier'}</span>
                </button>
              </div>

              {/* EXCEL REPORT */}
              <div className="p-3.5 rounded-xl border border-slate-200 hover:border-emerald-400 bg-white hover:bg-emerald-50/20 transition-all flex flex-col justify-between group">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2.5">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Excel Workbook (.xls)</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Full spreadsheet with order specs, RPN scores &amp; complete section rows
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExcelExport}
                  disabled={isExporting !== null}
                  className="mt-3 w-full py-1.5 px-2.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{isExporting === 'excel' ? 'Exporting...' : 'Export Excel (.xls)'}</span>
                </button>
              </div>

              {/* CSV DATA */}
              <div className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/20 transition-all flex flex-col justify-between group">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-2.5">
                    <Table2 className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">Multi-Row CSV Data</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    32-column dataset containing primary risk + all section risk items
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCsvExport}
                  disabled={isExporting !== null}
                  className="mt-3 w-full py-1.5 px-2.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>{isExporting === 'csv' ? 'Exporting...' : 'Export CSV (.csv)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            FMEA Quality System • Doc Code {docCode}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
