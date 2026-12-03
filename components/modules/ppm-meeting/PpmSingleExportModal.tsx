'use client';

import React, { useState } from 'react';
import {
  X,
  Printer,
  FileDown,
  ShieldCheck,
  CheckCircle2,
  CalendarCheck,
  Image,
  PenTool,
  CheckSquare,
  Building2,
} from 'lucide-react';
import { PpmMeetingItem } from '@/lib/types/modules';
import { exportPpmSinglePdf, downloadPpmCsv } from './ppm-export-utils';
import { loadPdfHeaderSettings } from '@/lib/pdf/pdf-header-store';
import { collectPoNumbersFromPpm } from '@/lib/utils/order-lifecycle-utils';

interface PpmSingleExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: PpmMeetingItem | null;
}

export function PpmSingleExportModal({
  isOpen,
  onClose,
  meeting,
}: PpmSingleExportModalProps) {
  const [includeChecklist, setIncludeChecklist] = useState(true);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeSignatures, setIncludeSignatures] = useState(true);

  if (!isOpen || !meeting) return null;

  const pdfSettings = loadPdfHeaderSettings();
  const linkedPos = collectPoNumbersFromPpm(meeting);
  const poDisplay = linkedPos.length > 0 ? linkedPos.join(', ') : meeting.poNumber;
  const isCombined = Boolean(meeting.isCombinedPpm || linkedPos.length > 1);

  const handleExportPdf = () => {
    exportPpmSinglePdf(meeting, {
      includeChecklist,
      includePhotos,
      includeSignatures,
    });
    onClose();
  };

  const handleExportCsv = () => {
    const headers = [
      'Field',
      'Value',
    ];
    const rows = [
      ['PPM Code', meeting.meetingCode],
      ['Meeting Title', meeting.title],
      ['Buyer Name', meeting.buyerName],
      ['Style Number', meeting.styleNumber],
      ['PO Number(s)', poDisplay],
      ['Combined PO Count', String(Math.max(linkedPos.length, 1))],
      ['Product Description', meeting.productName],
      ['Order Quantity (pcs)', String(meeting.orderQuantity)],
      ['Planned Production Start', meeting.plannedProductionStartDate],
      ['Ex-Factory Ship Date', meeting.shipDate || ''],
      ['Quality Standard', meeting.qualityStandard],
      ['Status', meeting.status],
      ['Risk Level', meeting.riskLevel || 'MEDIUM'],
      ['Meeting Date & Time', `${meeting.meetingDate} ${meeting.meetingTime}`],
      ['Venue', meeting.venue],
      ['Chairperson', meeting.chairperson],
      ['Total Attendees', String((meeting.attendance || []).length)],
      ['Total Action Items', String((meeting.actionItems || []).length)],
      ['Checklist Items Count', String((meeting.checklist || []).length)],
      ['Executive Decision', meeting.summaryDecision || ''],
      ['General Remarks', meeting.generalNotes || ''],
    ];

    downloadPpmCsv(
      `${meeting.meetingCode}_Dossier_${meeting.styleNumber}.csv`,
      headers,
      rows
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/50 dark:border-blue-700/50">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Export PPM Quality Dossier
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {meeting.meetingCode} • {meeting.styleNumber}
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

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Record Summary Box */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-500 dark:text-slate-400">Buyer &amp; Style:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {meeting.buyerName} — {meeting.styleNumber}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">
                {isCombined ? `Combined POs (${linkedPos.length}):` : 'PO Number:'}
              </span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400 text-right truncate" title={poDisplay}>
                {poDisplay}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Order Quantity:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {(meeting.orderQuantity || 0).toLocaleString()} pcs
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Planned Start Date:</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                {meeting.plannedProductionStartDate}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400">PPM Gate Status:</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                  meeting.status === 'PASSED'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : meeting.status === 'CONDITIONAL_PASS'
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}
              >
                {meeting.status.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          {/* Section Inclusions Toggle */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Sections to Include in Dossier
            </label>

            <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors text-xs">
              <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200">
                <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>11 Pre-Production Checklist Categories</span>
              </div>
              <input
                type="checkbox"
                checked={includeChecklist}
                onChange={(e) => setIncludeChecklist(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors text-xs">
              <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200">
                <Image className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                <span>
                  Meeting Photos &amp; Technical Mockups ({(meeting.photos || []).length})
                </span>
              </div>
              <input
                type="checkbox"
                checked={includePhotos}
                onChange={(e) => setIncludePhotos(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors text-xs">
              <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200">
                <PenTool className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Official Multi-Department Signatures Block</span>
              </div>
              <input
                type="checkbox"
                checked={includeSignatures}
                onChange={(e) => setIncludeSignatures(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
            </label>
          </div>

          {/* Letterhead Indicator */}
          <div className="p-2.5 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-200/60 dark:border-blue-900/50 flex items-center justify-between text-xs">
            <span className="text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Corporate Header: <strong>{pdfSettings.companyName}</strong>
            </span>
            <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
              VAL/PPM-DOC
            </span>
          </div>

          {/* Export Action Buttons */}
          <div className="space-y-2 pt-2">
            <button
              onClick={handleExportPdf}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print &amp; Download Official PDF Dossier
            </button>

            <button
              onClick={handleExportCsv}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              Export Dossier CSV Data
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
