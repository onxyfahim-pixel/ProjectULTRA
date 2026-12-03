'use client';

import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Users,
  CheckSquare,
  Clock,
  Eye,
  Plus,
  Edit,
  Copy,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Building2,
  Search,
  Filter,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  FileText,
  ListTodo,
  Check,
  FileDown,
  ShoppingBag,
  Layers,
  AlertTriangle,
  History,
  Bell,
  RefreshCw,
} from 'lucide-react';
import { DataTable, ColumnDef, BatchAction } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/Badge';
import { ModuleHeader, SwitchToListBanner, ModuleViewMode } from '@/components/ui/ModuleHeader';
import { PpmMeetingItem, PpmStatus, BuyerOrder } from '@/lib/types/modules';
import {
  INITIAL_PPM_MEETINGS,
  computePpmStats,
  PPM_CHECKLIST_CATEGORIES,
} from '@/lib/db/ppm-meetings-data';
import { useLiveModuleData } from '@/hooks/use-live-module-data';
import { useModulePermission } from '@/hooks/use-module-permission';
import { PpmMeetingDetailsPage } from '../modules/ppm-meeting/PpmMeetingDetailsPage';
import { PpmMeetingEntryPage } from '../modules/ppm-meeting/PpmMeetingEntryPage';
import { DeletePpmModal } from '../modules/ppm-meeting/DeletePpmModal';
import { PpmExportModal } from '../modules/ppm-meeting/PpmExportModal';
import { PpmSingleExportModal } from '../modules/ppm-meeting/PpmSingleExportModal';
import { PpmAuditTrailsPage } from '../modules/ppm-meeting/PpmAuditTrailsPage';
import { trackEntityDelete, trackEntityCreate, trackEntityUpdate } from '@/lib/services/audit-trail-service';
import { NotificationService } from '@/lib/notifications/notification-service';
import { collectPoNumbersFromPpm } from '@/lib/utils/order-lifecycle-utils';

type PpmSubView =
  | { type: 'none' }
  | { type: 'details'; meeting: PpmMeetingItem }
  | { type: 'add' }
  | { type: 'edit'; meeting: PpmMeetingItem };

interface PpmMeetingViewProps {
  orders?: BuyerOrder[];
}

export function PpmMeetingView({ orders = [] }: PpmMeetingViewProps) {
  const { canCreate, canEdit, canDelete, canExport } = useModulePermission('ppm_meeting');
  const [activeTab, setActiveTab] = useState<ModuleViewMode>('summary');
  const [subView, setSubView] = useState<PpmSubView>({ type: 'none' });
  const [meetings, setMeetings] = useLiveModuleData<PpmMeetingItem[]>(
    'ppm_meetings',
    INITIAL_PPM_MEETINGS,
    'erp_ppm_meetings_v1'
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filters for Table
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [buyerFilter, setBuyerFilter] = useState<string>('ALL');
  const [riskFilter, setRiskFilter] = useState<string>('ALL');

  // Filters for Action Tracker Tab
  const [actionStatusFilter, setActionStatusFilter] = useState<string>('ALL');
  const [actionPriorityFilter, setActionPriorityFilter] = useState<string>('ALL');

  // Deletion Modal
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    meetings: PpmMeetingItem[];
  }>({
    isOpen: false,
    meetings: [],
  });

  // Export Modals State
  const [isGlobalExportModalOpen, setIsGlobalExportModalOpen] = useState(false);
  const [selectedMeetingsForExport, setSelectedMeetingsForExport] = useState<PpmMeetingItem[]>([]);
  const [isSingleExportModalOpen, setIsSingleExportModalOpen] = useState(false);
  const [meetingForSingleExport, setMeetingForSingleExport] = useState<PpmMeetingItem | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  // Compute stats
  const stats = computePpmStats(meetings);

  // Unique Buyers for Filter
  const uniqueBuyers = Array.from(new Set(meetings.map((m) => m.buyerName).filter(Boolean)));

  // Filtered Meetings for Register Table
  const filteredMeetings = meetings.filter((m) => {
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    if (riskFilter !== 'ALL' && m.riskLevel !== riskFilter) return false;
    if (buyerFilter !== 'ALL' && m.buyerName && !m.buyerName.toLowerCase().includes(buyerFilter.toLowerCase()))
      return false;
    return true;
  });

  // Duplicate Meeting (if source passed PPM Gate, clear passed POs and open editor so user picks new active POs)
  const handleDuplicateMeeting = (source: PpmMeetingItem) => {
    const sourcePassedGate = source.status === 'PASSED';
    const duplicated: PpmMeetingItem = {
      ...source,
      id: `ppm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      meetingCode: `PPM-2026-${String(Math.floor(Math.random() * 900) + 100)}`,
      title: `(Copy) ${source.title}`,
      status: 'SCHEDULED',
      ...(sourcePassedGate
        ? {
            orderId: undefined,
            poNumber: '',
            poNumbers: [],
            isCombinedPpm: false,
            combinedOrders: [],
            orderQuantity: 0,
          }
        : {}),
      createdAt: new Date().toISOString(),
      meetingDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      actionItems: (source.actionItems || []).map((a) => ({
        ...a,
        id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        status: 'PENDING',
        completedDate: undefined,
      })),
    };

    if (sourcePassedGate) {
      setSubView({ type: 'edit', meeting: duplicated });
      showToast(
        `Duplicated template from ${source.meetingCode} — select new active PO(s) since previous PO(s) already passed PPM Gate.`
      );
      return;
    }

    setMeetings((prev) => [duplicated, ...prev]);
    trackEntityCreate({
      entity: 'PpmMeeting',
      entityId: duplicated.id,
      entityCode: duplicated.meetingCode,
      moduleName: 'Pre-Production Meeting (PPM)',
      recordData: duplicated,
      details: `Duplicated PPM from ${source.meetingCode} for Style #${duplicated.styleNumber}`,
    });

    showToast(`Duplicated PPM created (${duplicated.meetingCode})!`);
  };

  // Confirm Deletion
  const handleConfirmDelete = (ids: string[]) => {
    const toDelete = meetings.filter((m) => ids.includes(m.id));
    toDelete.forEach((m) => {
      trackEntityDelete({
        entity: 'PpmMeeting',
        entityId: m.id,
        entityCode: m.meetingCode,
        moduleName: 'Pre-Production Meeting (PPM)',
        details: `Deleted PPM ${m.meetingCode} for Style #${m.styleNumber}`,
      });
    });

    setMeetings((prev) => prev.filter((m) => !ids.includes(m.id)));
    if (subView.type === 'details' && ids.includes(subView.meeting.id)) {
      setSubView({ type: 'none' });
    }
    showToast(`Deleted ${ids.length} PPM record(s).`);
  };

  // Scan & Trigger Overdue Action Notifications
  const handleScanAndNotifyOverdue = () => {
    const today = new Date().toISOString().split('T')[0];
    let triggeredCount = 0;

    meetings.forEach((m) => {
      (m.actionItems || []).forEach((a) => {
        if (a.status !== 'COMPLETED' && a.deadline && a.deadline < today) {
          triggeredCount++;
          NotificationService.triggerAlert({
            alertTypeId: 'ppm_action_overdue',
            title: `PPM Overdue Action — ${m.styleNumber}`,
            message: `Overdue action point: "${a.discussionPoint}". Responsible: ${a.responsiblePerson} (${a.department}). Target deadline was ${a.deadline}.`,
            module: 'ppm_meeting',
            severity: 'urgent',
            linkId: m.id,
          });
        }
      });
    });

    if (triggeredCount > 0) {
      showToast(`Scan complete: Triggered alerts for ${triggeredCount} overdue action item(s)!`);
    } else {
      showToast('All PPM action items are currently on schedule! No overdue actions.');
    }
  };

  // Toggle Action Status from Actions Tab
  const handleToggleGlobalActionStatus = (meetingId: string, actionId: string) => {
    const today = new Date().toISOString().split('T')[0];
    setMeetings((prev) =>
      prev.map((m) => {
        if (m.id !== meetingId) return m;
        return {
          ...m,
          actionItems: (m.actionItems || []).map((a) => {
            if (a.id !== actionId) return a;
            const next = a.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
            return {
              ...a,
              status: next,
              completedDate: next === 'COMPLETED' ? today : undefined,
            };
          }),
        };
      })
    );
    showToast('Action item updated!');
  };

  // Table Columns Definition
  const columns: ColumnDef<PpmMeetingItem>[] = [
    {
      header: 'PPM Code',
      accessorKey: 'meetingCode',
      sortable: true,
      cell: (m) => (
        <button
          onClick={() => setSubView({ type: 'details', meeting: m })}
          className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
        >
          {m.meetingCode}
        </button>
      ),
    },
    {
      header: 'Buyer & Brand',
      accessorKey: 'buyerName',
      sortable: true,
      cell: (m) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{m.buyerName}</div>
          {m.brand && <div className="text-[11px] text-slate-400">{m.brand}</div>}
        </div>
      ),
    },
    {
      header: 'Style & PO',
      accessorKey: 'styleNumber',
      sortable: true,
      cell: (m) => {
        const pos = collectPoNumbersFromPpm(m);
        const isMulti = Boolean(m.isCombinedPpm || pos.length > 1);
        return (
          <div title={pos.join(', ')}>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {m.styleNumber}
              </span>
              {isMulti && (
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {pos.length} POs
                </span>
              )}
            </div>
            <div className="font-mono text-[11px] text-blue-600 dark:text-blue-400 truncate max-w-[190px]">
              PO: {pos.length > 0 ? pos.join(', ') : m.poNumber}
            </div>
          </div>
        );
      },
    },
    {
      header: 'Product Description',
      accessorKey: 'productName',
      cell: (m) => (
        <div className="max-w-xs truncate" title={m.productName}>
          {m.productName}
        </div>
      ),
    },
    {
      header: 'Order Qty',
      accessorKey: 'orderQuantity',
      sortable: true,
      cell: (m) => (
        <span className="font-bold text-slate-800 dark:text-slate-200">
          {(m.orderQuantity || 0).toLocaleString()} pcs
        </span>
      ),
    },
    {
      header: 'Planned Start',
      accessorKey: 'plannedProductionStartDate',
      sortable: true,
      cell: (m) => (
        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
          {m.plannedProductionStartDate}
        </span>
      ),
    },
    {
      header: 'Meeting Date',
      accessorKey: 'meetingDate',
      sortable: true,
      cell: (m) => (
        <span className="font-mono text-slate-600 dark:text-slate-400">
          {m.meetingDate}
        </span>
      ),
    },
    {
      header: 'PPM Status',
      accessorKey: 'status',
      sortable: true,
      cell: (m) => {
        const badgeClass =
          m.status === 'PASSED'
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
            : m.status === 'CONDITIONAL_PASS'
            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
            : m.status === 'ACTIONS_PENDING'
            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
            : m.status === 'REJECTED'
            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
            : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300';

        return (
          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${badgeClass}`}>
            {m.status.replace(/_/g, ' ')}
          </span>
        );
      },
    },
    {
      header: 'Checklist',
      cell: (m) => {
        const approved = (m.checklist || []).filter(
          (c) => c.status === 'APPROVED' || c.status === 'VERIFIED'
        ).length;
        const total = (m.checklist || []).length;
        const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
        return (
          <div className="flex items-center gap-1.5">
            <div className="w-12 bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="font-mono font-bold text-[10px] text-slate-600 dark:text-slate-300">
              {pct}%
            </span>
          </div>
        );
      },
    },
    {
      header: 'Actions',
      cell: (m) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSubView({ type: 'details', meeting: m })}
            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>

          {canEdit && (
            <button
              onClick={() => setSubView({ type: 'edit', meeting: m })}
              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
              title="Edit Meeting"
            >
              <Edit className="w-4 h-4" />
            </button>
          )}

          {canExport && (
            <button
              onClick={() => {
                setMeetingForSingleExport(m);
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
              title="Export PDF Dossier"
            >
              <FileDown className="w-4 h-4" />
            </button>
          )}

          {canDelete && (
            <button
              onClick={() =>
                setDeleteModalState({
                  isOpen: true,
                  meetings: [m],
                })
              }
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
              title="Delete Record"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Batch actions on table
  const batchActions: BatchAction<PpmMeetingItem>[] = [
    {
      label: 'Export Selected to PDF / Excel',
      icon: <FileDown className="w-4 h-4" />,
      onClick: (selected) => {
        setSelectedMeetingsForExport(selected);
        setIsGlobalExportModalOpen(true);
      },
    },
    ...(canDelete
      ? [
          {
            label: 'Delete Selected Meetings',
            icon: <Trash2 className="w-4 h-4" />,
            variant: 'danger' as const,
            onClick: (selected: PpmMeetingItem[]) => {
              setDeleteModalState({
                isOpen: true,
                meetings: selected,
              });
            },
          },
        ]
      : []),
  ];

  // Render SubViews if active
  if (subView.type === 'details') {
    return (
      <PpmMeetingDetailsPage
        meeting={subView.meeting}
        onBack={() => setSubView({ type: 'none' })}
        onEdit={(m) => setSubView({ type: 'edit', meeting: m })}
        onDuplicate={handleDuplicateMeeting}
        onDelete={(m) =>
          setDeleteModalState({
            isOpen: true,
            meetings: [m],
          })
        }
        onExportSingle={(m) => {
          setMeetingForSingleExport(m);
          setIsSingleExportModalOpen(true);
        }}
        onUpdateMeeting={(updated) => {
          setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          setSubView({ type: 'details', meeting: updated });
        }}
        showToast={showToast}
      />
    );
  }

  if (subView.type === 'add') {
    return (
      <PpmMeetingEntryPage
        orders={orders}
        existingMeetings={meetings}
        onSave={(newMeeting) => {
          setMeetings((prev) => {
            const existsIndex = prev.findIndex(
              (m) => m.id === newMeeting.id || (newMeeting.meetingCode && m.meetingCode === newMeeting.meetingCode)
            );
            if (existsIndex >= 0) {
              const copy = [...prev];
              copy[existsIndex] = newMeeting;
              return copy;
            }
            return [newMeeting, ...prev];
          });
          setSubView({ type: 'details', meeting: newMeeting });
          showToast(
            newMeeting.status === 'PASSED'
              ? `PPM ${newMeeting.meetingCode} PASSED — linked PO(s) hidden from future PPM entries.`
              : `PPM ${newMeeting.meetingCode} saved successfully!`
          );
        }}
        onCancel={() => setSubView({ type: 'none' })}
        showToast={showToast}
      />
    );
  }

  if (subView.type === 'edit') {
    return (
      <PpmMeetingEntryPage
        initialMeeting={subView.meeting}
        orders={orders}
        existingMeetings={meetings}
        onSave={(updatedMeeting) => {
          setMeetings((prev) => {
            const existsIndex = prev.findIndex(
              (m) => m.id === updatedMeeting.id || (updatedMeeting.meetingCode && m.meetingCode === updatedMeeting.meetingCode)
            );
            if (existsIndex >= 0) {
              const copy = [...prev];
              copy[existsIndex] = updatedMeeting;
              return copy;
            }
            return [updatedMeeting, ...prev];
          });
          setSubView({ type: 'details', meeting: updatedMeeting });
          showToast(
            updatedMeeting.status === 'PASSED'
              ? `PPM ${updatedMeeting.meetingCode} PASSED — linked PO(s) hidden from future PPM entries.`
              : `PPM ${updatedMeeting.meetingCode} updated!`
          );
        }}
        onCancel={() => setSubView({ type: 'details', meeting: subView.meeting })}
        showToast={showToast}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-xl shadow-2xl border border-slate-700 text-xs font-semibold animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Module Universal Header */}
      <ModuleHeader
        title="Pre-Production Meeting (PPM)"
        subtitle="End-to-end Pre-Production Quality Gate, Technical Checklist Verification, Minutes & Action Tracking with Order Linking."
        moduleCode="PPM-QMS"
        badge="ISO 9001:2015"
        activeView={activeTab}
        onViewChange={setActiveTab}
        customTabs={[
          {
            id: 'summary',
            label: 'Summary & KPIs',
            icon: Sparkles,
          },
          {
            id: 'register',
            label: 'Master Register',
            icon: CalendarCheck,
            count: meetings.length,
          },
          {
            id: 'checklist',
            label: '11-Point Checklist',
            icon: CheckSquare,
            count: `${stats.checklistComplianceRate}%`,
          },
          {
            id: 'actions',
            label: 'Actions & Overdue Tracker',
            icon: ListTodo,
            count: stats.overdueActions > 0 ? `${stats.overdueActions} Overdue` : stats.totalActions,
          },
          {
            id: 'audit_trails',
            label: 'Audit Trails',
            icon: History,
          },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handleScanAndNotifyOverdue}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 transition-colors cursor-pointer"
              title="Scan all meetings and push alerts for overdue action items"
            >
              <Bell className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Check Overdue Alerts</span>
              {stats.overdueActions > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white font-mono text-[10px]">
                  {stats.overdueActions}
                </span>
              )}
            </button>

            {canExport && (
              <button
                onClick={() => {
                  setSelectedMeetingsForExport([]);
                  setIsGlobalExportModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Register</span>
              </button>
            )}

            {canCreate && (
              <button
                onClick={() => setSubView({ type: 'add' })}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule New PPM</span>
              </button>
            )}
          </div>
        }
      />

      {/* VIEW MODE 1: EXECUTIVE SUMMARY */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          {/* Stat Cards KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <StatCard
              title="Total PPM Sessions"
              value={stats.totalMeetings}
              icon={CalendarCheck}
              delta={{ value: '100% active', isPositive: true }}
            />
            <StatCard
              title="Passed for Bulk Run"
              value={stats.passedMeetings}
              icon={CheckCircle2}
              badge="Ready"
              tone="emerald"
            />
            <StatCard
              title="Actions Pending"
              value={stats.pendingActionsMeetings}
              icon={Clock}
              badge="In Progress"
              tone="amber"
            />
            <StatCard
              title="Overdue Action Alerts"
              value={stats.overdueActions}
              icon={AlertTriangle}
              badge={stats.overdueActions > 0 ? 'Urgent' : 'On Track'}
              tone={stats.overdueActions > 0 ? 'rose' : 'emerald'}
            />
            <StatCard
              title="Checklist Compliance"
              value={`${stats.checklistComplianceRate}%`}
              icon={CheckSquare}
              badge="11 Points"
            />
            <StatCard
              title="Avg Attendance"
              value={`${stats.avgAttendance} Depts`}
              icon={Users}
              badge="Cross-Func"
            />
          </div>

          {/* Quick Order PPM Readiness Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left 2 Cols: Recent PPM Gate Sessions */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-blue-600" />
                    Upcoming Bulk Orders &amp; PPM Gate Status
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cross-module link between Buyer POs and planned bulk start dates.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('register')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  View All ({meetings.length})
                </button>
              </div>

              <div className="space-y-3">
                {meetings.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setSubView({ type: 'details', meeting: m })}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 bg-slate-50/50 dark:bg-slate-800/40 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {m.meetingCode}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {m.buyerName} — {m.styleNumber}
                        </span>
                        {(() => {
                          const pos = collectPoNumbersFromPpm(m);
                          return (
                            <>
                              {pos.length > 1 && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                  Combined ({pos.length} POs)
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-slate-400 truncate max-w-[260px]" title={pos.join(', ')}>
                                (PO: {pos.length > 0 ? pos.join(', ') : m.poNumber})
                              </span>
                            </>
                          );
                        })()}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {m.productName} • {(m.orderQuantity || 0).toLocaleString()} pcs
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Planned Start</div>
                        <div className="font-mono font-semibold text-xs text-emerald-600 dark:text-emerald-400">
                          {m.plannedProductionStartDate}
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                          m.status === 'PASSED'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : m.status === 'ACTIONS_PENDING'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {m.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 1 Col: 11 Checklist Categories Readiness */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-emerald-600" />
                Pre-Production 11 Points Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All 11 mandatory categories must achieve sign-off prior to bulk cutting.
              </p>

              <div className="space-y-2.5 pt-1 text-xs">
                {PPM_CHECKLIST_CATEGORIES.map((cat, idx) => (
                  <div
                    key={cat.key}
                    onClick={() => {
                      setActiveTab('checklist');
                    }}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-blue-50/60 dark:hover:bg-blue-950/40 cursor-pointer transition-colors"
                  >
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {idx + 1}. {cat.title}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      VERIFIED
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: MASTER REGISTER TABLE */}
      {activeTab === 'register' && (
        <div className="space-y-4">
          {/* Quick Filters */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold text-slate-600 dark:text-slate-400">Buyer:</span>
                <select
                  value={buyerFilter}
                  onChange={(e) => setBuyerFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <option value="ALL">All Buyers ({meetings.length})</option>
                  {uniqueBuyers.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PASSED">Passed (Ready for Bulk)</option>
                  <option value="CONDITIONAL_PASS">Conditional Pass</option>
                  <option value="ACTIONS_PENDING">Actions Pending</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Risk:</span>
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <option value="ALL">All Risk Levels</option>
                  <option value="LOW">Low Risk</option>
                  <option value="MEDIUM">Medium Risk</option>
                  <option value="HIGH">High Risk</option>
                  <option value="CRITICAL">Critical Risk</option>
                </select>
              </div>
            </div>

            <span className="text-slate-400 text-[11px] self-end sm:self-center">
              Showing {filteredMeetings.length} of {meetings.length} records
            </span>
          </div>

          <DataTable
            data={filteredMeetings}
            columns={columns}
            searchPlaceholder="Search by style, PO, buyer, product description, or meeting code..."
            batchActions={batchActions}
            moduleKey="ppm_meeting"
            canExport={canExport}
            canDelete={canDelete}
            emptyMessage="No PPM records match your search or filters."
          />
        </div>
      )}

      {/* VIEW MODE 3: 11-POINT CHECKLIST MATRIX */}
      {activeTab === 'checklist' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-emerald-600" />
              Comprehensive 11 Pre-Production Checklist Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Standard operating procedure requires verification of all 11 technical categories: Approved samples, Tech pack, Measurement chart, BOM, Fabric &amp; trims, Testing reports, Workmanship, Risk assessment, Quality standards, Machine requirements, and Packing instructions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PPM_CHECKLIST_CATEGORIES.map((cat, idx) => {
              // Aggregate statistics for this category across all meetings
              const allItemsInCat = meetings.flatMap((m) =>
                (m.checklist || []).filter((c) => c.category === cat.key)
              );
              const approvedInCat = allItemsInCat.filter(
                (c) => c.status === 'APPROVED' || c.status === 'VERIFIED'
              ).length;
              const compliance =
                allItemsInCat.length > 0
                  ? Math.round((approvedInCat / allItemsInCat.length) * 100)
                  : 100;

              return (
                <div
                  key={cat.key}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        Category {idx + 1}
                      </span>
                      <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                        {compliance}% Pass
                      </span>
                    </div>

                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      {cat.title}
                    </h4>

                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Total Checked:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {approvedInCat} / {allItemsInCat.length} Items Verified
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW MODE 4: ACTION ITEMS & OVERDUE TRACKER */}
      {activeTab === 'actions' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-600 dark:text-slate-400">Status:</span>
              {['ALL', 'OVERDUE', 'PENDING', 'IN_PROGRESS', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setActionStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    actionStatusFilter === st
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              onClick={handleScanAndNotifyOverdue}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Broadcast Overdue Alert Notifications</span>
            </button>
          </div>

          {/* Action Items Across All PPMs */}
          <div className="space-y-3">
            {meetings.flatMap((m) =>
              (m.actionItems || []).map((act) => {
                const today = new Date().toISOString().split('T')[0];
                const isOverdue = act.status !== 'COMPLETED' && act.deadline < today;

                // Filter check
                if (actionStatusFilter === 'OVERDUE' && !isOverdue) return null;
                if (actionStatusFilter === 'PENDING' && act.status !== 'PENDING') return null;
                if (actionStatusFilter === 'IN_PROGRESS' && act.status !== 'IN_PROGRESS') return null;
                if (actionStatusFilter === 'COMPLETED' && act.status !== 'COMPLETED') return null;

                return (
                  <div
                    key={act.id}
                    className={`p-4 rounded-xl border bg-white dark:bg-slate-900 transition-all shadow-xs ${
                      isOverdue
                        ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20'
                        : act.status === 'COMPLETED'
                        ? 'border-emerald-200 dark:border-emerald-900/40'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            onClick={() => handleToggleGlobalActionStatus(m.id, act.id)}
                            className={`px-2.5 py-0.5 rounded text-[10px] font-extrabold cursor-pointer transition-colors ${
                              act.status === 'COMPLETED'
                                ? 'bg-emerald-600 text-white'
                                : isOverdue
                                ? 'bg-rose-600 text-white animate-pulse'
                                : 'bg-amber-600 text-white'
                            }`}
                          >
                            {isOverdue && act.status !== 'COMPLETED' ? 'OVERDUE' : act.status}
                          </button>

                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                            {m.meetingCode} • {m.styleNumber}
                          </span>

                          <span className="text-slate-400 font-mono">PO: {m.poNumber}</span>

                          <span
                            className={`px-2 py-0.2 rounded text-[10px] font-bold ${
                              act.priority === 'CRITICAL'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                : act.priority === 'HIGH'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {act.priority}
                          </span>

                          <span className="font-mono text-[11px] text-slate-500">
                            Deadline: <strong>{act.deadline}</strong>
                          </span>
                        </div>

                        <div className="font-semibold text-slate-900 dark:text-white">
                          {act.discussionPoint}
                        </div>

                        <div className="font-bold text-blue-700 dark:text-blue-300">
                          Agreed Decision: {act.decision}
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-3">
                          <span>
                            Responsible: <strong>{act.responsiblePerson}</strong> ({act.department})
                          </span>
                          {act.supportingEvidence && (
                            <span>• Evidence: <em>{act.supportingEvidence}</em></span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => setSubView({ type: 'details', meeting: m })}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px] shrink-0 cursor-pointer"
                      >
                        Open Session
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 5: SEPARATE AUDIT TRAILS PAGE */}
      {activeTab === 'audit_trails' && (
        <PpmAuditTrailsPage />
      )}

      {/* Modals */}
      <PpmExportModal
        isOpen={isGlobalExportModalOpen}
        onClose={() => setIsGlobalExportModalOpen(false)}
        allMeetings={meetings}
        selectedMeetings={selectedMeetingsForExport}
      />

      <PpmSingleExportModal
        isOpen={isSingleExportModalOpen}
        onClose={() => {
          setIsSingleExportModalOpen(false);
          setMeetingForSingleExport(null);
        }}
        meeting={meetingForSingleExport}
      />

      <DeletePpmModal
        isOpen={deleteModalState.isOpen}
        onClose={() => setDeleteModalState({ isOpen: false, meetings: [] })}
        meetings={deleteModalState.meetings}
        onConfirmDelete={handleConfirmDelete}
      />
    </div>
  );
}
