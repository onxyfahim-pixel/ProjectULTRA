'use client';

import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  ShieldCheck,
  FileCheck,
  Layers,
  ChevronRight,
  Plus,
  Eye,
  Edit,
  Copy,
  Trash2,
  CheckCircle2,
  Download,
  Building2,
  Calendar,
  Sparkles,
  ArrowRight,
  FileText,
  Award,
  Check,
  Shield,
  HelpCircle,
  FileDown,
} from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { ModuleHeader, SwitchToListBanner, ModuleViewMode } from '@/components/ui/ModuleHeader';
import { QualityManualSection, QualityManualStatus } from '@/lib/types/modules';
import { INITIAL_QUALITY_MANUAL_SECTIONS } from '../modules/quality-manual/quality-manual-data';
import { useLiveModuleData } from '@/hooks/use-live-module-data';
import { QualityManualDetailsPage } from '../modules/quality-manual/QualityManualDetailsPage';
import { QualityManualEntryPage } from '../modules/quality-manual/QualityManualEntryPage';
import { DeleteQualityManualModal } from '../modules/quality-manual/DeleteQualityManualModal';
import { QualityManualExportModal } from '../modules/quality-manual/QualityManualExportModal';
import { QualityManualSingleExportModal } from '../modules/quality-manual/QualityManualSingleExportModal';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';

type QualityManualSubView =
  | { type: 'none' }
  | { type: 'details'; section: QualityManualSection }
  | { type: 'add' }
  | { type: 'edit'; section: QualityManualSection };

export function QualityManualView() {
  const { canCreate, canEdit, canDelete, canExport } = useModulePermission('quality_manual');
  const [viewMode, setViewMode] = useState<ModuleViewMode>('summary');

  const [sections, setSections] = useLiveModuleData<QualityManualSection[]>(
    'quality_manual_chapters',
    INITIAL_QUALITY_MANUAL_SECTIONS,
    'erp_quality_manual_chapters_v1'
  );

  // Subview State (Details, Add, Edit)
  const [subView, setSubView] = useState<QualityManualSubView>({ type: 'none' });

  // Currently selected section for the summary interactive explorer
  const [selectedSummarySection, setSelectedSummarySection] = useState<QualityManualSection | null>(
    sections[0] || null
  );

  useEffect(() => {
    if (sections.length === 0) {
      setSelectedSummarySection(null);
      return;
    }
    setSelectedSummarySection((prev) => {
      const matched = prev ? sections.find((s) => s.id === prev.id) : undefined;
      return matched || sections[0];
    });
  }, [sections]);

  // Sync subview details if section data updates
  useEffect(() => {
    if (subView.type === 'details') {
      const refreshed = sections.find((s) => s.id === subView.section.id);
      if (refreshed && refreshed !== subView.section) {
        setSubView({ type: 'details', section: refreshed });
      }
    }
  }, [sections, subView]);

  // Modal State for Deletions
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    sections: QualityManualSection[];
  } | null>(null);

  // Export Modals State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [selectedForExport, setSelectedForExport] = useState<QualityManualSection[]>([]);
  const [singleExportSection, setSingleExportSection] = useState<QualityManualSection | null>(null);

  // Filters
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Distinct lists for filters
  const departments = Array.from(new Set(sections.map((s) => s.responsibleDepartment))).sort();

  // Live summary stats computed from actual recorded chapters
  const activeChaptersCount = sections.filter((s) => (s.status || 'ACTIVE') === 'ACTIVE').length;
  const totalSubClausesCount = sections.reduce((sum, s) => sum + (s.subClauses?.length || 0), 0);
  const pendingApprovalCount = sections.filter(
    (s) => s.status === 'DRAFT' || s.status === 'UNDER_REVIEW'
  ).length;

  // Filtered chapters
  const filteredSections = sections.filter((s) => {
    const matchesDept = departmentFilter === 'ALL' || s.responsibleDepartment === departmentFilter;
    const matchesStatus = statusFilter === 'ALL' || (s.status || 'ACTIVE') === statusFilter;
    return matchesDept && matchesStatus;
  });

  // CRUD Handlers
  const handleCreateSection = (newSection: QualityManualSection) => {
    const updated = [newSection, ...sections];
    setSections(updated);
    trackEntityCreate('QualityManual', newSection.id, newSection.chapterNumber, newSection, {
      userName: newSection.author || 'Quality Manual Editor',
      userRole: 'QA_MANAGER',
      moduleName: 'Quality Manual',
      summary: `Created Quality Manual chapter ${newSection.chapterNumber} (${newSection.title})`,
    });
    setSubView({ type: 'details', section: newSection });
    setSelectedSummarySection(newSection);
    showToast(`Successfully created chapter ${newSection.chapterNumber}`);
  };

  const handleUpdateSection = (updatedSection: QualityManualSection) => {
    const existing = sections.find((s) => s.id === updatedSection.id);
    const updated = sections.map((s) => (s.id === updatedSection.id ? updatedSection : s));
    setSections(updated);
    if (existing) {
      trackEntityUpdate('QualityManual', updatedSection.id, updatedSection.chapterNumber, existing, updatedSection, {
        userName: updatedSection.author || 'Quality Manual Editor',
        userRole: 'QA_MANAGER',
        moduleName: 'Quality Manual',
        summary: `Updated Quality Manual chapter ${updatedSection.chapterNumber} (${updatedSection.title})`,
      });
    }
    if (subView.type === 'edit' || subView.type === 'details') {
      setSubView({ type: 'details', section: updatedSection });
    }
    if (selectedSummarySection?.id === updatedSection.id) {
      setSelectedSummarySection(updatedSection);
    }
    showToast(`Saved changes to chapter ${updatedSection.chapterNumber}`);
  };

  const handleDuplicateSection = (sec: QualityManualSection) => {
    const duplicated: QualityManualSection = {
      ...JSON.parse(JSON.stringify(sec)),
      id: `qm-${Date.now()}`,
      chapterNumber: `${sec.chapterNumber}-COPY`,
      title: `${sec.title} (Copy)`,
      status: 'DRAFT',
      version: 'Rev 1.0',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString().split('T')[0],
    };
    const updated = [duplicated, ...sections];
    setSections(updated);
    trackEntityCreate('QualityManual', duplicated.id, duplicated.chapterNumber, duplicated, {
      userName: duplicated.author || 'Quality Manual Editor',
      userRole: 'QA_MANAGER',
      moduleName: 'Quality Manual',
      summary: `Duplicated Quality Manual chapter as ${duplicated.chapterNumber}`,
    });
    setSubView({ type: 'details', section: duplicated });
    showToast(`Duplicated chapter as ${duplicated.chapterNumber}`);
  };

  const confirmDeleteSections = () => {
    if (!deleteModal) return;
    const idsToDelete = new Set(deleteModal.sections.map((s) => s.id));
    for (const s of deleteModal.sections) {
      trackEntityDelete('QualityManual', s.id, s.chapterNumber, s, {
        userName: s.author || 'Quality Manual Editor',
        userRole: 'QA_MANAGER',
        moduleName: 'Quality Manual',
        summary: `Deleted Quality Manual chapter ${s.chapterNumber} (${s.title})`,
      });
    }
    const updated = sections.filter((s) => !idsToDelete.has(s.id));
    setSections(updated);

    if (subView.type === 'details' && idsToDelete.has(subView.section.id)) {
      setSubView({ type: 'none' });
    }
    if (selectedSummarySection && idsToDelete.has(selectedSummarySection.id)) {
      setSelectedSummarySection(updated[0] || null);
    }
    showToast(`Deleted ${deleteModal.sections.length} quality manual chapter(s)`);
    setDeleteModal(null);
  };

  // 6 Compact Table Columns (Table fit, NO horizontal scroll)
  const columns: ColumnDef<QualityManualSection>[] = [
    {
      key: 'chapterNumber',
      header: 'Chapter & Rev',
      sortable: true,
      render: (item) => {
        const isDraft = item.status === 'DRAFT';
        const isReview = item.status === 'UNDER_REVIEW';
        return (
          <div className="space-y-1">
            <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 inline-block">
              {item.chapterNumber}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${isDraft ? 'bg-amber-500' : isReview ? 'bg-indigo-500' : 'bg-emerald-500'
                  }`}
              />
              <span className="text-[10px] font-mono font-bold text-slate-500">
                {item.version || 'Rev 1.0'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'title',
      header: 'Chapter Title & Summary',
      sortable: true,
      render: (item) => (
        <div className="min-w-0 pr-2">
          <button
            type="button"
            onClick={() => setSubView({ type: 'details', section: item })}
            className="font-bold text-slate-900 text-xs hover:text-blue-600 transition-colors text-left block truncate cursor-pointer"
            title={item.title}
          >
            {item.title}
          </button>
          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5" title={item.summary}>
            {item.summary}
          </p>
        </div>
      ),
    },
    {
      key: 'clauseReference',
      header: 'ISO Clause & Sub-Clauses',
      sortable: true,
      render: (item) => (
        <div className="space-y-1">
          <span
            className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block truncate max-w-[200px]"
            title={item.clauseReference}
          >
            {item.clauseReference}
          </span>
          <div className="flex items-center gap-1.5 text-[10px] font-mono">
            {item.isoStandard && (
              <span className="text-slate-400">
                {String(item.isoStandard).replace(/9001:2015/g, '9001:2026')}
              </span>
            )}
            {(item.subClauses?.length || 0) > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                {item.subClauses?.length} Sub-Clause{(item.subClauses?.length || 0) > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'responsibleDepartment',
      header: 'Department Custodian',
      sortable: true,
      render: (item) => (
        <div className="space-y-0.5">
          <span className="text-xs font-medium text-slate-800 block truncate">
            {item.responsibleDepartment}
          </span>
          <div className="text-[10px] text-slate-500 font-mono truncate">
            Sign-off: {item.approvedBy?.split('(')[0] || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'compliance',
      header: 'Checkpoints',
      sortable: false,
      render: (item) => {
        const count = item.complianceRequirements?.length || 0;
        return (
          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>{count} Checkpoints</span>
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1">
          {/* Details Button */}
          <button
            type="button"
            onClick={() => setSubView({ type: 'details', section: item })}
            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 transition-colors cursor-pointer"
            title="Open Separate Chapter Details Page"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {/* Edit Button */}
          {canEdit && (
            <button
              type="button"
              onClick={() => setSubView({ type: 'edit', section: item })}
              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 border border-amber-200 transition-colors cursor-pointer"
              title="Edit Chapter"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Duplicate Button */}
          {canCreate && (
            <button
              type="button"
              onClick={() => handleDuplicateSection(item)}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Duplicate Chapter"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Export Dossier Button */}
          {canExport && (
            <button
              type="button"
              onClick={() => setSingleExportSection(item)}
              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 transition-colors cursor-pointer"
              title="Export Chapter Dossier (PDF / Excel / CSV)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Delete Button */}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteModal({ isOpen: true, sections: [item] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title="Delete Chapter"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 animate-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER: 3-tab layout (Summary, Chapters Index, ISO Clause Matrix) */}
      {subView.type !== 'details' && (
        <ModuleHeader
          id="quality-manual-module"
          title="Quality Manual"
          activeView={subView.type !== 'none' ? 'list' : viewMode}
          onViewChange={(mode) => {
            setSubView({ type: 'none' });
            setViewMode(mode);
          }}
          customTabs={[
            { id: 'summary', label: 'Summary' },
            { id: 'list', label: 'Manual Chapters', count: sections.length },
            { id: 'matrix', label: 'Clause Matrix' },
          ]}
        />
      )}

      {/* RENDER DEDICATED SEPARATE SUB-PAGES IF ACTIVE */}
      {subView.type === 'details' ? (
        <QualityManualDetailsPage
          section={subView.section}
          onBack={() => setSubView({ type: 'none' })}
          onEdit={(sec) => setSubView({ type: 'edit', section: sec })}
          onDuplicate={(sec) => handleDuplicateSection(sec)}
          onDelete={(sec) => setDeleteModal({ isOpen: true, sections: [sec] })}
          onUpdateStatus={handleUpdateSection}
          showToast={showToast}
        />
      ) : subView.type === 'add' ? (
        <QualityManualEntryPage
          onSave={handleCreateSection}
          onCancel={() => setSubView({ type: 'none' })}
          showToast={showToast}
        />
      ) : subView.type === 'edit' ? (
        <QualityManualEntryPage
          initialSection={subView.section}
          onSave={handleUpdateSection}
          onCancel={() => setSubView({ type: 'details', section: subView.section })}
          showToast={showToast}
        />
      ) : (
        <>
          {/* TAB 1: SUMMARY */}
          {viewMode === 'summary' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 4 Live StatCards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Total Chapters"
                  value={sections.length}
                  subtitle={sections.length > 0 ? `${activeChaptersCount} Active` : 'No chapters recorded'}
                  icon={BookOpen}
                  tone="blue"
                />
                <StatCard
                  title="Sub-Clauses"
                  value={totalSubClausesCount}
                  subtitle="Across all chapters"
                  icon={Layers}
                  tone="indigo"
                />
                <StatCard
                  title="Departments"
                  value={departments.length}
                  subtitle="Custodian coverage"
                  icon={ShieldCheck}
                  tone="emerald"
                />
                <StatCard
                  title="Draft / Review"
                  value={pendingApprovalCount}
                  subtitle={pendingApprovalCount > 0 ? 'Pending final approval' : 'All chapters finalized'}
                  icon={FileCheck}
                  tone="amber"
                />
              </div>

              {/* Action Header */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <h3 className="text-base font-bold text-slate-900">
                    Quality Manual Chapters
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Manage quality manual chapters, clause references, sub-clauses, and policy commitments.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canExport && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedForExport([]);
                        setIsExportModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors border border-slate-200 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5 text-slate-600" />
                      <span>Export Register</span>
                    </button>
                  )}
                  {sections.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSubView({ type: 'details', section: sections[0] })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors border border-slate-200 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-600" />
                      <span>View Chapter</span>
                    </button>
                  )}
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => setSubView({ type: 'add' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Create Quality Manual Chapter</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Interactive Chapter Explorer (Clean Light Styling) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chapter List Column */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
                  <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Table of Contents
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500 font-bold">
                      {sections.length} Chapters
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-[480px] overflow-y-auto pr-1">
                    {sections.map((sec) => {
                      const isSelected = selectedSummarySection?.id === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setSelectedSummarySection(sec)}
                          className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${isSelected
                            ? 'bg-blue-50 border-blue-300 text-blue-900 shadow-xs ring-1 ring-blue-400/30'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-mono text-[11px] font-bold text-blue-700 block">
                              {sec.chapterNumber}
                            </span>
                            <span className="text-xs font-bold text-slate-900 block truncate mt-0.5">
                              {sec.title}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono truncate block mt-0.5">
                              {sec.clauseReference}
                            </span>
                          </div>
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-300'
                              }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Chapter Inspector Column */}
                <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5 flex flex-col justify-between">
                  {selectedSummarySection ? (
                    <>
                      <div className="space-y-4">
                        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded bg-blue-100 text-blue-800">
                                {selectedSummarySection.chapterNumber}
                              </span>
                              <span className="text-xs font-mono text-slate-600 font-semibold bg-slate-100 px-2 py-0.5 rounded">
                                {selectedSummarySection.clauseReference}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 font-bold bg-slate-100 px-1.5 py-0.5 rounded">
                                {selectedSummarySection.version || 'Rev 1.0'}
                              </span>
                            </div>
                            <h2 className="text-base font-bold text-slate-900 mt-1.5">
                              {selectedSummarySection.title}
                            </h2>
                          </div>
                          <div className="text-xs text-slate-500 self-start sm:self-auto">
                            Custodian: <span className="font-semibold text-slate-800">{selectedSummarySection.responsibleDepartment}</span>
                          </div>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs">
                          <span className="font-bold text-slate-900 block">Executive Summary:</span>
                          <p className="text-slate-700 leading-relaxed">{selectedSummarySection.summary}</p>
                        </div>

                        {/* Sub-Clauses preview */}
                        {selectedSummarySection.subClauses && selectedSummarySection.subClauses.length > 0 && (
                          <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-200/80 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-indigo-950">Sub-Clauses ({selectedSummarySection.subClauses.length}):</span>
                            </div>
                            <ul className="space-y-1.5">
                              {selectedSummarySection.subClauses.slice(0, 4).map((sc) => (
                                <li key={sc.id} className="flex items-start gap-2 text-slate-800">
                                  <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 shrink-0">
                                    {sc.subClauseNumber}
                                  </span>
                                  <span className="font-medium">{sc.title}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Commitments list preview */}
                        <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200/80 space-y-2 text-xs">
                          <span className="font-bold text-blue-950 block">Key Policy Commitments:</span>
                          {selectedSummarySection.policyCommitments &&
                          selectedSummarySection.policyCommitments.length > 0 ? (
                            <ul className="space-y-1.5">
                              {selectedSummarySection.policyCommitments.slice(0, 3).map((rule, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-slate-800 font-medium">
                                  <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                                  <span>{rule}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-slate-500 italic">No policy commitments recorded for this chapter.</p>
                          )}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500 font-mono">
                          Approved: {selectedSummarySection.approvedBy || '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSubView({ type: 'details', section: selectedSummarySection })}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 transition-colors cursor-pointer"
                        >
                          <span>Open Full Chapter Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-500 space-y-2 my-auto">
                      <p className="font-bold text-slate-700 text-sm">No Quality Manual chapters recorded yet</p>
                      <p>Create your first Quality Manual chapter to populate the table of contents.</p>
                    </div>
                  )}
                </div>
              </div>

              <SwitchToListBanner
                label="Open Full Quality Manual Chapters Master Index"
                recordCount={sections.length}
                onSwitchToList={() => setViewMode('list')}
              />
            </div>
          )}

          {/* TAB 2: CHAPTERS INDEX (Compact Table, No Horizontal Scroll) */}
          {viewMode === 'list' && (
            <div className="animate-in fade-in duration-200">
              <DataTable
                hideExport
                id="quality-manual-table"
                title="Manual Chapters Index"
                data={filteredSections}
                columns={columns}
                searchPlaceholder="Search chapter number, title, clause, department, or summary..."
                searchableKeys={['chapterNumber', 'clauseReference', 'title', 'responsibleDepartment', 'summary']}
                secondaryAction={
                  <div className="flex items-center gap-2">
                    {/* Department filter */}
                    <select
                      value={departmentFilter}
                      onChange={(e) => setDepartmentFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors"
                    >
                      <option value="ALL">All Departments</option>
                      {departments.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>

                    {/* Status filter */}
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="ACTIVE">Active</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="DRAFT">Draft</option>
                    </select>

                    {/* Export Register Button */}
                    {canExport && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedForExport([]);
                          setIsExportModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-xs cursor-pointer"
                        title="Export Quality Manual Master Register"
                      >
                        <FileDown className="w-3.5 h-3.5 text-slate-600" />
                        <span>Export Register</span>
                      </button>
                    )}
                  </div>
                }
                primaryAction={
                  canCreate ? (
                    <button
                      type="button"
                      onClick={() => setSubView({ type: 'add' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Create Quality Manual Chapter</span>
                    </button>
                  ) : undefined
                }
                batchActions={[
                  ...(canDelete
                    ? [
                      {
                        label: 'Delete Selected',
                        variant: 'danger' as const,
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        onClick: (selected: QualityManualSection[]) => {
                          setDeleteModal({
                            isOpen: true,
                            sections: selected,
                          });
                        },
                      },
                    ]
                    : []),
                  ...(canExport
                    ? [
                      {
                        label: 'Export Selected',
                        icon: <FileDown className="w-3.5 h-3.5" />,
                        onClick: (selected: QualityManualSection[]) => {
                          setSelectedForExport(selected);
                          setIsExportModalOpen(true);
                        },
                      },
                    ]
                    : []),
                ]}
                moduleKey="quality_manual"
                canExport={canExport}
                canDelete={canDelete}
              />
            </div>
          )}

          {/* TAB 3: CLAUSE MATRIX */}
          {viewMode === 'matrix' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Clause &amp; Sub-Clause Alignment Matrix
                  </h3>
                  <p className="text-xs text-slate-500">
                    Overview of manual chapters, clause references, and sub-clauses across departments.
                  </p>
                </div>
                {canCreate && (
                  <button
                    type="button"
                    onClick={() => setSubView({ type: 'add' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ New Chapter</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sections.map((sec) => (
                  <div
                    key={sec.id}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 hover:border-blue-300 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-800">
                          {sec.chapterNumber}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-500">
                          {sec.version || 'Rev 1.0'}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug">{sec.title}</h4>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-mono text-slate-500 font-semibold">
                          {sec.clauseReference}
                        </span>
                        {(sec.subClauses?.length || 0) > 0 && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {sec.subClauses?.length} Sub-Clause{(sec.subClauses?.length || 0) > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {sec.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500 font-medium truncate max-w-[150px]">
                        {sec.responsibleDepartment}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSubView({ type: 'details', section: sec })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        <span>Inspect Chapter</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteModal && (
        <DeleteQualityManualModal
          isOpen={deleteModal.isOpen}
          sections={deleteModal.sections}
          onConfirm={confirmDeleteSections}
          onCancel={() => setDeleteModal(null)}
        />
      )}

      {/* GLOBAL REGISTER EXPORT MODAL */}
      <QualityManualExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        allSections={sections}
        selectedSections={selectedForExport}
      />

      {/* SINGLE CHAPTER DOSSIER EXPORT MODAL */}
      <QualityManualSingleExportModal
        isOpen={Boolean(singleExportSection)}
        onClose={() => setSingleExportSection(null)}
        section={singleExportSection}
      />
    </div>
  );
}
