'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit,
  Printer,
  Copy,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  Building2,
  Users,
  CheckSquare,
  FileText,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  ShoppingBag,
  Layers,
  Image as ImageIcon,
  Check,
  Download,
  Eye,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  UserCheck,
  Camera,
  History,
  FileSpreadsheet,
} from 'lucide-react';
import {
  PpmMeetingItem,
  PpmStatus,
  PpmChecklistItem,
  PpmAttendee,
  PpmActionItem,
  PpmPhotoAttachment,
  PpmChecklistCategory,
  PpmActionStatus,
} from '@/lib/types/modules';
import { PPM_CHECKLIST_CATEGORIES } from '@/lib/db/ppm-meetings-data';
import { RecordAuditHistory } from '@/components/ui/RecordAuditHistory';
import { useModulePermission } from '@/hooks/use-module-permission';
import { collectPoNumbersFromPpm } from '@/lib/utils/order-lifecycle-utils';

interface PpmMeetingDetailsPageProps {
  meeting: PpmMeetingItem;
  onBack: () => void;
  onEdit: (meeting: PpmMeetingItem) => void;
  onDuplicate: (meeting: PpmMeetingItem) => void;
  onDelete: (meeting: PpmMeetingItem) => void;
  onExportSingle: (meeting: PpmMeetingItem) => void;
  onUpdateMeeting: (updated: PpmMeetingItem) => void;
  showToast: (msg: string) => void;
}

export function PpmMeetingDetailsPage({
  meeting,
  onBack,
  onEdit,
  onDuplicate,
  onDelete,
  onExportSingle,
  onUpdateMeeting,
  showToast,
}: PpmMeetingDetailsPageProps) {
  const { canCreate, canEdit, canDelete, canExport } = useModulePermission('ppm_meeting');

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);
  const [checklistFilter, setChecklistFilter] = useState<string>('ALL');
  const [previewPhoto, setPreviewPhoto] = useState<PpmPhotoAttachment | null>(null);

  // Status Badge Helper
  const getStatusBadge = (st: PpmStatus) => {
    switch (st) {
      case 'PASSED':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'CONDITIONAL_PASS':
        return 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800';
      case 'ACTIONS_PENDING':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'REJECTED':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      case 'SCHEDULED':
      case 'IN_PROGRESS':
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  const getRiskBadge = (risk: string = 'LOW') => {
    switch (risk) {
      case 'CRITICAL':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300';
      case 'HIGH':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300';
      case 'MEDIUM':
        return 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border-sky-300';
      default:
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300';
    }
  };

  // Checklist Calculations
  const totalChecklist = (meeting.checklist || []).length;
  const approvedChecklist = (meeting.checklist || []).filter(
    (c) => c.status === 'APPROVED' || c.status === 'VERIFIED'
  ).length;
  const checklistPercent = totalChecklist > 0 ? Math.round((approvedChecklist / totalChecklist) * 100) : 0;

  // Actions Calculations
  const totalActions = (meeting.actionItems || []).length;
  const completedActions = (meeting.actionItems || []).filter((a) => a.status === 'COMPLETED').length;
  const today = new Date().toISOString().split('T')[0];
  const overdueActions = (meeting.actionItems || []).filter(
    (a) => a.status !== 'COMPLETED' && a.deadline < today
  ).length;

  // Attendance Calculations
  const totalAttendees = (meeting.attendance || []).length;
  const presentAttendees = (meeting.attendance || []).filter((a) => a.status === 'PRESENT').length;

  // Linked POs (Single or Combined Multi-PO)
  const linkedPoNumbers = collectPoNumbersFromPpm(meeting);
  const combinedOrders = meeting.combinedOrders || [];
  const isCombinedPpm = Boolean(meeting.isCombinedPpm || linkedPoNumbers.length > 1 || combinedOrders.length > 1);

  // Toggle Action Status directly from detail page
  const handleToggleActionStatus = (actionId: string) => {
    if (!canEdit) return;
    const updated = {
      ...meeting,
      actionItems: (meeting.actionItems || []).map((a) => {
        if (a.id !== actionId) return a;
        const next: PpmActionStatus = a.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
        return {
          ...a,
          status: next,
          completedDate: next === 'COMPLETED' ? today : undefined,
        };
      }),
    };
    onUpdateMeeting(updated);
    showToast('Action item status updated!');
  };

  // Filtered Checklist
  const filteredChecklist = (meeting.checklist || []).filter((c) => {
    if (checklistFilter === 'ALL') return true;
    if (checklistFilter === 'PENDING_ONLY') return c.status !== 'APPROVED' && c.status !== 'VERIFIED';
    return c.category === checklistFilter;
  });

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-6 pb-20">
      {/* ─── TOP ACTION BAR (Clean & Non-Sticky like Buyer & Order module) ─── */}
      <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            title="Back to PPM Register"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900 dark:text-white font-mono">
                {meeting.meetingCode}
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadge(meeting.status)}`}>
                {meeting.status.replace(/_/g, ' ')}
              </span>
              {isCombinedPpm && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  <Layers className="w-3 h-3" />
                  <span>Combined ({Math.max(linkedPoNumbers.length, combinedOrders.length)} POs)</span>
                </span>
              )}
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getRiskBadge(meeting.riskLevel)}`}>
                RISK: {meeting.riskLevel || 'LOW'}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                <Calendar className="w-3 h-3 text-slate-400" />
                <span>{meeting.meetingDate}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {meeting.buyerName} • Style: {meeting.styleNumber} • PO: {linkedPoNumbers.length > 0 ? linkedPoNumbers.join(', ') : meeting.poNumber}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {canExport && (
            <button
              type="button"
              onClick={() => onExportSingle(meeting)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 shadow-2xs hover:shadow-xs transition-colors cursor-pointer"
              title="Export complete PPM dossier PDF"
            >
              <Printer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Export Dossier PDF</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={() => onDuplicate(meeting)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
              title="Duplicate meeting for re-PPM or related style"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(meeting)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit Session</span>
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(meeting)}
              className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Delete record"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ─── 1. LINKED ORDER & PRODUCTION SPECIFICATION ─── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-5">
          {meeting.productImage ? (
            <img
              src={meeting.productImage}
              alt={meeting.styleNumber}
              className="w-24 h-24 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs"
            />
          ) : (
            <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
              <ShoppingBag className="w-10 h-10 opacity-40" />
            </div>
          )}

          <div className="flex-1 space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="font-bold text-slate-900 dark:text-white text-base">
                {meeting.buyerName}
              </span>
              {meeting.brand && (
                <span className="text-slate-400 font-medium">• {meeting.brand}</span>
              )}
              <span className="font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/80 px-2.5 py-0.5 rounded-lg border border-blue-200 dark:border-blue-800">
                Style #{meeting.styleNumber}
              </span>
              {linkedPoNumbers.length > 1 ? (
                linkedPoNumbers.map((po) => (
                  <span
                    key={po}
                    className="font-mono font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800"
                  >
                    PO #{po}
                  </span>
                ))
              ) : (
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  PO #{meeting.poNumber}
                </span>
              )}
              {meeting.status === 'PASSED' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>PPM Gate Passed — Cleared for Bulk</span>
                </span>
              )}
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
              {meeting.productName}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-600 dark:text-slate-400 pt-1">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Order Quantity</span>
                <strong className="text-slate-900 dark:text-white font-mono text-sm">
                  {(meeting.orderQuantity || 0).toLocaleString()} pcs
                </strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Planned Bulk Start</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                  {meeting.plannedProductionStartDate}
                </strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Target Ship Date</span>
                <strong className="text-slate-700 dark:text-slate-300 font-mono text-sm">
                  {meeting.shipDate || 'Pending Final Schedule'}
                </strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Quality Standard</span>
                <strong className="text-slate-800 dark:text-slate-200 text-xs">
                  {meeting.qualityStandard}
                </strong>
              </div>
            </div>
          </div>

          {/* Quick Metrics Column */}
          <div className="grid grid-cols-3 md:grid-cols-1 gap-2 shrink-0 w-full md:w-44 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-3 md:pt-0 md:pl-5">
            <div className="text-center p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-bold block uppercase">Checklist Progress</span>
              <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400">
                {checklistPercent}%
              </span>
            </div>
            <div className="text-center p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-bold block uppercase">Action Commitments</span>
              <span className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
                {completedActions}/{totalActions} Completed
              </span>
            </div>
            <div className="text-center p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-bold block uppercase">Official Attendees</span>
              <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                {presentAttendees}/{totalAttendees} Present
              </span>
            </div>
          </div>
        </div>

        {/* Combined Multi-PO Schedule Breakdown Table */}
        {combinedOrders.length > 1 && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Combined Purchase Orders Covered in This PPM ({combinedOrders.length} POs)</span>
              </h4>
              <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                Total Combined Qty: {(meeting.orderQuantity || 0).toLocaleString()} pcs
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-indigo-200/70 dark:border-indigo-900/60">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200 border-b border-indigo-200/70 dark:border-indigo-900/60 font-bold">
                    <th className="py-2 px-3 w-10 text-center">#</th>
                    <th className="py-2 px-3">PO Number</th>
                    <th className="py-2 px-3">Buyer</th>
                    <th className="py-2 px-3">Style #</th>
                    <th className="py-2 px-3">Product / Description</th>
                    <th className="py-2 px-3 text-right">Order Qty</th>
                    <th className="py-2 px-3 text-center">Planned Bulk Start</th>
                    <th className="py-2 px-3 text-center">Ship Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {combinedOrders.map((co, idx) => (
                    <tr key={`${co.poNumber}-${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-300">
                        {co.poNumber}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">
                        {co.buyerName || meeting.buyerName}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">
                        {co.styleNumber || meeting.styleNumber}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                        {co.productName || '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {(co.orderQuantity || 0).toLocaleString()} pcs
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-emerald-600 dark:text-emerald-400">
                        {co.plannedProductionStartDate || meeting.plannedProductionStartDate || '-'}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-slate-600 dark:text-slate-400">
                        {co.shipDate || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ─── 2. SESSION GOVERNANCE, EXECUTIVE DECISION & TRIAL RUN ─── */}
      <div className="space-y-4">
        {/* Executive Decision Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Executive Committee Decision &amp; Bulk Production Authorization</span>
            </span>
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${getStatusBadge(meeting.status)}`}>
              {meeting.status.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="text-xs text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/80 leading-relaxed font-medium">
            {meeting.summaryDecision || 'PPM conducted with all operational heads. Bulk production approved according to technical checklist specifications.'}
          </p>
        </div>

        {/* Governance & Risk Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Session Scheduling &amp; Governance</span>
            </h3>
            <div className="space-y-2 text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Meeting Date:</span>
                <span className="font-bold font-mono text-slate-900 dark:text-white">{meeting.meetingDate}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Time &amp; Duration:</span>
                <span className="font-semibold">{meeting.meetingTime} ({meeting.durationMinutes || 120} mins)</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Venue / Floor:</span>
                <span className="font-semibold">{meeting.venue}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Chairperson:</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">{meeting.chairperson}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-400">Scribe / Documentation Lead:</span>
                <span className="font-semibold">{meeting.scribeName}</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Trial Run &amp; Risk Mitigation</span>
            </h3>
            <div className="space-y-2 text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Risk Assessment Level:</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getRiskBadge(meeting.riskLevel)}`}>
                  {meeting.riskLevel || 'LOW'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Trial Run Required:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {meeting.trialRunRequired ? 'YES (Pilot Batch Mandatory)' : 'NO (Direct Bulk Run)'}
                </span>
              </div>
              {meeting.trialRunDate && (
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Trial Run Scheduled Date:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{meeting.trialRunDate}</span>
                </div>
              )}
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-400">Created By &amp; Logged:</span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {meeting.createdBy} • {new Date(meeting.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* General Floor Notes */}
        {meeting.generalNotes && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-2 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white">
              Factory Operational &amp; Defect Prevention Notes
            </h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {meeting.generalNotes}
            </p>
          </div>
        )}
      </div>

      {/* ─── 3. MULTI-DEPARTMENT ATTENDANCE ROSTER ─── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            <span>Attendance &amp; Department Sign-off Roster</span>
          </h3>
          <span className="text-xs text-slate-500">
            {presentAttendees} of {totalAttendees} Present
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-bold">
                <th className="py-2.5 px-3 text-center w-8">#</th>
                <th className="py-2.5 px-3 text-left">Official Attendee</th>
                <th className="py-2.5 px-3 text-left">Department</th>
                <th className="py-2.5 px-3 text-left">Designation</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Sign-off</th>
                <th className="py-2.5 px-3 text-left">Floor Remarks &amp; Commitment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(meeting.attendance || []).map((att, i) => (
                <tr key={att.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-3 text-center font-bold text-slate-400">{i + 1}</td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900 dark:text-white">{att.name}</div>
                    {att.email && <div className="text-[10px] text-slate-400 font-mono">{att.email}</div>}
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-md font-semibold text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {att.department}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-medium">
                    {att.designation}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                        att.status === 'PRESENT'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}
                    >
                      {att.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center">
                    {att.signedOff ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <Check className="w-3.5 h-3.5" />
                        <span>SIGNED</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400">PENDING</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-500 dark:text-slate-400 text-[11px]">
                    {att.remarks || 'Standard department protocol followed.'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── 4. 11 PRE-PRODUCTION CHECKLIST CATEGORIES ─── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-purple-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pre-Production Checklist (11 Verification Categories)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Verified: <strong>{approvedChecklist}</strong> of {totalChecklist} items ({checklistPercent}%)
          </span>
        </div>

        {/* Filter Pills */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setChecklistFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              checklistFilter === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
            }`}
          >
            All 11 Categories ({totalChecklist})
          </button>
          <button
            type="button"
            onClick={() => setChecklistFilter('PENDING_ONLY')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              checklistFilter === 'PENDING_ONLY'
                ? 'bg-amber-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
            }`}
          >
            Pending Verification ({totalChecklist - approvedChecklist})
          </button>
          {PPM_CHECKLIST_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setChecklistFilter(cat.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                checklistFilter === cat.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>

        {/* Checklist Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-bold">
                <th className="py-2.5 px-3 text-center w-8">#</th>
                <th className="py-2.5 px-3 text-left">Category</th>
                <th className="py-2.5 px-3 text-left">Checklist Specification</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-left">Verified By</th>
                <th className="py-2.5 px-3 text-left">Observations &amp; Floor Setup</th>
                <th className="py-2.5 px-3 text-left">Buyer QA Comments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredChecklist.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-3 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px]">
                    {item.categoryTitle}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {item.itemTitle}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.description}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                        item.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : item.status === 'VERIFIED'
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                          : item.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap">
                    {item.verifiedBy || '-'}
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                    {item.observations || '-'}
                  </td>
                  <td className="py-3 px-3 text-blue-700 dark:text-blue-300 font-medium">
                    {item.buyerComments || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── 5. MINUTES OF MEETING & ACTION ITEMS TRACKER ─── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-600" />
            <span>Minutes of Meeting &amp; Corrective Action Items ({totalActions})</span>
          </h3>
          <span className="text-xs text-slate-500">
            Click status button to toggle PENDING ➔ COMPLETED
          </span>
        </div>

        <div className="space-y-3">
          {(meeting.actionItems || []).map((act) => {
            const isOverdue = act.status !== 'COMPLETED' && act.deadline < today;

            return (
              <div
                key={act.id}
                className={`p-4 rounded-xl border bg-white dark:bg-slate-900 transition-all ${
                  isOverdue
                    ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20'
                    : act.status === 'COMPLETED'
                    ? 'border-emerald-200 dark:border-emerald-900/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleActionStatus(act.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors ${
                          canEdit ? 'cursor-pointer' : 'cursor-default opacity-85'
                        } ${
                          act.status === 'COMPLETED'
                            ? 'bg-emerald-600 text-white'
                            : isOverdue
                            ? 'bg-rose-600 text-white animate-pulse'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        {isOverdue && act.status !== 'COMPLETED' ? 'OVERDUE' : act.status}
                      </button>

                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          act.priority === 'CRITICAL'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : act.priority === 'HIGH'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {act.priority}
                      </span>

                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Target Deadline: <strong>{act.deadline}</strong>
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {act.discussionPoint}
                    </div>

                    <div className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/30 p-2.5 rounded-xl border border-blue-100 dark:border-blue-900/40">
                      Agreed Decision: {act.decision}
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-3 pt-1 flex-wrap">
                      <span>
                        Responsible: <strong>{act.responsiblePerson}</strong> ({act.department})
                      </span>
                      {act.supportingEvidence && (
                        <span>• Evidence: <em>{act.supportingEvidence}</em></span>
                      )}
                      {act.completedDate && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          • Completed on: {act.completedDate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── 6. ATTACHED MEETING PHOTOS & TECHNICAL SAMPLES ─── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Camera className="w-4 h-4 text-rose-600" />
          <span>Meeting Photos, Golden Samples &amp; Technical Mockups ({(meeting.photos || []).length})</span>
        </h3>

        {(meeting.photos || []).length === 0 ? (
          <div className="p-8 text-center text-slate-400">
            <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-xs">No photos attached to this session.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {meeting.photos.map((p) => (
              <div
                key={p.id}
                onClick={() => setPreviewPhoto(p)}
                className="group relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 overflow-hidden flex flex-col cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="aspect-video w-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                  <img
                    src={p.url}
                    alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3 space-y-1 text-xs">
                  <div className="font-bold text-slate-900 dark:text-white truncate">
                    {p.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {p.caption}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[10px] text-slate-400">
                    <span className="font-mono bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded font-semibold text-slate-700 dark:text-slate-300">
                      {p.category.replace(/_/g, ' ')}
                    </span>
                    <span>{p.uploadedBy}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── 7. HISTORICAL AUDIT LOGS ─── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <RecordAuditHistory
          entity="PpmMeeting"
          entityId={meeting.id}
          entityCode={meeting.meetingCode}
          moduleName="Pre-Production Meeting (PPM)"
          data={meeting}
          createdAt={meeting.createdAt}
          createdBy={meeting.createdBy}
          updatedAt={meeting.lastUpdatedAt}
          updatedBy={meeting.lastUpdatedBy}
        />
      </div>

      {/* Photo Lightbox Preview Modal */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {previewPhoto.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {previewPhoto.caption}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto p-4 flex items-center justify-center bg-slate-950">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
