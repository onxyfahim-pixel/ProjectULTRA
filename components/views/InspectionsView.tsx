'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Download,
  ShieldCheck,
  BarChart3,
  PieChart,
  XCircle,
  Eye,
  Edit,
  Copy,
  Trash2,
  Layers,
  Search,
  Package,
  Calendar,
  User,
  AlertCircle,
  Clock,
  Sparkles,
  Sliders,
  Check,
  Filter,
  Scale,
  TrendingUp,
  TrendingDown,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Truck,
  Ship,
  ArrowRight,
  ExternalLink,
  CalendarClock,
  FileDown,
  Smartphone,
} from 'lucide-react';
import { DataTable, ColumnDef, BatchAction } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { ModuleHeader, ModuleViewMode } from '@/components/ui/ModuleHeader';
import { InspectionRecord, InspectionStatus, InspectionStage, InspectionType } from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import { INITIAL_INSPECTIONS } from '@/lib/db/mock-data';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { NotificationService } from '@/lib/notifications/notification-service';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';
import { calculateQuantityVariance } from '@/lib/aql';
import { InspectionDetailsPage } from '../modules/inspection/InspectionDetailsPage';
import { InspectionEntryPage } from '../modules/inspection/InspectionEntryPage';
import { MobileInspectionEntryPage } from '../modules/inspection/MobileInspectionEntryPage';
import {
  doesOrderMatchInspection,
  deriveSizeBreakdownFromBuyerOrder,
} from '../modules/inspection/inspection-size-utils';
import {
  isFinalInspectionRecord,
  applyFinalAuditPassToOrder,
} from '@/lib/utils/order-lifecycle-utils';
import { DeleteConfirmationModal } from '../modules/buyer-order/DeleteConfirmationModal';
import { InspectionExportModal } from '../modules/inspection/InspectionExportModal';
import { InspectionSingleExportModal } from '../modules/inspection/InspectionSingleExportModal';

export interface InspectionsViewProps {
  records?: InspectionRecord[];
  onUpdateRecords?: (records: InspectionRecord[]) => void;
  onOpenNewInspection?: () => void;
  orders?: BuyerOrder[];
  onUpdateOrders?: (orders: BuyerOrder[]) => void;
}

export type SummaryTypeFilter = 'FINAL' | 'PRE_FINAL' | 'INLINE' | 'ALL';

type InspectionSubView =
  | { type: 'none' }
  | { type: 'details'; record: InspectionRecord }
  | { type: 'add'; initialRecord?: Partial<InspectionRecord> }
  | { type: 'edit'; record: InspectionRecord }
  | { type: 'mobile'; initialRecord?: Partial<InspectionRecord> };

const STAGE_LABELS: Record<InspectionStage, string> = {
  FABRIC_INWARD: 'Fabric Inward (4-Point)',
  CUTTING_INSPECTION: 'Cutting & Spreading',
  SEWING_IN_LINE: 'Sewing In-Line QC',
  END_LINE_QC: 'End-Line QC Audit',
  FINISHING_PACKING: 'Finishing & Packing',
};

const TYPE_BADGES: Record<InspectionType, { label: string; cls: string; icon: string }> = {
  INLINE: {
    label: 'Inline',
    cls: 'bg-blue-50 text-blue-700 border border-blue-200',
    icon: '🧵',
  },
  PRE_FINAL: {
    label: 'Pre-Final',
    cls: 'bg-amber-50 text-amber-700 border border-amber-200',
    icon: '📦',
  },
  FINAL: {
    label: 'Final (FRI)',
    cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    icon: '🏆',
  },
};

const STATUS_CHIP: Record<InspectionStatus, { cls: string; label: string }> = {
  PASSED: { cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200', label: '✓ Passed' },
  CONDITIONAL_PASS: { cls: 'bg-amber-100 text-amber-800 border border-amber-200', label: '~ Conditional' },
  REJECTED: { cls: 'bg-rose-100 text-rose-800 border border-rose-200', label: '✗ Rejected' },
};

function InspectionStatusChip({ status }: { status: InspectionStatus }) {
  const { cls, label } = STATUS_CHIP[status] || STATUS_CHIP.PASSED;
  return <span className={`inline-flex items-center text-[11px] font-bold px-2.5 py-0.5 rounded-full ${cls}`}>{label}</span>;
}

export function extractInspectionQuantities(
  r: InspectionRecord | Partial<InspectionRecord>,
  syncedOrders: BuyerOrder[] = []
) {
  const init = INITIAL_INSPECTIONS.find((i) => i.id === r.id);

  // 1. Order Quantity
  let orderQty = Number(r.orderQuantity) || 0;
  if (!orderQty && r.sizeBreakdown && r.sizeBreakdown.length > 0) {
    orderQty = r.sizeBreakdown.reduce((s, b) => s + (Number(b.orderQuantity) || 0), 0);
  }
  if (!orderQty && r.combinedOrders && r.combinedOrders.length > 0) {
    orderQty = r.combinedOrders.reduce((s, c) => s + (Number(c.orderQuantity) || 0), 0);
  }
  if (!orderQty && init && init.orderQuantity) {
    orderQty = Number(init.orderQuantity);
  }
  if (!orderQty) {
    const rawPo = r.orderNumber || (r as any).poNumber || (r.poNumbers && r.poNumbers[0]) || '';
    const matched = (syncedOrders || []).find((o) =>
      o.orderNumber === rawPo ||
      (rawPo && rawPo.includes(o.orderNumber)) ||
      (r.poNumbers && r.poNumbers.includes(o.orderNumber)) ||
      (r.buyerOrderId && r.buyerOrderId === o.id)
    );
    if (matched) {
      orderQty = Number(matched.orderQuantity) || 0;
    }
  }
  if (!orderQty) {
    const po = r.orderNumber || (r as any).poNumber || '';
    if (po === 'PO-HM-99201') orderQty = 45000;
    else if (po === 'PO-ZARA-4482' || po.includes('PO-ZR')) orderQty = 28000;
    else if (po === 'PO-PVH-7729' || po === 'PO-TH-1190') orderQty = 32000;
    else if (po === 'PO-LEV-1109' || po === 'PO-LS-5519') orderQty = 15000;
    else if (po === 'PO-DEC-3310') orderQty = 60000;
    else if (po === 'PO-GAP-9902') orderQty = 15000;
    else if (po === 'PO-UQ-3310') orderQty = 20000;
    else if (po === 'PO-MNG-6012') orderQty = 8000;
    else orderQty = 10000;
  }

  // 2. Inspected / Lot Quantity
  let lotQty = Number(r.lotQuantity) || Number((r as any).inspectedQuantity) || 0;
  if (!lotQty && r.sizeBreakdown && r.sizeBreakdown.length > 0) {
    lotQty = r.sizeBreakdown.reduce((s, b) => s + (Number(b.inspectedQuantity) || 0), 0);
  }
  if (!lotQty && init && init.lotQuantity) {
    lotQty = Number(init.lotQuantity);
  }
  if (!lotQty) {
    const stageType = r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE');
    if (stageType === 'FINAL') {
      lotQty = orderQty;
    } else if (stageType === 'PRE_FINAL') {
      lotQty = Math.round(orderQty * 0.7);
    } else {
      lotQty = Math.round(orderQty * 0.3);
    }
  }

  // 3. Excess & Short Quantities
  const diff = lotQty - orderQty;
  const excessQty =
    r.excessQuantity !== undefined && r.excessQuantity !== null && Number(r.excessQuantity) > 0
      ? Number(r.excessQuantity)
      : (diff > 0 ? diff : 0);
  const shortQty =
    r.shortQuantity !== undefined && r.shortQuantity !== null && Number(r.shortQuantity) > 0
      ? Number(r.shortQuantity)
      : (diff < 0 ? Math.abs(diff) : 0);

  // 4. Failed Quantity Logic
  const isFailed = r.status === 'REJECTED' || (r.status as string) === 'FAILED';
  const failedQty = isFailed ? lotQty : 0;

  return {
    orderQty,
    lotQty,
    excessQty,
    shortQty,
    diff,
    isFailed,
    failedQty,
  };
}

export function reconcileInspectionRecord(
  r: any,
  syncedOrders: BuyerOrder[] = []
): InspectionRecord {
  const q = extractInspectionQuantities(r, syncedOrders);
  return {
    ...r,
    orderNumber: r.orderNumber || r.poNumber || (r.poNumbers && r.poNumbers[0]) || '',
    orderQuantity: q.orderQty,
    lotQuantity: q.lotQty,
    excessQuantity: q.excessQty,
    shortQuantity: q.shortQty,
    quantityVariance: q.diff,
  };
}

export function broadcastInspectionsSync(updatedList: InspectionRecord[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('erp_inspections_v1', JSON.stringify(updatedList));
    window.dispatchEvent(new CustomEvent('erp_inspection_records_updated'));
    window.dispatchEvent(new CustomEvent('erp_inspections_updated'));
    window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
    window.dispatchEvent(new StorageEvent('storage', { key: 'erp_inspections_v1' }));
    if ('BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('garments_erp_sync');
        bc.postMessage({ type: 'INSPECTIONS_UPDATED' });
        bc.close();
      } catch {}
    }
  } catch {}
}

export function InspectionsView({
  records: propRecords,
  onUpdateRecords,
  onOpenNewInspection,
  orders = [],
  onUpdateOrders,
}: InspectionsViewProps) {
  const [viewMode, setViewMode] = useState<ModuleViewMode>('summary');
  const [records, setRecords] = useState<InspectionRecord[]>(() => {
    const seedOrders = orders || [];
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') return [];
        const raw = localStorage.getItem('erp_inspections_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            if (parsed.length === 0) return [];
            let hasNew = false;
            // Purge any mock inspection records (insp-101 through insp-108)
            const cleanList = parsed.filter((p: any) => p && p.id && !p.id.startsWith('insp-10'));
            if (cleanList.length !== parsed.length) {
              hasNew = true;
            }
            const reconciled = cleanList.map((r: any) => {
              const q = extractInspectionQuantities(r, seedOrders);
              const needsRec =
                r.orderQuantity === undefined ||
                r.lotQuantity === undefined ||
                r.excessQuantity === undefined ||
                r.shortQuantity === undefined ||
                !r.orderNumber;
              if (needsRec) hasNew = true;
              return {
                ...r,
                orderNumber: r.orderNumber || r.poNumber || (r.poNumbers && r.poNumbers[0]) || '',
                orderQuantity: q.orderQty,
                lotQuantity: q.lotQty,
                excessQuantity: q.excessQty,
                shortQuantity: q.shortQty,
                quantityVariance: q.diff,
              };
            });
            if (hasNew) {
              try {
                localStorage.setItem('erp_inspections_v1', JSON.stringify(reconciled));
              } catch {}
            }
            return reconciled;
          }
        }
      } catch {}
    }
    if (propRecords !== undefined) {
      return propRecords.map((r) => reconcileInspectionRecord(r, seedOrders));
    }
    return [];
  });
  const { user, permissions } = useErpAuth();
  const { canCreate, canEdit, canDelete, canExport } = useModulePermission('inspections');

  // Sync prop records with quantity reconciliation (including empty array when server has 0 records)
  useEffect(() => {
    if (propRecords !== undefined) {
      const seedOrders = orders || [];
      const reconciled = propRecords.map((r) => reconcileInspectionRecord(r, seedOrders));
      setRecords(reconciled);
    }
  }, [propRecords, orders]);

  // Dedicated Separate Sub-Pages Routing (matching BuyerOrderView pattern)
  // Auto-consume one-shot pending inspection draft launched from Buyer & Order module
  const [subView, setSubView] = useState<InspectionSubView>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('erp_pending_inspection_draft');
        if (raw) {
          sessionStorage.removeItem('erp_pending_inspection_draft');
          const draft = JSON.parse(raw) as Partial<InspectionRecord>;
          if (draft && (draft.orderNumber || (draft.poNumbers && draft.poNumbers.length > 0))) {
            return { type: 'add', initialRecord: draft };
          }
        }
      } catch {}
    }
    return { type: 'none' };
  });

  // Also react if an inspection draft is dispatched while InspectionsView is already mounted
  useEffect(() => {
    const handleOpenEntry = (e: Event) => {
      const draft = (e as CustomEvent<Partial<InspectionRecord>>).detail;
      if (draft) {
        try {
          sessionStorage.removeItem('erp_pending_inspection_draft');
        } catch {}
        setSubView({ type: 'add', initialRecord: draft });
      }
    };
    window.addEventListener('erp_open_inspection_entry', handleOpenEntry);
    return () => {
      window.removeEventListener('erp_open_inspection_entry', handleOpenEntry);
    };
  }, []);

  // Keep details page refreshed if record updates
  useEffect(() => {
    if (subView.type === 'details') {
      const refreshed = records.find((r) => r.id === subView.record.id);
      if (refreshed && refreshed !== subView.record) {
        setSubView({ type: 'details', record: refreshed });
      }
    }
  }, [records]);

  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Delete Confirmation Modal State
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    records: InspectionRecord[];
  } | null>(null);

  // Global & Individual Export States
  const [isGlobalExportModalOpen, setIsGlobalExportModalOpen] = useState(false);
  const [selectedRecordsForExport, setSelectedRecordsForExport] = useState<InspectionRecord[]>([]);
  const [isSingleExportModalOpen, setIsSingleExportModalOpen] = useState(false);
  const [recordForSingleExport, setRecordForSingleExport] = useState<InspectionRecord | null>(null);

  // Filter States for Inspection List
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [buyerFilter, setBuyerFilter] = useState<string>('ALL');

  // Date Range Filter States for Inspection List
  type DateRangePreset = 'ALL' | 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'CUSTOM';
  const [dateRangePreset, setDateRangePreset] = useState<DateRangePreset>('ALL');
  const [startDateFilter, setStartDateFilter] = useState<string>('');
  const [endDateFilter, setEndDateFilter] = useState<string>('');

  const handleSelectDatePreset = (preset: DateRangePreset) => {
    setDateRangePreset(preset);
    const now = new Date();
    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    if (preset === 'ALL') {
      setStartDateFilter('');
      setEndDateFilter('');
    } else if (preset === 'TODAY') {
      const todayStr = formatDate(now);
      setStartDateFilter(todayStr);
      setEndDateFilter(todayStr);
    } else if (preset === 'YESTERDAY') {
      const yest = new Date(now);
      yest.setDate(now.getDate() - 1);
      const yestStr = formatDate(yest);
      setStartDateFilter(yestStr);
      setEndDateFilter(yestStr);
    } else if (preset === 'LAST_7_DAYS') {
      const past = new Date(now);
      past.setDate(now.getDate() - 6);
      setStartDateFilter(formatDate(past));
      setEndDateFilter(formatDate(now));
    } else if (preset === 'THIS_MONTH') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDateFilter(formatDate(monthStart));
      setEndDateFilter(formatDate(now));
    }
  };

  // Summary Inspection Stage / Type Filter (Default: ALL stages live)
  const [summaryTypeFilter, setSummaryTypeFilter] = useState<SummaryTypeFilter>('ALL');

  // Synced Buyer Orders State (Live synced from Buyer Orders module)
  const [syncedOrders, setSyncedOrders] = useState<BuyerOrder[]>(() => {
    if (orders && orders.length > 0) return orders;
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      try {
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });

  // Sync prop orders or storage
  useEffect(() => {
    setSyncedOrders(orders || []);
  }, [orders]);

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setSyncedOrders([]);
          return;
        }
        const stored = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setSyncedOrders(parsed);
            return;
          }
        }
        setSyncedOrders([]);
      } catch (err) {
        console.error('Failed to sync buyer orders from localStorage', err);
      }
    };
    window.addEventListener('erp_buyer_orders_updated', syncFromStorage);
    window.addEventListener('erp_system_reset_blank', syncFromStorage);
    return () => {
      window.removeEventListener('erp_buyer_orders_updated', syncFromStorage);
      window.removeEventListener('erp_system_reset_blank', syncFromStorage);
    };
  }, []);

  useEffect(() => {
    const syncInspectionsFromStorage = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setRecords([]);
          return;
        }
        const stored = localStorage.getItem('erp_inspections_v1');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            if (parsed.length === 0) {
              setRecords([]);
              return;
            }
            const reconciled = parsed.map((r: any) => {
              const q = extractInspectionQuantities(r, syncedOrders);
              return {
                ...r,
                orderNumber: r.orderNumber || r.poNumber || (r.poNumbers && r.poNumbers[0]) || '',
                orderQuantity: q.orderQty,
                lotQuantity: q.lotQty,
                excessQuantity: q.excessQty,
                shortQuantity: q.shortQty,
                quantityVariance: q.diff,
              };
            });
            setRecords(reconciled);
            return;
          }
        }
        setRecords([]);
      } catch (err) {
        console.error('Failed to sync inspections from localStorage', err);
      }
    };
    const handleResetBlank = () => {
      setRecords([]);
      setSyncedOrders([]);
    };
    window.addEventListener('erp_inspection_records_updated', syncInspectionsFromStorage);
    window.addEventListener('erp_inspections_updated', syncInspectionsFromStorage);
    window.addEventListener('erp_buyer_orders_updated', syncInspectionsFromStorage);
    window.addEventListener('erp_production_orders_updated', syncInspectionsFromStorage);
    window.addEventListener('erp_system_reset_blank', handleResetBlank);
    return () => {
      window.removeEventListener('erp_inspection_records_updated', syncInspectionsFromStorage);
      window.removeEventListener('erp_inspections_updated', syncInspectionsFromStorage);
      window.removeEventListener('erp_buyer_orders_updated', syncInspectionsFromStorage);
      window.removeEventListener('erp_production_orders_updated', syncInspectionsFromStorage);
      window.removeEventListener('erp_system_reset_blank', handleResetBlank);
    };
  }, [syncedOrders]);

  // Delivery table search & filter states
  const [deliverySearch, setDeliverySearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState<'ALL' | 'URGENT' | 'PENDING' | 'PASSED'>('ALL');

  // Summary Date Range Filter
  type SummaryDateRange = 'today' | 'this_week' | 'this_month' | 'this_year' | 'all' | 'custom';
  const [summaryDateRange, setSummaryDateRange] = useState<SummaryDateRange>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  // Reconciliation Breakdown filter & search state
  type ReconciliationFilterMode = 'ALL' | 'BALANCED' | 'EXCESS' | 'SHORT' | 'FAILED';
  const [reconciliationFilter, setReconciliationFilter] = useState<ReconciliationFilterMode>('ALL');
  const [reconciliationSearch, setReconciliationSearch] = useState('');
  const [showReconciliationTable, setShowReconciliationTable] = useState(true);

  // Date and Stage filtered summary records (Default: Final Inspection)
  const filteredSummaryRecords = useMemo(() => {
    const now = new Date();
    return records.filter((r) => {
      // Stage / Type Filter: Default to 'FINAL'
      if (summaryTypeFilter !== 'ALL') {
        const rType = r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE');
        if (rType !== summaryTypeFilter) return false;
      }

      if (summaryDateRange === 'all') return true;
      const d = new Date(r.createdAt || '');
      if (isNaN(d.getTime())) return false;
      if (summaryDateRange === 'today') {
        return d.toDateString() === now.toDateString();
      }
      if (summaryDateRange === 'this_week') {
        const dayOfWeek = now.getDay();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - dayOfWeek);
        weekStart.setHours(0, 0, 0, 0);
        return d >= weekStart && d <= now;
      }
      if (summaryDateRange === 'this_month') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      if (summaryDateRange === 'this_year') {
        return d.getFullYear() === now.getFullYear();
      }
      if (summaryDateRange === 'custom') {
        const start = customStartDate ? new Date(customStartDate + 'T00:00:00') : null;
        const end = customEndDate ? new Date(customEndDate + 'T23:59:59') : null;
        if (start && d < start) return false;
        if (end && d > end) return false;
        return true;
      }
      return true;
    });
  }, [records, summaryTypeFilter, summaryDateRange, customStartDate, customEndDate]);

  // Global stage counts across all records for filter badges & 3-stage chart
  const stageCounts = useMemo(() => {
    const finalCount = records.filter(
      (r) => (r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE')) === 'FINAL'
    ).length;
    const preFinalCount = records.filter((r) => r.inspectionType === 'PRE_FINAL').length;
    const inlineCount = records.filter(
      (r) => (r.inspectionType || 'INLINE') === 'INLINE' && r.stage !== 'FINISHING_PACKING'
    ).length;
    return {
      FINAL: finalCount,
      PRE_FINAL: preFinalCount,
      INLINE: inlineCount,
      ALL: records.length,
    };
  }, [records]);

  // Nearby Delivery Orders synced from Buyer Order module
  const nearbyDeliveryOrders = useMemo(() => {
    return syncedOrders.map((ord) => {
      const dateStr = ord.shipDate || (ord as any).deliveryDate || ord.logistics?.etdDate || '';
      const d = dateStr ? new Date(dateStr) : null;
      const isValidDate = d && !isNaN(d.getTime());

      let daysRemaining = 999;
      let urgency: 'OVERDUE' | 'IMMINENT' | 'APPROACHING' | 'UPCOMING' | 'SCHEDULED' | 'UNDATED' = 'UNDATED';
      let urgencyLabel = 'Date Pending';
      let urgencyBadgeCls = 'bg-slate-100 text-slate-600 border-slate-200';

      if (isValidDate) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        daysRemaining = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (daysRemaining < 0) {
          urgency = 'OVERDUE';
          urgencyLabel = `Overdue (${Math.abs(daysRemaining)}d)`;
          urgencyBadgeCls = 'bg-rose-100 text-rose-800 border-rose-300 font-bold';
        } else if (daysRemaining === 0) {
          urgency = 'IMMINENT';
          urgencyLabel = 'Due Today';
          urgencyBadgeCls = 'bg-rose-100 text-rose-800 border-rose-300 font-bold';
        } else if (daysRemaining <= 7) {
          urgency = 'IMMINENT';
          urgencyLabel = `Due in ${daysRemaining}d`;
          urgencyBadgeCls = 'bg-rose-50 text-rose-700 border-rose-200 font-bold';
        } else if (daysRemaining <= 21) {
          urgency = 'APPROACHING';
          urgencyLabel = `Due in ${daysRemaining}d`;
          urgencyBadgeCls = 'bg-amber-50 text-amber-700 border-amber-200 font-semibold';
        } else if (daysRemaining <= 45) {
          urgency = 'UPCOMING';
          urgencyLabel = `In ${daysRemaining}d`;
          urgencyBadgeCls = 'bg-blue-50 text-blue-700 border-blue-200 font-medium';
        } else {
          urgency = 'SCHEDULED';
          urgencyLabel = `In ${daysRemaining}d`;
          urgencyBadgeCls = 'bg-slate-50 text-slate-600 border-slate-200 font-medium';
        }
      }

      // Check corresponding Final Inspection
      const finalInspection = records.find((r) => {
        const isFinal = (r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE')) === 'FINAL';
        if (!isFinal) return false;
        if (r.buyerOrderId && r.buyerOrderId === ord.id) return true;
        if (r.orderNumber) {
          if (r.orderNumber.trim() === ord.orderNumber.trim()) return true;
          const parts = r.orderNumber.split(',').map((s) => s.trim());
          if (parts.includes(ord.orderNumber.trim())) return true;
        }
        if (r.poNumbers && r.poNumbers.some((p) => p.trim() === ord.orderNumber.trim())) return true;
        if (
          r.styleNumber &&
          ord.styleNumber &&
          r.styleNumber.trim().toLowerCase() === ord.styleNumber.trim().toLowerCase() &&
          r.buyer?.toLowerCase().includes(ord.buyerName.toLowerCase().split(' ')[0])
        ) {
          return true;
        }
        return false;
      });

      const inspectionStatus: 'PASSED' | 'FAILED' | 'CONDITIONAL' | 'REQUIRED' | 'IN_PRODUCTION' =
        finalInspection
          ? (finalInspection.status === 'PASSED'
              ? 'PASSED'
              : finalInspection.status === 'REJECTED'
              ? 'FAILED'
              : 'CONDITIONAL')
          : (daysRemaining <= 14 || ord.status === 'READY_AUDIT' || ord.status === 'PACKING')
          ? 'REQUIRED'
          : 'IN_PRODUCTION';

      return {
        order: ord,
        deliveryDate: isValidDate ? d : null,
        deliveryDateStr: dateStr,
        daysRemaining,
        urgency,
        urgencyLabel,
        urgencyBadgeCls,
        finalInspection,
        inspectionStatus,
      };
    }).sort((a, b) => {
      if (!a.deliveryDate && !b.deliveryDate) return 0;
      if (!a.deliveryDate) return 1;
      if (!b.deliveryDate) return -1;
      return a.deliveryDate.getTime() - b.deliveryDate.getTime();
    });
  }, [syncedOrders, records]);

  // Filtered delivery orders
  const filteredDeliveryOrders = useMemo(() => {
    return nearbyDeliveryOrders.filter((item) => {
      if (deliveryFilter === 'URGENT') {
        if (item.urgency !== 'OVERDUE' && item.urgency !== 'IMMINENT') return false;
      } else if (deliveryFilter === 'PENDING') {
        if (item.finalInspection && item.finalInspection.status === 'PASSED') return false;
      } else if (deliveryFilter === 'PASSED') {
        if (!item.finalInspection || item.finalInspection.status !== 'PASSED') return false;
      }

      if (deliverySearch.trim()) {
        const q = deliverySearch.toLowerCase().trim();
        const o = item.order;
        const matches =
          o.orderNumber.toLowerCase().includes(q) ||
          o.buyerName.toLowerCase().includes(q) ||
          o.styleNumber.toLowerCase().includes(q) ||
          (o.styleDescription && o.styleDescription.toLowerCase().includes(q)) ||
          (o.brand && o.brand.toLowerCase().includes(q));
        if (!matches) return false;
      }

      return true;
    });
  }, [nearbyDeliveryOrders, deliveryFilter, deliverySearch]);

  // Delivery summary counts
  const deliverySummaryCounts = useMemo(() => {
    const total = nearbyDeliveryOrders.length;
    const urgent = nearbyDeliveryOrders.filter(
      (o) => o.urgency === 'OVERDUE' || o.urgency === 'IMMINENT' || o.daysRemaining <= 14
    ).length;
    const pendingInsp = nearbyDeliveryOrders.filter(
      (o) => !o.finalInspection || o.finalInspection.status !== 'PASSED'
    ).length;
    const passed = nearbyDeliveryOrders.filter(
      (o) => o.finalInspection && o.finalInspection.status === 'PASSED'
    ).length;
    return { total, urgent, pendingInsp, passed };
  }, [nearbyDeliveryOrders]);

  // Handler to start prefilled inspection for an order
  const handleStartInspectionForOrder = (ord: BuyerOrder) => {
    const derivedSizes = deriveSizeBreakdownFromBuyerOrder(ord, ord.orderQuantity, 315);
    const draftRecord: Partial<InspectionRecord> = {
      id: `insp-draft-${Date.now()}`,
      inspectionCode: `QMS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      inspectionType: 'FINAL',
      stage: 'FINISHING_PACKING',
      buyerOrderId: ord.id,
      orderNumber: ord.orderNumber,
      poNumbers: [ord.orderNumber],
      buyer: ord.buyerName,
      styleNumber: ord.styleNumber,
      styleDescription: ord.styleDescription || '',
      orderQuantity: ord.orderQuantity,
      lotQuantity: ord.orderQuantity,
      cartonCount: Math.ceil(ord.orderQuantity / 24),
      packedPercent: 100,
      status: 'PASSED',
      passCount: 315,
      sampleSize: 315,
      defectCount: 0,
      majorDefects: 0,
      minorDefects: 0,
      criticalDefects: 0,
      sizeBreakdown: derivedSizes,
      createdAt: new Date().toISOString(),
      inspectionBy: 'SELF',
      inspectorName: '',
      factoryUnit: 'Unit 01 (Dhaka Complex)',
      shift: 'General Shift',
      remarks: `Pre-shipment Final Random Inspection (FRI) for Order ${ord.orderNumber}. Synced from Buyer Order Module. Delivery target: ${ord.shipDate || 'N/A'}.`,
    };
    setSubView({ type: 'add', initialRecord: draftRecord });
  };

  // Summary Aggregates
  const summaryAgg = useMemo(() => {
    const recs = filteredSummaryRecords;
    let totalInspectedQty = 0;
    let totalOrderQty = 0;
    let totalExcessQty = 0;
    let totalShortQty = 0;
    let totalFailedQty = 0;
    let totalPassedQty = 0;
    let balancedCount = 0;
    let excessCount = 0;
    let shortCount = 0;
    const failedRecordsList: { record: InspectionRecord; failedQty: number; orderQty: number; po: string; buyer: string; stage: string; style: string }[] = [];

    recs.forEach((r) => {
      const q = extractInspectionQuantities(r, syncedOrders);
      totalInspectedQty += q.lotQty;
      totalOrderQty += q.orderQty;
      totalExcessQty += q.excessQty;
      totalShortQty += q.shortQty;

      if (q.isFailed) {
        totalFailedQty += q.failedQty;
        failedRecordsList.push({
          record: r,
          failedQty: q.failedQty,
          orderQty: q.orderQty,
          po: r.orderNumber || (r as any).poNumber || (r.poNumbers && r.poNumbers[0]) || 'PO-N/A',
          buyer: r.buyer || 'Unknown',
          stage: r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE'),
          style: r.styleNumber || '—',
        });
      } else if (r.status === 'PASSED') {
        totalPassedQty += q.lotQty;
      }

      if (q.excessQty > 0) excessCount++;
      else if (q.shortQty > 0) shortCount++;
      else balancedCount++;
    });

    const netVariance = totalInspectedQty - totalOrderQty;
    const fulfillmentRate = totalOrderQty > 0 ? ((totalInspectedQty / totalOrderQty) * 100).toFixed(1) : '100.0';

    const passCount = recs.filter((r) => r.status === 'PASSED').length;
    const failCount = recs.filter((r) => r.status === 'REJECTED' || (r.status as string) === 'FAILED').length;
    const recheckCount = recs.filter((r) => r.status === 'CONDITIONAL_PASS').length;
    const total = recs.length || 1;
    const passRate = ((passCount / total) * 100).toFixed(1);
    const failRate = ((failCount / total) * 100).toFixed(1);
    const recheckRate = ((recheckCount / total) * 100).toFixed(1);

    const failedLotsCount = failCount;
    const failedQtyPct = totalInspectedQty > 0 ? ((totalFailedQty / totalInspectedQty) * 100).toFixed(1) : '0.0';

    const totalSampled = recs.reduce((s, r) => s + (r.sampleSize || 0), 0);
    const totalDefects = recs.reduce((s, r) => s + (r.defectCount || 0), 0);
    const criticalDefects = recs.reduce((s, r) => s + (r.criticalDefects || 0), 0);
    const majorDefects = recs.reduce((s, r) => s + (r.majorDefects || 0), 0);
    const minorDefects = recs.reduce((s, r) => s + (r.minorDefects || 0), 0);

    const inlineCount = recs.filter((r) => (r.inspectionType || 'INLINE') === 'INLINE').length;
    const preFinalCount = recs.filter((r) => r.inspectionType === 'PRE_FINAL').length;
    const finalCount = recs.filter((r) => r.inspectionType === 'FINAL').length;

    // Top defects aggregation
    const defectMap = new Map<string, { type: string; severity: string; total: number }>();
    recs.forEach((r) => {
      (r.defects || []).forEach((d) => {
        const key = d.defectType;
        const existing = defectMap.get(key);
        if (existing) {
          existing.total += d.count || 1;
        } else {
          defectMap.set(key, { type: d.defectType, severity: d.severity, total: d.count || 1 });
        }
      });
    });
    const topDefects = Array.from(defectMap.values()).sort((a, b) => b.total - a.total).slice(0, 6);
    const maxDefectCount = topDefects.length > 0 ? topDefects[0].total : 1;

    // Buyer performance
    const buyerMap = new Map<string, { buyer: string; totalQty: number; pass: number; fail: number; recheck: number; count: number }>();
    recs.forEach((r) => {
      const q = extractInspectionQuantities(r, syncedOrders);
      const b = r.buyer || 'Unknown';
      const existing = buyerMap.get(b);
      if (existing) {
        existing.totalQty += q.lotQty;
        existing.count++;
        if (r.status === 'PASSED') existing.pass++;
        else if (r.status === 'REJECTED' || (r.status as string) === 'FAILED') existing.fail++;
        else if (r.status === 'CONDITIONAL_PASS') existing.recheck++;
      } else {
        buyerMap.set(b, {
          buyer: b,
          totalQty: q.lotQty,
          count: 1,
          pass: r.status === 'PASSED' ? 1 : 0,
          fail: (r.status === 'REJECTED' || (r.status as string) === 'FAILED') ? 1 : 0,
          recheck: r.status === 'CONDITIONAL_PASS' ? 1 : 0,
        });
      }
    });
    const buyerPerformance = Array.from(buyerMap.values()).sort((a, b) => b.totalQty - a.totalQty);

    // Per-record reconciliation data for charts & live reconciliation table
    const barChartData = recs.map((r) => {
      const q = extractInspectionQuantities(r, syncedOrders);
      const rawPo = r.orderNumber || (r as any).poNumber || (r.poNumbers && r.poNumbers[0]) || r.inspectionCode.slice(-4);
      const buyerShort = (r.buyer || 'QA').split(' ')[0].replace(/[^a-zA-Z]/g, '');
      const stage = r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE');
      const variancePct = q.orderQty > 0 ? Number(((q.diff / q.orderQty) * 100).toFixed(1)) : 0;

      return {
        id: r.id,
        inspectionCode: r.inspectionCode,
        buyer: r.buyer || 'Unknown',
        poNumber: rawPo,
        style: r.styleNumber || 'N/A',
        styleDescription: r.styleDescription || '',
        stage,
        status: r.status,
        label: `${buyerShort} (${rawPo.split(',')[0].trim().replace(/^PO-/, '')})`,
        shortLabel: rawPo.split(',')[0].trim().replace(/^PO-/, ''),
        orderQty: q.orderQty,
        inspectedQty: q.lotQty,
        diff: q.diff,
        variancePct,
        isExcess: q.excessQty > 0,
        isShort: q.shortQty > 0,
        isBalanced: q.diff === 0,
        isFailed: q.isFailed,
        failedQty: q.failedQty,
        record: r,
      };
    });

    return {
      totalInspectedQty, totalOrderQty, totalExcessQty, totalShortQty,
      totalFailedQty, failedLotsCount, failedQtyPct, totalPassedQty, failedRecordsList,
      netVariance, fulfillmentRate, balancedCount, excessCount, shortCount,
      passCount, failCount, recheckCount, passRate, failRate, recheckRate,
      totalSampled, totalDefects, criticalDefects, majorDefects, minorDefects,
      inlineCount, preFinalCount, finalCount,
      topDefects, maxDefectCount,
      buyerPerformance, barChartData,
      recordCount: recs.length,
    };
  }, [filteredSummaryRecords, syncedOrders]);

  // KPIs (used by list tab and stages tab)
  const passedCount = records.filter((r) => r.status === 'PASSED').length;
  const failedCount = records.filter((r) => r.status === 'REJECTED').length;
  const conditionalCount = records.filter((r) => r.status === 'CONDITIONAL_PASS').length;
  const passRate = ((passedCount / (records.length || 1)) * 100).toFixed(1);
  const totalAuditedPcs = records.reduce((sum, r) => sum + r.sampleSize, 0);
  const criticalHolds = records.filter((r) => r.criticalDefects > 0).length;

  const inlineCount = records.filter((r) => (r.inspectionType || 'INLINE') === 'INLINE').length;
  const preFinalCount = records.filter((r) => r.inspectionType === 'PRE_FINAL').length;
  const finalCount = records.filter((r) => r.inspectionType === 'FINAL').length;

  // Handlers for Save, Edit, Duplicate, Delete
  const handleSaveInspection = async (recordData: InspectionRecord) => {
    const lot = Number(recordData.lotQuantity) || 0;
    const ord = Number(recordData.orderQuantity) || 0;
    const diff = lot - ord;
    const reconciledData: InspectionRecord = {
      ...recordData,
      orderQuantity: ord,
      lotQuantity: lot,
      excessQuantity:
        recordData.excessQuantity !== undefined && recordData.excessQuantity !== null && Number(recordData.excessQuantity) > 0
          ? Number(recordData.excessQuantity)
          : (diff > 0 ? diff : 0),
      shortQuantity:
        recordData.shortQuantity !== undefined && recordData.shortQuantity !== null && Number(recordData.shortQuantity) > 0
          ? Number(recordData.shortQuantity)
          : (diff < 0 ? Math.abs(diff) : 0),
      quantityVariance:
        recordData.quantityVariance !== undefined && recordData.quantityVariance !== null
          ? Number(recordData.quantityVariance)
          : diff,
    };

    const existingIndex = records.findIndex((r) => r.id === reconciledData.id);
    let updatedList: InspectionRecord[];

    if (existingIndex >= 0) {
      updatedList = records.map((r) => (r.id === reconciledData.id ? reconciledData : r));
      trackEntityUpdate(
        'INSPECTION',
        reconciledData.id,
        reconciledData.inspectionCode,
        records[existingIndex],
        reconciledData,
        {
          userName: user?.name || reconciledData.inspectorName || 'QA Auditor',
          userRole: user?.role || 'QA_MANAGER',
          userId: user?.id,
          summary: `Updated Inspection ${reconciledData.inspectionCode} (${reconciledData.stage}) - Status: ${reconciledData.status}`,
        }
      );
      showToast(`Updated inspection record ${reconciledData.inspectionCode}`);
      setSubView({ type: 'details', record: reconciledData });
    } else {
      updatedList = [reconciledData, ...records];
      trackEntityCreate(
        'INSPECTION',
        reconciledData.id,
        reconciledData.inspectionCode,
        reconciledData,
        {
          userName: user?.name || reconciledData.inspectorName || 'QA Auditor',
          userRole: user?.role || 'QA_MANAGER',
          userId: user?.id,
          summary: `Created Inspection ${reconciledData.inspectionCode} (${reconciledData.stage}) - Result: ${reconciledData.status}`,
        }
      );
      showToast(`Logged new ${reconciledData.inspectionType || ''} inspection ${reconciledData.inspectionCode}`);
      setSubView({ type: 'none' });
    }

    setRecords(updatedList);
    if (onUpdateRecords) {
      onUpdateRecords(updatedList);
    }

    // Persist locally and trigger reactive cross-module sync
    broadcastInspectionsSync(updatedList);

    const statusUpper = String(reconciledData.status || '').toUpperCase();
    if (statusUpper === 'FAILED' || statusUpper === 'FAIL' || statusUpper === 'REJECTED') {
      NotificationService.triggerAlert({
        alertTypeId: 'aql_critical_failure',
        title: `AQL Inspection Failed — ${reconciledData.inspectionCode} (${reconciledData.styleNumber || reconciledData.orderNumber || 'Style'})`,
        message: `${reconciledData.inspectionType || reconciledData.stage || 'QC'} inspection failed for ${reconciledData.styleNumber || reconciledData.orderNumber || 'Order'} (Critical: ${reconciledData.criticalDefects || 0}, Major: ${reconciledData.majorDefects || 0}).`,
        module: 'inspections',
        severity: 'urgent',
        linkId: reconciledData.id,
        dedupeKey: `aql_fail:${reconciledData.id}:${statusUpper}`,
      });
    }

    // Auto-update matched Buyer Order(s) Production Stage Status to FINAL_AUDIT_PASS whenever a Final Inspection PASSES
    // (covers both single PO and all POs inside a Combined Inspection; preserves SHIPPED if already shipped)
    if (
      reconciledData.status === 'PASSED' &&
      isFinalInspectionRecord(reconciledData) &&
      syncedOrders.length > 0
    ) {
      const updatedOrdersBatch: BuyerOrder[] = [];
      const updatedOrdersList = syncedOrders.map((ord) => {
        if (doesOrderMatchInspection(ord, reconciledData)) {
          const nextOrd = applyFinalAuditPassToOrder(
            ord,
            reconciledData,
            user?.name || reconciledData.inspectorName || 'QA Auditor'
          );
          if (
            ord.status !== nextOrd.status ||
            ord.productionTracking?.currentStage !== nextOrd.productionTracking?.currentStage
          ) {
            updatedOrdersBatch.push(nextOrd);
            return nextOrd;
          }
        }
        return ord;
      });

      if (updatedOrdersBatch.length > 0) {
        setSyncedOrders(updatedOrdersList);
        if (onUpdateOrders) {
          onUpdateOrders(updatedOrdersList);
        }
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(updatedOrdersList));
            window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated', { detail: updatedOrdersList }));
            window.dispatchEvent(new CustomEvent('erp_module_buyer_orders_updated', { detail: updatedOrdersList }));
          } catch {}
        }

        const updatedNames = updatedOrdersBatch.map((o) => o.orderNumber).join(', ');
        showToast(
          `Final Inspection ${reconciledData.inspectionCode} PASSED — ${updatedNames} marked as Final Audit Pass & closed for new entries.`
        );

        // Persist each updated order to MySQL / central store
        try {
          const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
          };
          for (const updatedOrder of updatedOrdersBatch) {
            fetch('/api/buyer-orders', {
              method: 'POST',
              headers,
              body: JSON.stringify({ order: updatedOrder }),
            }).catch(() => {});
          }
        } catch {}
      }
    }

    // Attempt backend persistence and reconcile canonical server record
    try {
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      };
      const res = existingIndex >= 0
        ? await fetch('/api/qms/inspections', {
            method: 'PUT',
            headers: authHeaders,
            body: JSON.stringify(reconciledData),
          })
        : await fetch('/api/qms/inspections', {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify(reconciledData),
          });
      if (res.ok) {
        const resBody = await res.json().catch(() => null);
        const savedRecord: InspectionRecord | undefined = resBody?.record;
        if (savedRecord && savedRecord.id) {
          const syncedList = updatedList.map((r) =>
            r.id === reconciledData.id ? savedRecord : r
          );
          setRecords(syncedList);
          if (onUpdateRecords) {
            onUpdateRecords(syncedList);
          }
          broadcastInspectionsSync(syncedList);
          if (existingIndex >= 0) {
            setSubView((prev) =>
              prev.type === 'details' && prev.record.id === savedRecord.id
                ? { type: 'details', record: savedRecord }
                : prev
            );
          }
        }
      }
    } catch {
      // Offline fallback
    }
  };

  const handleDuplicateInspection = async (rec: InspectionRecord) => {
    const duplicated: InspectionRecord = {
      ...rec,
      id: `insp-dup-${Date.now()}`,
      inspectionCode: `QMS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
    };
    const updated = [duplicated, ...records];
    setRecords(updated);
    if (onUpdateRecords) onUpdateRecords(updated);
    broadcastInspectionsSync(updated);
    trackEntityCreate(
      'INSPECTION',
      duplicated.id,
      duplicated.inspectionCode,
      duplicated,
      {
        userName: user?.name || duplicated.inspectorName || 'QA Auditor',
        userRole: user?.role || 'QA_MANAGER',
        userId: user?.id,
        summary: `Duplicated Inspection ${duplicated.inspectionCode} from ${rec.inspectionCode}`,
      }
    );
    showToast(`Duplicated audit as ${duplicated.inspectionCode}`);

    try {
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      const res = await fetch('/api/qms/inspections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify(duplicated),
      });
      if (res.ok) {
        const resBody = await res.json().catch(() => null);
        const savedRecord: InspectionRecord | undefined = resBody?.record;
        if (savedRecord && savedRecord.id) {
          const synced = updated.map((r) => (r.id === duplicated.id ? savedRecord : r));
          setRecords(synced);
          if (onUpdateRecords) onUpdateRecords(synced);
          broadcastInspectionsSync(synced);
        }
      }
    } catch {
      // Offline fallback
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal || deleteModal.records.length === 0) return;
    const deleteIds = deleteModal.records.map((r) => r.id);
    const updated = records.filter((r) => !deleteIds.includes(r.id));
    setRecords(updated);
    if (onUpdateRecords) onUpdateRecords(updated);
    broadcastInspectionsSync(updated);

    for (const r of deleteModal.records) {
      trackEntityDelete(
        'INSPECTION',
        r.id,
        r.inspectionCode,
        r,
        {
          userName: user?.name || 'QA Auditor',
          userRole: user?.role || 'QA_MANAGER',
          userId: user?.id,
          summary: `Deleted Inspection Audit ${r.inspectionCode}`,
        }
      );
    }

    const count = deleteModal.records.length;
    showToast(count === 1 ? `Deleted audit ${deleteModal.records[0].inspectionCode}` : `Deleted ${count} inspection audits`);

    if (subView.type === 'details' && deleteModal.records.some((r) => r.id === subView.record.id)) {
      setSubView({ type: 'none' });
    }

    // Backend deletion
    try {
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      for (const r of deleteModal.records) {
        await fetch(`/api/qms/inspections?id=${r.id}`, {
          method: 'DELETE',
          headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
        });
      }
    } catch {
      // ignore
    }

    setDeleteModal(null);
  };

  // Filtered Records (including Date Range)
  const filteredRecords = records.filter((r) => {
    const recType = r.inspectionType || 'INLINE';
    const matchesType = typeFilter === 'ALL' || recType === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const matchesBuyer = buyerFilter === 'ALL' || r.buyer === buyerFilter;

    const recDate = r.inspectionDate || (r.createdAt ? r.createdAt.split('T')[0] : '');
    const matchesStartDate = !startDateFilter || (recDate && recDate >= startDateFilter);
    const matchesEndDate = !endDateFilter || (recDate && recDate <= endDateFilter);

    return matchesType && matchesStatus && matchesBuyer && matchesStartDate && matchesEndDate;
  });

  // Unique Buyers list for dropdown
  const uniqueBuyers = Array.from(new Set(records.map((r) => r.buyer).filter(Boolean)));

  // Batch Actions - Styled identically to Buyer & Order module
  const batchActions: BatchAction<InspectionRecord>[] = [
    {
      label: 'Delete Selected',
      variant: 'danger',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      onClick: (selected) => {
        setDeleteModal({ isOpen: true, records: selected });
      },
    },
    {
      label: 'Export Selected (PDF/Excel)',
      variant: 'default',
      icon: <FileDown className="w-3.5 h-3.5" />,
      onClick: (selected) => {
        setSelectedRecordsForExport(selected);
        setIsGlobalExportModalOpen(true);
      },
    },
    {
      label: 'Sign-Off & Approve',
      variant: 'success',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      onClick: (selected) => {
        if (!permissions.canApproveQualityGrade) {
          showToast(`RBAC Alert: Only QA Managers and Admins can sign off audits. Your role: ${user.role}`);
          return;
        }
        showToast(`Signed off QA certificates for ${selected.length} inspection lot(s).`);
      },
    },
  ];

  // Column Definitions - Rich, Interactive, with Actions Styled like Buyer & Order module
  const columns: ColumnDef<InspectionRecord>[] = [
    {
      key: 'inspectionCode',
      header: 'Audit Code',
      accessorKey: 'inspectionCode',
      sortable: true,
      accessor: (r) => r.inspectionCode,
      cell: (r) => {
        const isCombined =
          r.isCombinedInspection ||
          (r.poNumbers && r.poNumbers.length > 1) ||
          (r.combinedOrders && r.combinedOrders.length > 1) ||
          (r.orderNumber && r.orderNumber.includes(','));
        const poCount =
          r.combinedOrders?.length ||
          r.poNumbers?.length ||
          (r.orderNumber ? r.orderNumber.split(',').length : 1);

        return (
          <div>
            <span className="font-mono font-bold text-blue-700 text-xs block">{r.inspectionCode}</span>
            {isCombined ? (
              <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                ⚡ Combined ({poCount} POs)
              </span>
            ) : r.orderNumber ? (
              <span className="text-[10px] font-mono text-slate-500 block truncate max-w-[140px]">
                PO: {r.orderNumber}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'inspectionDate',
      header: 'Inspection Date',
      accessorKey: 'inspectionDate',
      sortable: true,
      accessor: (r) => r.inspectionDate || (r.createdAt ? r.createdAt.split('T')[0] : ''),
      cell: (r) => {
        const dateVal = r.inspectionDate || (r.createdAt ? r.createdAt.split('T')[0] : 'N/A');
        return (
          <div className="text-xs">
            <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
              <Calendar className="w-3 h-3 text-blue-600" />
              <span>{dateVal}</span>
            </span>
          </div>
        );
      },
    },
    {
      key: 'inspectionType',
      header: 'Inspection Type',
      accessorKey: 'inspectionType',
      sortable: true,
      accessor: (r) => r.inspectionType || 'INLINE',
      cell: (r) => {
        const typeKey: InspectionType = r.inspectionType || 'INLINE';
        const badge = TYPE_BADGES[typeKey] || TYPE_BADGES.INLINE;
        return (
          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badge.cls}`}>
            <span>{badge.icon}</span>
            <span>{badge.label}</span>
          </span>
        );
      },
    },
    {
      key: 'styleNumber',
      header: 'Style',
      accessorKey: 'styleNumber',
      sortable: true,
      accessor: (r) => r.styleNumber,
      cell: (r) => (
        <div className="min-w-0">
          <div className="font-mono font-bold text-slate-900 text-xs truncate max-w-[150px]">
            {r.styleNumber}
          </div>
          {r.styleDescription && (
            <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
              {r.styleDescription}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'buyer',
      header: 'Buyer Brand',
      accessorKey: 'buyer',
      sortable: true,
      accessor: (r) => r.buyer,
      cell: (r) => (
        <div className="text-xs">
          <span className="font-medium text-slate-800">{r.buyer}</span>
          {r.factoryUnit && (
            <span className="text-[10px] text-slate-400 block">{r.factoryUnit.split('(')[0]}</span>
          )}
        </div>
      ),
    },
    {
      key: 'lotQuantity',
      header: 'Order / Inspected (Variance)',
      accessorKey: 'lotQuantity',
      sortable: true,
      accessor: (r) => {
        const q = extractInspectionQuantities(r, syncedOrders);
        return q.lotQty || q.orderQty || 0;
      },
      cell: (r) => {
        const q = extractInspectionQuantities(r, syncedOrders);
        const ord = q.orderQty;
        const insp = q.lotQty;
        const diff = q.diff;
        const pct = ord > 0 ? ((diff / ord) * 100).toFixed(1) : '0.0';
        const isExcess = q.excessQty > 0;
        const isShort = q.shortQty > 0;

        return (
          <div className="text-xs">
            <div className="flex items-center gap-1 font-mono font-bold">
              <span className="text-blue-700">{insp.toLocaleString()}</span>
              <span className="text-slate-400 font-normal">/ {ord.toLocaleString()} pcs</span>
            </div>
            <div className="mt-0.5 flex flex-col gap-0.5">
              {isExcess && (
                <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  +{diff.toLocaleString()} pcs (+{pct}%) Excess
                </span>
              )}
              {isShort && (
                <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200">
                  -{Math.abs(diff).toLocaleString()} pcs ({pct}%) Short
                </span>
              )}
              {!isExcess && !isShort && (
                <span className="text-[10px] text-slate-500 font-medium">
                  100% matched
                </span>
              )}
              {q.isFailed && (
                <span className="inline-flex items-center gap-1 text-[9.5px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300">
                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                  Failed: {q.failedQty.toLocaleString()} pcs (Quarantine Hold)
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'sampleSize',
      header: 'AQL Sampling',
      accessorKey: 'sampleSize',
      sortable: true,
      accessor: (r) => r.sampleSize,
      align: 'right',
      cell: (r) => {
        const pr = ((r.passCount / r.sampleSize) * 100).toFixed(0);
        return (
          <div className="text-right">
            <span className="font-mono font-bold text-slate-900 text-xs block">
              {r.passCount}/{r.sampleSize}
            </span>
            <span className="text-[10px] text-slate-400 block">{pr}% pass rate</span>
          </div>
        );
      },
    },
    {
      key: 'defectCount',
      header: 'Defects (Crit/Maj/Min)',
      accessorKey: 'defectCount',
      sortable: true,
      accessor: (r) => r.defectCount,
      cell: (r) => (
        <div className="flex items-center gap-1 text-[10px] font-mono">
          {r.criticalDefects > 0 && (
            <span className="px-1.5 py-0.5 rounded font-black bg-rose-100 text-rose-800 border border-rose-200">
              Crit:{r.criticalDefects}
            </span>
          )}
          {r.majorDefects > 0 && (
            <span className="px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-800 border border-amber-200">
              Maj:{r.majorDefects}
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
            Min:{r.minorDefects}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'QC Verdict',
      accessorKey: 'status',
      sortable: true,
      accessor: (r) => r.status,
      cell: (r) => <InspectionStatusChip status={r.status} />,
    },
    {
      key: 'inspectorName',
      header: 'Inspector & Mode',
      accessorKey: 'inspectorName',
      sortable: true,
      accessor: (r) => r.inspectorName,
      cell: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 truncate max-w-[140px]">
            {r.inspectorName || 'Not Specified'}
          </div>
          <span
            className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold border ${
              r.inspectionBy === 'THIRD_PARTY'
                ? 'bg-purple-50 text-purple-700 border-purple-200'
                : 'bg-sky-50 text-sky-700 border-sky-200'
            }`}
          >
            {r.inspectionBy === 'THIRD_PARTY' ? 'Third Party' : 'Self Inspection'}
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      cell: (r) => (
        <div className="flex items-center justify-center gap-1">
          {/* View Button */}
          <button
            type="button"
            onClick={() => setSubView({ type: 'details', record: r })}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] transition-colors cursor-pointer"
            title="View full audit details"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View</span>
          </button>

          {/* Individual Export Button */}
          {canExport && (
            <button
              type="button"
              onClick={() => {
                setRecordForSingleExport(r);
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
              title="Export AQL Certificate (PDF or Excel)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Edit Button */}
          {canEdit && (
            <button
              type="button"
              onClick={() => setSubView({ type: 'edit', record: r })}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Edit audit record"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Duplicate Button */}
          {canCreate && (
            <button
              type="button"
              onClick={() => handleDuplicateInspection(r)}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Duplicate audit record"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Delete Button */}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteModal({ isOpen: true, records: [r] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title="Delete audit record"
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
      {/* Toast Notification Matching Buyer & Order Module */}
      {toastMessage && (
        <div className="fixed top-16 sm:top-5 inset-x-3 sm:inset-x-auto sm:right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal && (
        <DeleteConfirmationModal
          isOpen={deleteModal.isOpen}
          title="Delete Quality Inspection Audit"
          message={
            deleteModal.records.length === 1
              ? `Are you sure you want to permanently delete audit ${deleteModal.records[0].inspectionCode} for style ${deleteModal.records[0].styleNumber}?`
              : `Are you sure you want to permanently delete these ${deleteModal.records.length} inspection audits?`
          }
          items={deleteModal.records.map((r) => ({
            id: r.id,
            title: r.inspectionCode,
            subtitle: `${r.buyer} • Style: ${r.styleNumber} • ${r.stage}`,
            value: `${r.passCount}/${r.sampleSize} (${r.status})`,
          }))}
          itemTypeLabel="inspection record"
          confirmLabel="Delete Audit"
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteModal(null)}
        />
      )}

      {/* TOP MODULE HEADER */}
      {subView.type !== 'details' && subView.type !== 'mobile' && (
        <ModuleHeader
          title="Inspections"
          activeView={subView.type !== 'none' ? 'list' : viewMode}
          onViewChange={(mode) => {
            setSubView({ type: 'none' });
            setViewMode(mode);
          }}
          customTabs={[
            { id: 'summary', label: 'Summary' },
            { id: 'list', label: 'Inspection List', count: records.length },
            { id: 'stages', label: '3-Stage Pipeline' },
          ]}
          actions={
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {canExport && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRecordsForExport([]);
                    setIsGlobalExportModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl transition-colors shadow-2xs hover:shadow-xs cursor-pointer shrink-0"
                  title="Global Export: Inspection Register (PDF or Excel)"
                >
                  <FileDown className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden sm:inline">Export Audits</span>
                  <span className="sm:hidden">Export</span>
                </button>
              )}
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setSubView({ type: 'mobile' })}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0"
                  title="Mobile Inspection Entry: Touch-optimized 10-Step Handheld Walkthrough"
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Mobile Entry</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                </button>
              )}
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setSubView({ type: 'add' })}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
                  title="Log new quality inspection audit"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Inspection</span>
                  <span className="sm:hidden">Add</span>
                </button>
              )}
            </div>
          }
        />
      )}

      {/* RENDER DEDICATED SEPARATE SUB-PAGES */}
      {subView.type === 'details' ? (
        <InspectionDetailsPage
          record={subView.record}
          allRecords={records}
          orders={syncedOrders}
          onBack={() => setSubView({ type: 'none' })}
          onEdit={(rec) => setSubView({ type: 'edit', record: rec })}
          onDuplicate={handleDuplicateInspection}
          onDelete={(rec) => setDeleteModal({ isOpen: true, records: [rec] })}
          onExport={(rec) => {
            setRecordForSingleExport(rec);
            setIsSingleExportModalOpen(true);
          }}
          onSelectRecord={(rec) => setSubView({ type: 'details', record: rec })}
          showToast={showToast}
        />
      ) : subView.type === 'mobile' ? (
        <MobileInspectionEntryPage
          orders={syncedOrders}
          existingInspections={records}
          initialRecord={(subView as any).initialRecord || (subView as any).record}
          onSave={handleSaveInspection}
          onBack={() => setSubView({ type: 'none' })}
          onCancel={() => setSubView({ type: 'none' })}
          showToast={showToast}
        />
      ) : subView.type === 'add' ? (
        <InspectionEntryPage
          mode="add"
          record={subView.initialRecord as InspectionRecord | undefined}
          orders={syncedOrders}
          existingInspections={records}
          onSave={handleSaveInspection}
          onCancel={() => setSubView({ type: 'none' })}
          showToast={showToast}
        />
      ) : subView.type === 'edit' ? (
        <InspectionEntryPage
          mode="edit"
          record={subView.record}
          orders={syncedOrders}
          existingInspections={records}
          onSave={handleSaveInspection}
          onCancel={() => setSubView({ type: 'details', record: subView.record })}
          showToast={showToast}
        />
      ) : (
        <>
          {/* TAB 1: SUMMARY DASHBOARD */}
          {viewMode === 'summary' && (
            <div className="space-y-5 animate-in fade-in duration-200">

              {/* ── Inspection Type / Stage Selector Bar (Default: FINAL) ── */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm ${
                      summaryTypeFilter === 'FINAL'
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/20'
                        : summaryTypeFilter === 'PRE_FINAL'
                        ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/20'
                        : summaryTypeFilter === 'INLINE'
                        ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20'
                        : 'bg-gradient-to-br from-slate-700 to-slate-900 shadow-slate-900/20'
                    }`}>
                      {summaryTypeFilter === 'FINAL' ? (
                        <ShieldCheck className="w-5 h-5" />
                      ) : summaryTypeFilter === 'PRE_FINAL' ? (
                        <Package className="w-5 h-5" />
                      ) : summaryTypeFilter === 'INLINE' ? (
                        <Layers className="w-5 h-5" />
                      ) : (
                        <BarChart3 className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900">
                          {summaryTypeFilter === 'FINAL'
                            ? 'Final Inspection (FRI) Summary'
                            : summaryTypeFilter === 'PRE_FINAL'
                            ? 'Pre-Final Inspection Summary'
                            : summaryTypeFilter === 'INLINE'
                            ? 'Inline QC Audit Summary'
                            : 'Consolidated Inspection Summary (All Stages)'}
                        </h2>
                        {summaryTypeFilter === 'FINAL' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            Default Focus
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {summaryTypeFilter === 'FINAL'
                          ? 'Pre-shipment Final Random Inspection (FRI) metrics, AQL 2.5 defect rates & delivery readiness.'
                          : summaryTypeFilter === 'PRE_FINAL'
                          ? 'Mid-production & finishing stage packaging, assortment & critical measurement checkpoints.'
                          : summaryTypeFilter === 'INLINE'
                          ? 'Cutting & sewing line quality audits, operator SPI performance & needle control logs.'
                          : 'Combined quality intelligence across all 3 production stages (Inline, Pre-Final, and Final FRI).'}
                      </p>
                    </div>
                  </div>

                  {/* Stage Switcher Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                    {[
                      {
                        id: 'FINAL' as SummaryTypeFilter,
                        label: 'Final FRI (Default)',
                        icon: '🏆',
                        count: stageCounts.FINAL,
                        activeCls: 'bg-emerald-600 text-white shadow-sm',
                      },
                      {
                        id: 'PRE_FINAL' as SummaryTypeFilter,
                        label: 'Pre-Final',
                        icon: '📦',
                        count: stageCounts.PRE_FINAL,
                        activeCls: 'bg-amber-600 text-white shadow-sm',
                      },
                      {
                        id: 'INLINE' as SummaryTypeFilter,
                        label: 'Inline QC',
                        icon: '🧵',
                        count: stageCounts.INLINE,
                        activeCls: 'bg-blue-600 text-white shadow-sm',
                      },
                      {
                        id: 'ALL' as SummaryTypeFilter,
                        label: 'All Stages',
                        icon: '🌐',
                        count: stageCounts.ALL,
                        activeCls: 'bg-slate-800 text-white shadow-sm',
                      },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSummaryTypeFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          summaryTypeFilter === tab.id
                            ? tab.activeCls
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                        }`}
                      >
                        <span>{tab.icon}</span>
                        <span>{tab.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                            summaryTypeFilter === tab.id
                              ? 'bg-white/25 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date Range Sub-Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Calendar className="w-4 h-4 text-slate-400 mr-1" />
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Period:</span>
                  {[
                    { key: 'today' as SummaryDateRange, label: 'Today' },
                    { key: 'this_week' as SummaryDateRange, label: 'This Week' },
                    { key: 'this_month' as SummaryDateRange, label: 'This Month' },
                    { key: 'this_year' as SummaryDateRange, label: 'This Year' },
                    { key: 'all' as SummaryDateRange, label: 'All Time' },
                    { key: 'custom' as SummaryDateRange, label: 'Custom Range' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setSummaryDateRange(tab.key)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        summaryDateRange === tab.key
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}

                  {summaryDateRange === 'custom' && (
                    <div className="flex items-center gap-2 ml-2">
                      <input
                        type="date"
                        value={customStartDate}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="px-2 py-1 text-xs rounded-lg border border-slate-300 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-xs text-slate-400">to</span>
                      <input
                        type="date"
                        value={customEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="px-2 py-1 text-xs rounded-lg border border-slate-300 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  )}

                  <span className="ml-auto text-[11px] font-mono text-slate-400">
                    {summaryAgg.recordCount} audit{summaryAgg.recordCount !== 1 ? 's' : ''} in {summaryTypeFilter === 'ALL' ? 'all stages' : summaryTypeFilter}
                  </span>
                </div>
              </div>

              {/* ── Primary KPI Cards ── */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                {/* Total Inspected Qty */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <Package className="w-3.5 h-3.5 text-blue-500" />
                    Total Inspected Qty
                  </div>
                  <div className="text-2xl font-black font-mono text-slate-900" title={`${summaryAgg.totalInspectedQty.toLocaleString()} pcs`}>
                    {summaryAgg.totalInspectedQty.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center justify-between">
                    <span>Lot / presented</span>
                    <span className="font-semibold text-blue-600">{summaryAgg.fulfillmentRate}% fulfillment</span>
                  </div>
                </div>

                {/* Total Order Qty */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <ClipboardCheck className="w-3.5 h-3.5 text-indigo-500" />
                    Total Order Qty
                  </div>
                  <div className="text-2xl font-black font-mono text-slate-900" title={`${summaryAgg.totalOrderQty.toLocaleString()} pcs`}>
                    {summaryAgg.totalOrderQty.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center justify-between">
                    <span>Contracted PO</span>
                    <span className="font-mono text-slate-500">{summaryAgg.recordCount} audits</span>
                  </div>
                </div>

                {/* Excess */}
                <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    Total Excess Qty
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-700" title={`+${summaryAgg.totalExcessQty.toLocaleString()} pcs`}>
                    +{summaryAgg.totalExcessQty.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-emerald-600 flex items-center justify-between">
                    <span>Overproduction</span>
                    <span className="font-semibold">
                      {summaryAgg.totalOrderQty > 0 ? `+${((summaryAgg.totalExcessQty / summaryAgg.totalOrderQty) * 100).toFixed(1)}%` : '0%'}
                    </span>
                  </div>
                </div>

                {/* Short */}
                <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-rose-600 uppercase tracking-wider">
                    <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
                    Total Short Qty
                  </div>
                  <div className="text-2xl font-black font-mono text-rose-700" title={`-${summaryAgg.totalShortQty.toLocaleString()} pcs`}>
                    -{summaryAgg.totalShortQty.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-rose-600 flex items-center justify-between">
                    <span>Shortage pcs</span>
                    <span className="font-semibold">
                      {summaryAgg.totalOrderQty > 0 ? `-${((summaryAgg.totalShortQty / summaryAgg.totalOrderQty) * 100).toFixed(1)}%` : '0%'}
                    </span>
                  </div>
                </div>

                {/* Total Failed Qty (Dedicated Quarantine Hold Card) */}
                <div className="bg-rose-50/50 p-4 rounded-2xl border-2 border-rose-300 shadow-xs space-y-1 relative overflow-hidden">
                  <div className="absolute top-1.5 right-2">
                    {summaryAgg.totalFailedQty > 0 ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-rose-600 text-white animate-pulse">
                        HOLD
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-700">
                        CLEAR
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-rose-700 uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    Total Failed Qty
                  </div>
                  <div className="text-2xl font-black font-mono text-rose-700" title={`${summaryAgg.totalFailedQty.toLocaleString()} pcs rejected`}>
                    {summaryAgg.totalFailedQty.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-rose-600 flex items-center justify-between">
                    <span>{summaryAgg.failedLotsCount} lot{summaryAgg.failedLotsCount !== 1 ? 's' : ''} rejected</span>
                    <span className="font-bold text-rose-700 font-mono">{summaryAgg.failedQtyPct}% rate</span>
                  </div>
                </div>

                {/* Pass */}
                <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Passed
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-800">{summaryAgg.passCount}</div>
                  <div className="text-[10px] text-emerald-500">{summaryAgg.passRate}% rate</div>
                </div>

                {/* Fail / Recheck combined mini card */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                    Fail / Recheck
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-black font-mono text-rose-700">{summaryAgg.failCount}</span>
                    <span className="text-xs text-slate-400">/</span>
                    <span className="text-xl font-black font-mono text-amber-600">{summaryAgg.recheckCount}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{summaryAgg.failRate}% / {summaryAgg.recheckRate}%</div>
                </div>
              </div>

              {/* ── Inspection Failure Quarantine Alert Banner ── */}
              {summaryAgg.totalFailedQty > 0 && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-50 via-red-50 to-amber-50 border border-rose-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-rose-600/30">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-rose-950">
                          Mandatory QA Quarantine Hold: {summaryAgg.totalFailedQty.toLocaleString()} Pcs Failed Inspection
                        </h4>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white tracking-wide uppercase">
                          {summaryAgg.failedLotsCount} Rejected Lot{summaryAgg.failedLotsCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <p className="text-xs text-rose-800 mt-0.5 leading-relaxed">
                        These production lots failed AQL acceptance and are placed under factory quarantine hold. 100% screening or corrective re-audit required before gate pass.
                      </p>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {summaryAgg.failedRecordsList.map((f, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-white/95 text-rose-900 border border-rose-200 shadow-xs"
                          >
                            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>{f.po} ({f.buyer}):</span>
                            <span className="text-rose-700 underline font-black">{f.failedQty.toLocaleString()} pcs</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        setShowReconciliationTable(true);
                        setReconciliationFilter('FAILED');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs hover:shadow transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Review Failed Lots</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ── NEARBY DELIVERY ORDERS (SYNCED FROM BUYER ORDER MODULE) ── */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white shadow-sm shadow-indigo-500/20">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Nearby Delivery Orders (Synced from Buyer Order Module)
                        </h3>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Live Synced
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Shipment calendar sorted by delivery proximity. Cross-referenced with Pre-Shipment Final Inspection (FRI) readiness.
                      </p>
                    </div>
                  </div>

                  {/* Summary Metric Counters Strip */}
                  <div className="flex items-center flex-wrap gap-2 text-xs">
                    <div className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 font-medium">
                      Total: <span className="font-bold font-mono text-slate-900">{deliverySummaryCounts.total}</span>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                      Due ≤ 14d: <span className="font-bold font-mono text-rose-800">{deliverySummaryCounts.urgent}</span>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-medium">
                      Pending FRI: <span className="font-bold font-mono text-amber-800">{deliverySummaryCounts.pendingInsp}</span>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
                      FRI Passed: <span className="font-bold font-mono text-emerald-800">{deliverySummaryCounts.passed}</span>
                    </div>
                  </div>
                </div>

                {/* Filter and Search Bar for Delivery Orders */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'ALL' as const, label: `All Orders (${deliverySummaryCounts.total})` },
                      { id: 'URGENT' as const, label: `Due ≤ 14 Days (${deliverySummaryCounts.urgent})` },
                      { id: 'PENDING' as const, label: `Pending FRI (${deliverySummaryCounts.pendingInsp})` },
                      { id: 'PASSED' as const, label: `FRI Passed (${deliverySummaryCounts.passed})` },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setDeliveryFilter(btn.id)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          deliveryFilter === btn.id
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={deliverySearch}
                      onChange={(e) => setDeliverySearch(e.target.value)}
                      placeholder="Filter PO#, buyer, style..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                </div>

                {/* Delivery Orders Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-2.5 px-3">Order / PO & Style</th>
                        <th className="py-2.5 px-3">Buyer & Destination</th>
                        <th className="py-2.5 px-3">Delivery Date & Urgency</th>
                        <th className="py-2.5 px-3 text-right">Order Qty</th>
                        <th className="py-2.5 px-3 text-center">Production Stage</th>
                        <th className="py-2.5 px-3 text-center">Final Inspection (FRI)</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredDeliveryOrders.length > 0 ? (
                        filteredDeliveryOrders.map((item) => {
                          const ord = item.order;
                          const fi = item.finalInspection;
                          return (
                            <tr
                              key={ord.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              {/* PO & Style */}
                              <td className="py-2.5 px-3">
                                <div className="font-mono font-bold text-blue-700 text-xs">
                                  {ord.orderNumber}
                                </div>
                                <div className="font-mono font-semibold text-slate-900 text-[11px]">
                                  {ord.styleNumber}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate max-w-[180px]">
                                  {ord.styleDescription}
                                </div>
                                {ord.brand && (
                                  <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                    {ord.brand}
                                  </span>
                                )}
                              </td>

                              {/* Buyer & Destination */}
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-800 text-xs">
                                  {ord.buyerName}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {ord.logistics?.portOfDischarge ? (
                                    <span className="truncate max-w-[150px] inline-block">
                                      📍 {ord.logistics.portOfDischarge}
                                    </span>
                                  ) : (
                                    ord.season || 'Standard Export'
                                  )}
                                </div>
                                {ord.qualityStandard && (
                                  <div className="text-[10px] font-mono text-slate-500">
                                    Std: {ord.qualityStandard}
                                  </div>
                                )}
                              </td>

                              {/* Delivery Date & Urgency */}
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1.5 font-semibold text-slate-900 text-xs">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  <span>
                                    {item.deliveryDate
                                      ? item.deliveryDate.toLocaleDateString('en-US', {
                                          month: 'short',
                                          day: 'numeric',
                                          year: 'numeric',
                                        })
                                      : item.deliveryDateStr}
                                  </span>
                                </div>
                                <div className="mt-1">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${item.urgencyBadgeCls}`}
                                  >
                                    <Clock className="w-3 h-3" />
                                    {item.urgencyLabel}
                                  </span>
                                </div>
                              </td>

                              {/* Order Qty */}
                              <td className="py-2.5 px-3 text-right">
                                <div className="font-mono font-bold text-slate-900 text-xs">
                                  {ord.orderQuantity.toLocaleString()}
                                </div>
                                <div className="text-[10px] text-slate-400">pcs</div>
                              </td>

                              {/* Production Stage */}
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                    ord.status === 'READY_AUDIT'
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : ord.status === 'PACKING'
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : ord.status === 'SEWING'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : ord.status === 'SHIPPED'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {ord.status}
                                </span>
                                {ord.productionTracking?.overallProgressPercent !== undefined && (
                                  <div className="mt-1 flex items-center justify-center gap-1">
                                    <div className="w-12 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                      <div
                                        className="h-full bg-blue-600 rounded-full"
                                        style={{
                                          width: `${ord.productionTracking.overallProgressPercent}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="text-[9px] font-mono text-slate-400">
                                      {ord.productionTracking.overallProgressPercent}%
                                    </span>
                                  </div>
                                )}
                              </td>

                              {/* Final Inspection (FRI) Status */}
                              <td className="py-2.5 px-3 text-center">
                                {fi ? (
                                  <div className="space-y-0.5">
                                    <InspectionStatusChip status={fi.status} />
                                    <button
                                      type="button"
                                      onClick={() => setSubView({ type: 'details', record: fi })}
                                      className="block mx-auto text-[10px] font-mono font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                                      title="View audit dossier"
                                    >
                                      {fi.inspectionCode}
                                    </button>
                                  </div>
                                ) : item.inspectionStatus === 'REQUIRED' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                    <AlertCircle className="w-3 h-3 text-amber-600" />
                                    Final FRI Needed
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                    In Production
                                  </span>
                                )}
                              </td>

                              {/* Action */}
                              <td className="py-2.5 px-3 text-center">
                                {fi ? (
                                  <button
                                    type="button"
                                    onClick={() => setSubView({ type: 'details', record: fi })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] transition-colors cursor-pointer"
                                    title="View completed FRI audit dossier"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View Audit</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleStartInspectionForOrder(ord)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition-all shadow-xs cursor-pointer"
                                    title={`Initiate Pre-Shipment Final Inspection for ${ord.orderNumber}`}
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Log FRI</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                            No delivery orders found matching filter criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── Chart Row 1: Quantity Reconciliation + Verdict Donut ── */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Chart 1: Order vs Inspected Quantity Bar Chart & Live Reconciliation Hub */}
                <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-blue-600" />
                        Order vs Inspected Quantity Reconciliation
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Live comparison of contracted buyer PO quantities against presented lot sizes across audits
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full font-bold">
                        {summaryAgg.barChartData.length} audits
                      </span>
                      <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                        {summaryAgg.balancedCount} balanced
                      </span>
                      {summaryAgg.excessCount > 0 && (
                        <span className="text-[10px] font-mono bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full font-semibold">
                          +{summaryAgg.excessCount} excess
                        </span>
                      )}
                      {summaryAgg.shortCount > 0 && (
                        <span className="text-[10px] font-mono bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full font-semibold">
                          -{summaryAgg.shortCount} short
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Reconciliation Summary Metrics Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="space-y-0.5">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Total Contracted PO</div>
                      <div className="text-base font-black font-mono text-indigo-900">
                        {summaryAgg.totalOrderQty.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">pcs</span>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Total Presented Lot</div>
                      <div className="text-base font-black font-mono text-blue-900">
                        {summaryAgg.totalInspectedQty.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">pcs</span>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Net Variance</div>
                      <div className={`text-base font-black font-mono ${summaryAgg.netVariance >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {summaryAgg.netVariance >= 0 ? '+' : ''}{summaryAgg.netVariance.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">pcs</span>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Fulfillment Rate</div>
                      <div className="text-base font-black font-mono text-slate-900">
                        {summaryAgg.fulfillmentRate}%
                      </div>
                    </div>
                  </div>

                  {summaryAgg.barChartData.length > 0 ? (
                    <div className="space-y-4">
                      {/* Responsive Scrollable Dual Bar Chart */}
                      <div className="overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-300">
                        {(() => {
                          const barWidth = 24;
                          const groupWidth = 82;
                          const startX = 64;
                          const totalWidth = Math.max(720, startX + summaryAgg.barChartData.length * groupWidth + 30);
                          const chartHeight = 220;
                          const baselineY = 175;
                          const maxBarHeight = 135;
                          const maxVal = Math.max(...summaryAgg.barChartData.flatMap((d) => [d.orderQty, d.inspectedQty]), 1);
                          const steps = [0, 0.25, 0.5, 0.75, 1];

                          return (
                            <svg
                              viewBox={`0 0 ${totalWidth} ${chartHeight}`}
                              style={{ width: totalWidth, minWidth: '100%', height: chartHeight }}
                              className="overflow-visible"
                            >
                              {/* Grid Lines & Y-axis labels */}
                              {steps.map((s, i) => {
                                const val = Math.round(maxVal * s);
                                const y = baselineY - (s * maxBarHeight);
                                return (
                                  <g key={i}>
                                    <text
                                      x="52"
                                      y={y + 3}
                                      textAnchor="end"
                                      className="text-[9px] fill-slate-400 font-mono"
                                      style={{ fontSize: '9px' }}
                                    >
                                      {val > 999 ? `${(val / 1000).toFixed(0)}k` : val}
                                    </text>
                                    <line
                                      x1="58"
                                      y1={y}
                                      x2={totalWidth - 10}
                                      y2={y}
                                      stroke="#e2e8f0"
                                      strokeWidth="0.75"
                                      strokeDasharray={i === 0 ? undefined : '3,3'}
                                    />
                                  </g>
                                );
                              })}

                              {/* Bars per inspection */}
                              {summaryAgg.barChartData.map((d, i) => {
                                const x = startX + i * groupWidth;
                                const orderH = Math.max(3, (d.orderQty / maxVal) * maxBarHeight);
                                const inspH = Math.max(3, (d.inspectedQty / maxVal) * maxBarHeight);
                                const orderY = baselineY - orderH;
                                const inspY = baselineY - inspH;

                                const inspColor = d.isShort
                                  ? '#f43f5e'
                                  : d.isExcess
                                  ? '#10b981'
                                  : '#3b82f6';

                                const diffLabel = d.diff > 0
                                  ? `+${d.diff > 999 ? (d.diff / 1000).toFixed(1) + 'k' : d.diff}`
                                  : d.diff < 0
                                  ? `-${Math.abs(d.diff) > 999 ? (Math.abs(d.diff) / 1000).toFixed(1) + 'k' : Math.abs(d.diff)}`
                                  : '✓ 0';

                                const diffColor = d.diff > 0
                                  ? '#059669'
                                  : d.diff < 0
                                  ? '#e11d48'
                                  : '#64748b';

                                const tooltip = `Audit: ${d.inspectionCode} (${d.stage})\nBuyer: ${d.buyer}\nOrder: ${d.poNumber}\nStyle: ${d.style}\nPO Order Qty: ${d.orderQty.toLocaleString()} pcs\nInspected Lot: ${d.inspectedQty.toLocaleString()} pcs\nVariance: ${d.diff >= 0 ? '+' : ''}${d.diff.toLocaleString()} pcs (${d.variancePct}%)\nVerdict: ${d.status}`;

                                return (
                                  <g key={d.id} className="cursor-pointer group">
                                    <title>{tooltip}</title>

                                    {/* Hover background highlight */}
                                    <rect
                                      x={x - 4}
                                      y="15"
                                      width={groupWidth - 6}
                                      height={chartHeight - 20}
                                      rx="6"
                                      fill="#f8fafc"
                                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                                    />

                                    {/* Order Bar (Indigo) */}
                                    <rect
                                      x={x}
                                      y={orderY}
                                      width={barWidth}
                                      height={orderH}
                                      rx="4"
                                      fill="#a5b4fc"
                                      stroke="#818cf8"
                                      strokeWidth="0.5"
                                    />

                                    {/* Inspected Lot Bar */}
                                    <rect
                                      x={x + barWidth + 3}
                                      y={inspY}
                                      width={barWidth}
                                      height={inspH}
                                      rx="4"
                                      fill={inspColor}
                                    />

                                    {/* Variance indicator chip above bars */}
                                    <text
                                      x={x + barWidth + 1}
                                      y={Math.min(orderY, inspY) - 5}
                                      textAnchor="middle"
                                      className="font-mono font-bold"
                                      style={{ fontSize: '8.5px', fill: diffColor }}
                                    >
                                      {diffLabel}
                                    </text>

                                    {/* Inspection Stage Tag */}
                                    <text
                                      x={x + barWidth + 1}
                                      y={baselineY + 14}
                                      textAnchor="middle"
                                      className="font-mono font-bold"
                                      style={{
                                        fontSize: '8px',
                                        fill: d.stage === 'FINAL' ? '#059669' : d.stage === 'PRE_FINAL' ? '#d97706' : '#2563eb'
                                      }}
                                    >
                                      {d.stage === 'PRE_FINAL' ? 'PRE' : d.stage}
                                    </text>

                                    {/* Buyer & PO Label */}
                                    <text
                                      x={x + barWidth + 1}
                                      y={baselineY + 28}
                                      textAnchor="middle"
                                      className="fill-slate-600 font-medium"
                                      style={{ fontSize: '8.5px' }}
                                    >
                                      {d.label}
                                    </text>
                                  </g>
                                );
                              })}
                            </svg>
                          );
                        })()}
                      </div>

                      {/* Chart Legend */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                        <div className="flex items-center gap-4 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded bg-indigo-300 border border-indigo-400" />
                            <span>Contracted PO Qty</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded bg-blue-500" />
                            <span>Inspected Lot (Balanced)</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded bg-emerald-500" />
                            <span>Inspected Lot (Overproduction)</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded bg-rose-500" />
                            <span>Inspected Lot (Shortage)</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowReconciliationTable(!showReconciliationTable)}
                          className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>{showReconciliationTable ? 'Hide Table' : 'Show Live Audit Breakdown'}</span>
                        </button>
                      </div>

                      {/* Live Per-Inspection Reconciliation Breakdown Table */}
                      {showReconciliationTable && (
                        <div className="mt-3 space-y-3 pt-3 border-t border-slate-100">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Filter:</span>
                              {(['ALL', 'BALANCED', 'EXCESS', 'SHORT', 'FAILED'] as const).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => setReconciliationFilter(mode)}
                                  className={`px-2 py-0.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                                    reconciliationFilter === mode
                                      ? 'bg-slate-900 text-white shadow-xs'
                                      : mode === 'FAILED' && summaryAgg.failedLotsCount > 0
                                      ? 'bg-rose-100 text-rose-800 hover:bg-rose-200 border border-rose-300 font-bold'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {mode === 'ALL'
                                    ? `All (${summaryAgg.barChartData.length})`
                                    : mode === 'BALANCED'
                                    ? `Balanced (${summaryAgg.balancedCount})`
                                    : mode === 'EXCESS'
                                    ? `Excess (${summaryAgg.excessCount})`
                                    : mode === 'SHORT'
                                    ? `Short (${summaryAgg.shortCount})`
                                    : `Failed / Hold (${summaryAgg.failedLotsCount})`}
                                </button>
                              ))}
                            </div>

                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                placeholder="Search PO, Buyer, Style..."
                                value={reconciliationSearch}
                                onChange={(e) => setReconciliationSearch(e.target.value)}
                                className="pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-blue-500 w-48"
                              />
                            </div>
                          </div>

                          <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 sticky top-0 z-10 border-b border-slate-200">
                                <tr>
                                  <th className="py-2.5 px-3">Audit & Stage</th>
                                  <th className="py-2.5 px-3">Buyer & PO</th>
                                  <th className="py-2.5 px-3">Style / Item</th>
                                  <th className="py-2.5 px-3 text-right">Order Qty</th>
                                  <th className="py-2.5 px-3 text-right">Lot Qty</th>
                                  <th className="py-2.5 px-3 text-right">Variance</th>
                                  <th className="py-2.5 px-3 text-center">Verdict</th>
                                  <th className="py-2.5 px-3 text-center">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {summaryAgg.barChartData
                                  .filter((d) => {
                                    if (reconciliationFilter === 'BALANCED' && !d.isBalanced) return false;
                                    if (reconciliationFilter === 'EXCESS' && !d.isExcess) return false;
                                    if (reconciliationFilter === 'SHORT' && !d.isShort) return false;
                                    if (reconciliationFilter === 'FAILED' && !d.isFailed) return false;
                                    if (reconciliationSearch) {
                                      const q = reconciliationSearch.toLowerCase();
                                      const match =
                                        d.inspectionCode.toLowerCase().includes(q) ||
                                        d.buyer.toLowerCase().includes(q) ||
                                        d.poNumber.toLowerCase().includes(q) ||
                                        d.style.toLowerCase().includes(q) ||
                                        d.styleDescription.toLowerCase().includes(q);
                                      if (!match) return false;
                                    }
                                    return true;
                                  })
                                  .map((d) => {
                                    return (
                                      <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="py-2 px-3">
                                          <div className="font-mono font-bold text-slate-900">{d.inspectionCode}</div>
                                          <span
                                            className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded font-mono ${
                                              d.stage === 'FINAL'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : d.stage === 'PRE_FINAL'
                                                ? 'bg-amber-100 text-amber-800'
                                                : 'bg-blue-100 text-blue-800'
                                            }`}
                                          >
                                            {d.stage}
                                          </span>
                                        </td>
                                        <td className="py-2 px-3">
                                          <div className="font-medium text-slate-900">{d.buyer}</div>
                                          <div className="text-[11px] font-mono text-slate-500">{d.poNumber}</div>
                                        </td>
                                        <td className="py-2 px-3">
                                          <div className="font-medium text-slate-900">{d.style}</div>
                                          <div className="text-[10px] text-slate-400 truncate max-w-[140px]" title={d.styleDescription}>
                                            {d.styleDescription || '—'}
                                          </div>
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono text-slate-600">
                                          {d.orderQty.toLocaleString()}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                                          {d.inspectedQty.toLocaleString()}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono">
                                          {d.isBalanced ? (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                                              <Check className="w-3 h-3 text-emerald-600" />
                                              Balanced
                                            </span>
                                          ) : d.isExcess ? (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                              <TrendingUp className="w-3 h-3 text-emerald-600" />
                                              +{d.diff.toLocaleString()} (+{d.variancePct}%)
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                                              <TrendingDown className="w-3 h-3 text-rose-600" />
                                              -{Math.abs(d.diff).toLocaleString()} ({d.variancePct}%)
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                          {d.isFailed ? (
                                            <div className="flex flex-col items-center gap-0.5">
                                              <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                                                ❌ REJECTED
                                              </span>
                                              <span className="text-[9px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200 whitespace-nowrap">
                                                Hold: {d.inspectedQty.toLocaleString()} pcs
                                              </span>
                                            </div>
                                          ) : (
                                            <span
                                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                d.status === 'PASSED'
                                                  ? 'bg-emerald-100 text-emerald-800'
                                                  : 'bg-amber-100 text-amber-800'
                                              }`}
                                            >
                                              {d.status === 'CONDITIONAL_PASS' ? 'CONDITIONAL' : d.status}
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                          <button
                                            type="button"
                                            onClick={() => setSubView({ type: 'details', record: d.record })}
                                            className="px-2 py-1 text-[10px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-md transition-all cursor-pointer inline-flex items-center gap-1"
                                          >
                                            <Eye className="w-3 h-3" />
                                            <span>View</span>
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-10 text-xs text-slate-400">
                      No inspection records match the selected date or stage filter.
                    </div>
                  )}
                </div>

                {/* Chart 2: Quality Verdict Donut Ring */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <PieChart className="w-4 h-4 text-emerald-500" />
                      Verdict Distribution
                    </h3>
                    <span className="text-[10px] font-mono text-slate-400">ISO 2859-1</span>
                  </div>
                  {/* SVG Donut */}
                  <div className="flex flex-col items-center">
                    <svg viewBox="0 0 160 160" className="w-36 h-36">
                      {(() => {
                        const total = summaryAgg.passCount + summaryAgg.failCount + summaryAgg.recheckCount || 1;
                        const passAngle = (summaryAgg.passCount / total) * 360;
                        const failAngle = (summaryAgg.failCount / total) * 360;
                        const recheckAngle = (summaryAgg.recheckCount / total) * 360;
                        const r = 60;
                        const cx = 80, cy = 80;
                        const toRad = (deg: number) => (deg - 90) * (Math.PI / 180);
                        const arcPath = (startDeg: number, endDeg: number) => {
                          if (endDeg - startDeg >= 359.99) {
                            // Full circle
                            return `M ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy}`;
                          }
                          const start = toRad(startDeg);
                          const end = toRad(endDeg);
                          const large = endDeg - startDeg > 180 ? 1 : 0;
                          return `M ${cx + r * Math.cos(start)} ${cy + r * Math.sin(start)} A ${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(end)} ${cy + r * Math.sin(end)}`;
                        };
                        let offset = 0;
                        const segments = [
                          { angle: passAngle, color: '#10b981', label: 'Pass' },
                          { angle: failAngle, color: '#f43f5e', label: 'Fail' },
                          { angle: recheckAngle, color: '#f59e0b', label: 'Recheck' },
                        ].filter(s => s.angle > 0);
                        return (
                          <>
                            {segments.map((seg, i) => {
                              const start = offset;
                              const end = offset + seg.angle;
                              offset = end;
                              return (
                                <path
                                  key={i}
                                  d={arcPath(start, end)}
                                  fill="none"
                                  stroke={seg.color}
                                  strokeWidth="18"
                                  strokeLinecap="round"
                                />
                              );
                            })}
                            <text x={cx} y={cy - 6} textAnchor="middle" className="text-[22px] font-black fill-slate-900" style={{fontSize: '22px', fontWeight: 900}}>
                              {summaryAgg.recordCount}
                            </text>
                            <text x={cx} y={cy + 10} textAnchor="middle" className="text-[9px] fill-slate-400" style={{fontSize: '9px'}}>Total Audits</text>
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                  {/* Legend */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                      <div className="text-[10px] text-emerald-700 font-bold">Passed</div>
                      <div className="text-xl font-black font-mono text-emerald-900">{summaryAgg.passCount}</div>
                      <div className="text-[10px] text-emerald-500">{summaryAgg.passRate}%</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200">
                      <div className="text-[10px] text-amber-700 font-bold">Recheck</div>
                      <div className="text-xl font-black font-mono text-amber-900">{summaryAgg.recheckCount}</div>
                      <div className="text-[10px] text-amber-500">{summaryAgg.recheckRate}%</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50/80 border border-rose-200">
                      <div className="text-[10px] text-rose-700 font-bold">Rejected</div>
                      <div className="text-xl font-black font-mono text-rose-900">{summaryAgg.failCount}</div>
                      <div className="text-[10px] text-rose-500">{summaryAgg.failRate}%</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Chart Row 2: Defect Severity + 3-Stage Pipeline ── */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Chart 3: AQL Defect Severity Distribution */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      AQL Defect Severity Breakdown
                    </h3>
                    <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500">{summaryAgg.totalDefects} total</span>
                  </div>
                  <div className="space-y-3">
                    {[
                      { label: 'Critical', count: summaryAgg.criticalDefects, color: 'bg-rose-500', trackColor: 'bg-rose-100', textColor: 'text-rose-700' },
                      { label: 'Major', count: summaryAgg.majorDefects, color: 'bg-amber-500', trackColor: 'bg-amber-100', textColor: 'text-amber-700' },
                      { label: 'Minor', count: summaryAgg.minorDefects, color: 'bg-blue-400', trackColor: 'bg-blue-100', textColor: 'text-blue-700' },
                    ].map((s) => {
                      const pct = summaryAgg.totalDefects > 0 ? (s.count / summaryAgg.totalDefects) * 100 : 0;
                      return (
                        <div key={s.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className={`font-bold ${s.textColor}`}>{s.label}</span>
                            <span className="font-mono font-bold text-slate-700">{s.count} <span className="text-slate-400 font-normal">({pct.toFixed(1)}%)</span></span>
                          </div>
                          <div className={`h-3 rounded-full ${s.trackColor} overflow-hidden`}>
                            <div
                              className={`h-full rounded-full ${s.color} transition-all duration-500`}
                              style={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* Sampled count */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Total Sampled: <b className="text-slate-600 font-mono">{summaryAgg.totalSampled.toLocaleString()} pcs</b></span>
                    <span>DPU: <b className="text-slate-600 font-mono">{summaryAgg.totalSampled > 0 ? ((summaryAgg.totalDefects / summaryAgg.totalSampled) * 100).toFixed(2) : '0.00'}%</b></span>
                  </div>
                </div>

                {/* Chart 4: 3-Stage Inspection Pipeline */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-500" />
                        3-Stage Inspection Pipeline
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">Click any stage to filter summary metrics</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewMode('stages')}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Pipeline View →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {[
                      {
                        type: 'INLINE' as SummaryTypeFilter,
                        label: 'Inline Inspection',
                        icon: '🧵',
                        count: stageCounts.INLINE,
                        color: 'bg-blue-500',
                        trackColor: 'bg-blue-100',
                        badgeColor: 'text-blue-700 bg-blue-50 border-blue-200',
                      },
                      {
                        type: 'PRE_FINAL' as SummaryTypeFilter,
                        label: 'Pre-Final Inspection',
                        icon: '📦',
                        count: stageCounts.PRE_FINAL,
                        color: 'bg-amber-500',
                        trackColor: 'bg-amber-100',
                        badgeColor: 'text-amber-700 bg-amber-50 border-amber-200',
                      },
                      {
                        type: 'FINAL' as SummaryTypeFilter,
                        label: 'Final Inspection (FRI)',
                        icon: '🏆',
                        count: stageCounts.FINAL,
                        color: 'bg-emerald-500',
                        trackColor: 'bg-emerald-100',
                        badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                      },
                    ].map((stage) => {
                      const isSelected = summaryTypeFilter === stage.type;
                      const pct = stageCounts.ALL > 0 ? (stage.count / stageCounts.ALL) * 100 : 0;
                      return (
                        <div
                          key={stage.label}
                          onClick={() => setSummaryTypeFilter(stage.type)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-500/20 shadow-xs'
                              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          } space-y-2`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-base">{stage.icon}</span>
                              <span className="text-xs font-bold text-slate-800">{stage.label}</span>
                              {isSelected && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white">
                                  Active Filter
                                </span>
                              )}
                            </div>
                            <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${stage.badgeColor}`}>
                              {stage.count} Audits
                            </span>
                          </div>
                          <div className={`h-2.5 rounded-full ${stage.trackColor} overflow-hidden`}>
                            <div
                              className={`h-full rounded-full ${stage.color} transition-all duration-500`}
                              style={{ width: `${Math.max(pct, pct > 0 ? 5 : 0)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>{isSelected ? 'Currently focused stage' : 'Click to focus summary'}</span>
                            <span>{pct.toFixed(1)}% of total</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ── Chart Row 3: Top Defects Pareto + Buyer Performance ── */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Chart 5: Top Garment Defects Ranking (Pareto) */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-rose-500" />
                      Top Garment Defects (Pareto)
                    </h3>
                    <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500">Top {summaryAgg.topDefects.length}</span>
                  </div>
                  {summaryAgg.topDefects.length > 0 ? (
                    <div className="space-y-2.5">
                      {summaryAgg.topDefects.map((d, i) => {
                        const pct = (d.total / summaryAgg.maxDefectCount) * 100;
                        const severityColors: Record<string, string> = {
                          CRITICAL: 'bg-rose-500',
                          MAJOR: 'bg-amber-500',
                          MINOR: 'bg-blue-400',
                        };
                        const severityBadge: Record<string, string> = {
                          CRITICAL: 'bg-rose-100 text-rose-700 border-rose-200',
                          MAJOR: 'bg-amber-100 text-amber-700 border-amber-200',
                          MINOR: 'bg-blue-100 text-blue-700 border-blue-200',
                        };
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-slate-500 font-mono text-[10px] w-4">#{i + 1}</span>
                                <span className="font-semibold text-slate-800 truncate">{d.type}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${severityBadge[d.severity] || severityBadge.MINOR}`}>
                                  {d.severity}
                                </span>
                                <span className="font-mono font-bold text-slate-700">{d.total}</span>
                              </div>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${severityColors[d.severity] || 'bg-slate-400'} transition-all duration-500`}
                                style={{ width: `${Math.max(pct, 5)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-xs text-slate-400">No defects recorded in selected range</div>
                  )}
                </div>

                {/* Chart 6: Buyer Quality & Volume Performance */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-indigo-500" />
                      Buyer Quality Performance
                    </h3>
                    <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500">{summaryAgg.buyerPerformance.length} buyers</span>
                  </div>
                  {summaryAgg.buyerPerformance.length > 0 ? (
                    <div className="space-y-2">
                      {summaryAgg.buyerPerformance.map((bp, i) => {
                        const bpTotal = bp.pass + bp.fail + bp.recheck || 1;
                        const bpPassRate = ((bp.pass / bpTotal) * 100).toFixed(0);
                        return (
                          <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-300 transition-all">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-bold text-slate-800 truncate">{bp.buyer}</span>
                              <span className="text-[10px] font-mono text-slate-500">{bp.totalQty > 999 ? `${(bp.totalQty/1000).toFixed(1)}k` : bp.totalQty} pcs</span>
                            </div>
                            <div className="flex items-center gap-3">
                              {/* Stacked mini bar */}
                              <div className="flex-1 h-3 rounded-full bg-slate-200 overflow-hidden flex">
                                {bp.pass > 0 && <div className="h-full bg-emerald-500" style={{ width: `${(bp.pass / bpTotal) * 100}%` }} />}
                                {bp.recheck > 0 && <div className="h-full bg-amber-400" style={{ width: `${(bp.recheck / bpTotal) * 100}%` }} />}
                                {bp.fail > 0 && <div className="h-full bg-rose-500" style={{ width: `${(bp.fail / bpTotal) * 100}%` }} />}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] shrink-0">
                                <span className="font-bold text-emerald-700">{bp.pass}P</span>
                                <span className="text-slate-300">|</span>
                                <span className="font-bold text-amber-600">{bp.recheck}R</span>
                                <span className="text-slate-300">|</span>
                                <span className="font-bold text-rose-600">{bp.fail}F</span>
                              </div>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${
                                Number(bpPassRate) >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                Number(bpPassRate) >= 50 ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                'bg-rose-50 text-rose-700 border-rose-200'
                              }`}>{bpPassRate}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-xs text-slate-400">No buyer data in selected range</div>
                  )}
                </div>
              </div>

              {/* Bottom Action */}
              {canCreate && (
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setSubView({ type: 'mobile' })}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-all shadow-2xs active:scale-95 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 text-emerald-600" />
                    <span>Mobile Inspection Entry</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubView({ type: 'add' })}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Log New Quality Inspection</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: INSPECTION LIST (MATCHING BUYER & ORDER TABLE AND BUTTON DESIGNS) */}
          {viewMode === 'list' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* COMPREHENSIVE FILTER TOOLBAR (DATE RANGE + PRESETS + TYPE + STATUS + BUYER) */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                {/* Row 1: Date Range Filter Bar with Quick Presets */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 uppercase tracking-wider">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span>Inspection Date Range:</span>
                    </span>

                    {/* Date Presets */}
                    <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                      {[
                        { key: 'ALL' as DateRangePreset, label: 'All Dates' },
                        { key: 'TODAY' as DateRangePreset, label: 'Today' },
                        { key: 'YESTERDAY' as DateRangePreset, label: 'Yesterday' },
                        { key: 'LAST_7_DAYS' as DateRangePreset, label: 'Last 7 Days' },
                        { key: 'THIS_MONTH' as DateRangePreset, label: 'This Month' },
                      ].map((preset) => {
                        const isSelected = dateRangePreset === preset.key;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => handleSelectDatePreset(preset.key)}
                            className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Date Pickers */}
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                      <span className="text-slate-400 font-semibold text-[11px]">From:</span>
                      <input
                        type="date"
                        value={startDateFilter}
                        onChange={(e) => {
                          setStartDateFilter(e.target.value);
                          setDateRangePreset('CUSTOM');
                        }}
                        className="bg-transparent border-0 text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                      <span className="text-slate-400 font-semibold text-[11px]">To:</span>
                      <input
                        type="date"
                        value={endDateFilter}
                        onChange={(e) => {
                          setEndDateFilter(e.target.value);
                          setDateRangePreset('CUSTOM');
                        }}
                        className="bg-transparent border-0 text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                      />
                    </div>

                    {(startDateFilter || endDateFilter || dateRangePreset !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => handleSelectDatePreset('ALL')}
                        className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Clear Date Filter"
                      >
                        Reset Date
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 2: Type, Status, Buyer and Record Count */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      <Filter className="w-3.5 h-3.5 text-slate-400" />
                      <span>Filters:</span>
                    </span>

                    {/* Inspection Type Filter */}
                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors"
                    >
                      <option value="ALL">All Inspection Types</option>
                      <option value="INLINE">🧵 Inline Inspection</option>
                      <option value="PRE_FINAL">📦 Pre-Final Inspection</option>
                      <option value="FINAL">🏆 Final Inspection (FRI)</option>
                    </select>

                    {/* Verdict Status Filter */}
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors"
                    >
                      <option value="ALL">All Verdicts</option>
                      <option value="PASSED">✓ Passed</option>
                      <option value="CONDITIONAL_PASS">~ Conditional Pass</option>
                      <option value="REJECTED">✗ Rejected</option>
                    </select>

                    {/* Buyer Filter */}
                    <select
                      value={buyerFilter}
                      onChange={(e) => setBuyerFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors max-w-[160px]"
                    >
                      <option value="ALL">All Buyers</option>
                      {uniqueBuyers.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>

                    {(typeFilter !== 'ALL' || statusFilter !== 'ALL' || buyerFilter !== 'ALL' || startDateFilter || endDateFilter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setTypeFilter('ALL');
                          setStatusFilter('ALL');
                          setBuyerFilter('ALL');
                          handleSelectDatePreset('ALL');
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                      Showing <strong>{filteredRecords.length}</strong> of {records.length} Audits
                    </span>
                  </div>
                </div>
              </div>

              <DataTable
                hideExport
                id="qms-inspections-table"
            emptyTitle="No QC inspections recorded yet"
            emptyMessage="Launch an inline sewing check, 4-point fabric roll audit, or final AQL 2.5 inspection to begin live DHU monitoring."
            emptyActionLabel={canCreate ? 'Create First Inspection' : undefined}
            onEmptyAction={canCreate ? () => setSubView({ type: 'add' }) : undefined}
                data={filteredRecords}
                columns={columns}
                searchPlaceholder="Search audit code, style#, PO#, buyer, or inspector..."
                searchableKeys={[
                  'inspectionCode',
                  'styleNumber',
                  'orderNumber',
                  'buyer',
                  'inspectionBy',
                  'inspectorName',
                  'inspectionDate',
                  'stage',
                ]}
                primaryAction={undefined}
                moduleKey="inspections"
                onExport={(exportRecords) => {
                  setSelectedRecordsForExport(exportRecords.length < records.length ? exportRecords : []);
                  setIsGlobalExportModalOpen(true);
                }}
                batchActions={batchActions}
              />
            </div>
          )}

          {/* TAB 3: STAGES BREAKDOWN & PIPELINE */}
          {viewMode === 'stages' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      End-to-End Inspection Pipeline (Inline ➔ Pre-Final ➔ Final)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tracking garment quality audits across all production checkpoints
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubView({ type: 'add' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Inspection</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Inline Stage Column */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🧵</span>
                        <span className="font-bold text-xs text-slate-900">Inline Inspection</span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        {inlineCount} Records
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Checks during cutting lay and active sewing lines. Monitored for stitches per inch (SPI), seam strength, machine tension, and needle control.
                    </p>
                    <div className="space-y-2 pt-2">
                      {records
                        .filter((r) => (r.inspectionType || 'INLINE') === 'INLINE')
                        .slice(0, 4)
                        .map((r) => (
                          <div
                            key={r.id}
                            onClick={() => setSubView({ type: 'details', record: r })}
                            className="p-2.5 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:shadow-2xs transition-all cursor-pointer text-xs"
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-mono font-bold text-blue-700">{r.inspectionCode}</span>
                              <InspectionStatusChip status={r.status} />
                            </div>
                            <div className="font-semibold text-slate-800 truncate">{r.styleNumber}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{r.buyer} • {r.passCount}/{r.sampleSize} pass</div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Pre-Final Stage Column */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="text-base">📦</span>
                        <span className="font-bold text-xs text-slate-900">Pre-Final Inspection</span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        {preFinalCount} Records
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Conducted when order is 50%–80% packed. Verifies polybags, size & color assortment, folding specs, carton packing, and workmanship prior to final buyer audit.
                    </p>
                    <div className="space-y-2 pt-2">
                      {records
                        .filter((r) => r.inspectionType === 'PRE_FINAL')
                        .slice(0, 4)
                        .map((r) => (
                          <div
                            key={r.id}
                            onClick={() => setSubView({ type: 'details', record: r })}
                            className="p-2.5 rounded-lg bg-white border border-slate-200 hover:border-amber-400 hover:shadow-2xs transition-all cursor-pointer text-xs"
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-mono font-bold text-amber-700">{r.inspectionCode}</span>
                              <InspectionStatusChip status={r.status} />
                            </div>
                            <div className="font-semibold text-slate-800 truncate">{r.styleNumber}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{r.buyer} • {r.packedPercent || 70}% packed</div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Final Stage Column */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🏆</span>
                        <span className="font-bold text-xs text-slate-900">Final Random Inspection (FRI)</span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        {finalCount} Records
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Conducted at 100% finished & ≥80% packed. Official buyer acceptance audit with AQL 2.5 Level II sampling, 10-side carton drop test, 100% metal detection, and shipping marks check.
                    </p>
                    <div className="space-y-2 pt-2">
                      {records
                        .filter((r) => r.inspectionType === 'FINAL')
                        .slice(0, 4)
                        .map((r) => (
                          <div
                            key={r.id}
                            onClick={() => setSubView({ type: 'details', record: r })}
                            className="p-2.5 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-2xs transition-all cursor-pointer text-xs"
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-mono font-bold text-emerald-700">{r.inspectionCode}</span>
                              <InspectionStatusChip status={r.status} />
                            </div>
                            <div className="font-semibold text-slate-800 truncate">{r.styleNumber}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{r.buyer} • 100% packed • {r.passCount}/{r.sampleSize} pass</div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Global Export Modal: PDF or Excel */}
      <InspectionExportModal
        isOpen={isGlobalExportModalOpen}
        onClose={() => {
          setIsGlobalExportModalOpen(false);
          setSelectedRecordsForExport([]);
        }}
        allRecords={records}
        selectedRecords={selectedRecordsForExport}
      />

      {/* Individual Record Export Modal: PDF or Excel */}
      <InspectionSingleExportModal
        isOpen={isSingleExportModalOpen}
        onClose={() => {
          setIsSingleExportModalOpen(false);
          setRecordForSingleExport(null);
        }}
        record={recordForSingleExport}
      />
    </div>
  );
}
