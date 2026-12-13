'use client';

import React, { useState, useMemo } from 'react';
import {
  Factory,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  Clock,
  BarChart3,
  Gauge,
  Plus,
  Eye,
  Edit,
  Trash2,
  Calendar,
  Users,
  Target,
  AlertTriangle,
  Package,
  Activity,
  Layers,
  Building2,
  ShieldCheck,
  Search,
  Filter,
  ArrowRight,
  Sparkles,
  Award,
  FileDown,
  Smartphone,
  Scissors,
  Shirt,
  PackageCheck,
  Droplets,
  ClipboardCheck,
  RotateCcw,
  ChevronDown,
  Tv,
} from 'lucide-react';
import { DataTable, ColumnDef, BatchAction } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { ModuleHeader, ModuleViewMode } from '@/components/ui/ModuleHeader';
import { ProductionOrder, LineStatus } from '@/lib/types/erp';
import { INITIAL_PRODUCTION_ORDERS } from '@/lib/db/mock-data';
import { AddProductionOrderModal, NewProductionOrderData } from '@/components/modules/production/AddProductionOrderModal';
import { AddProductionRecordPage } from '@/components/modules/production/AddProductionRecordPage';
import { MobileProductionEntryPage } from '@/components/modules/production/MobileProductionEntryPage';
import { LogOutputModal, OutputLogEntry } from '@/components/modules/production/LogOutputModal';
import { ProductionRecordDetailsPage } from '@/components/modules/production/ProductionRecordDetailsPage';
import { DeleteConfirmationModal } from '@/components/modules/buyer-order/DeleteConfirmationModal';
import { ProductionManagementView } from '@/components/modules/production/ProductionManagementView';
import { ProductionExportModal } from '@/components/modules/production/ProductionExportModal';
import { ProductionSingleExportModal } from '@/components/modules/production/ProductionSingleExportModal';
import { ProductionReviewModal } from '@/components/modules/production/ProductionReviewModal';
import { ProductionQualityCharts } from '@/components/modules/production/ProductionQualityCharts';
import { FloorTvAndonMode } from '@/components/modules/production/FloorTvAndonMode';
import { useModulePermission } from '@/hooks/use-module-permission';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';
import {
  getProductionLines,
  getProductionUnits,
  getProductionSections,
  getProductionFloors,
  syncProductionManagementFromServer,
  INITIAL_PRODUCTION_UNITS,
  INITIAL_PRODUCTION_SECTIONS,
  INITIAL_PRODUCTION_LINES,
} from '@/lib/db/production-management-store';
import { ProductionUnit, ProductionSection, ProductionLine, ProductionFloor } from '@/lib/types/production-management';
import {
  getProductionRecords,
  saveProductionRecords,
  deleteProductionRecordFromBackend,
  syncProductionRecordToBuyerOrders,
  syncSewingRecordToBuyerOrders,
  isSewingSectionRecord,
  isCuttingSectionRecord,
  isFinishingSectionRecord,
  isPackingSectionRecord,
  isWashingSectionRecord,
  isQualitySectionRecord,
  calculateRecordCheckedQty,
  calculateRecordTargetQty,
} from '@/lib/db/production-records-store';

interface ProductionViewProps {
  orders?: ProductionOrder[];
  onUpdateOrders?: (orders: ProductionOrder[]) => void;
  onSaveRecord?: (record: ProductionOrder, isEdit?: boolean) => Promise<void> | void;
  onDeleteRecords?: (ids: string[]) => Promise<void> | void;
}

type ProductionSubView =
  | { type: 'none' }
  | { type: 'details'; order: ProductionOrder }
  | { type: 'add_record' }
  | { type: 'edit_record'; order: ProductionOrder }
  | { type: 'mobile_entry'; order?: ProductionOrder };

export function StatusChip({ status }: { status: LineStatus }) {
  const map: Record<LineStatus, { label: string; cls: string }> = {
    RUNNING: { label: 'Running', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    COMPLETED: { label: 'Completed', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    PAUSED: { label: 'Paused', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  };
  const { label, cls } = map[status] || map.RUNNING;
  return (
    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {label}
    </span>
  );
}

export function EfficiencyBar({ value }: { value: number }) {
  const color = value >= 85 ? 'bg-emerald-500' : value >= 75 ? 'bg-blue-600' : 'bg-amber-500';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`${color} h-full rounded-full transition-all duration-500`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
      <span
        className={`text-[11px] font-bold font-mono w-9 text-right ${value >= 85 ? 'text-emerald-700' : value >= 75 ? 'text-blue-700' : 'text-amber-700'
          }`}
      >
        {value}%
      </span>
    </div>
  );
}

export function ProductionView({
  orders: propOrders,
  onUpdateOrders,
  onSaveRecord,
  onDeleteRecords,
}: ProductionViewProps = {}) {
  const { user } = useErpAuth();
  const { canCreate, canEdit, canDelete, canExport, canManage, canReview, canApprove } = useModulePermission('production');
  const [viewMode, setViewMode] = useState<ModuleViewMode>('summary');

  // Ensure users without Management permission never remain on the Management tab
  React.useEffect(() => {
    if (viewMode === 'section' && !canManage) {
      setViewMode('summary');
    }
  }, [viewMode, canManage]);
  const [orders, setOrders] = useState<ProductionOrder[]>(() => {
    if (propOrders !== undefined) return propOrders.filter((o) => !o.id.startsWith('po-rec-'));
    if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') return [];
    return getProductionRecords().filter((o) => !o.id.startsWith('po-rec-'));
  });
  const [subView, setSubView] = useState<ProductionSubView>({ type: 'none' });

  // Auto-clean any lingering mock records (po-rec-01..20) from storage
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem('erp_production_orders_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const sanitized = parsed.filter((o: any) => o && o.id && !o.id.startsWith('po-rec-'));
          if (sanitized.length !== parsed.length) {
            localStorage.setItem('erp_production_orders_v1', JSON.stringify(sanitized));
            setOrders(sanitized);
            window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
          }
        }
      }
    } catch { }
  }, []);

  // Modal States
  const [isAddOrderOpen, setIsAddOrderOpen] = useState(false);
  const [recordToEdit, setRecordToEdit] = useState<ProductionOrder | null>(null);
  const [isLogOutputOpen, setIsLogOutputOpen] = useState(false);
  const [isTvAndonOpen, setIsTvAndonOpen] = useState(false);
  const [logTargetOrderId, setLogTargetOrderId] = useState<string | null>(null);
  const [outputLogs, setOutputLogs] = useState<OutputLogEntry[]>([]);
  const [orderForReview, setOrderForReview] = useState<ProductionOrder | null>(null);

  // Delete Confirmation Modal
  const [recordDeleteModal, setRecordDeleteModal] = useState<{
    isOpen: boolean;
    orders: ProductionOrder[];
  } | null>(null);

  // Global & Individual Export States
  const [isGlobalExportModalOpen, setIsGlobalExportModalOpen] = useState(false);
  const [selectedOrdersForExport, setSelectedOrdersForExport] = useState<ProductionOrder[]>([]);
  const [isSingleExportModalOpen, setIsSingleExportModalOpen] = useState(false);
  const [orderForSingleExport, setOrderForSingleExport] = useState<ProductionOrder | null>(null);

  // Filters & Dropdowns
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [floorFilter, setFloorFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [lineFilter, setLineFilter] = useState('ALL');
  const [buyerFilter, setBuyerFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Date Range Filter
  const [dateRangePreset, setDateRangePreset] = useState<string>('ALL');
  const [startDateFilter, setStartDateFilter] = useState<string>('');
  const [endDateFilter, setEndDateFilter] = useState<string>('');

  const handleSelectDatePreset = (preset: string) => {
    setDateRangePreset(preset);
    const today = new Date().toISOString().split('T')[0];
    if (preset === 'ALL') {
      setStartDateFilter('');
      setEndDateFilter('');
    } else if (preset === 'TODAY') {
      setStartDateFilter(today);
      setEndDateFilter(today);
    } else if (preset === 'YESTERDAY') {
      const yest = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString().split('T')[0];
      setStartDateFilter(yest);
      setEndDateFilter(yest);
    } else if (preset === 'LAST_7_DAYS') {
      const d7 = new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString().split('T')[0];
      setStartDateFilter(d7);
      setEndDateFilter(today);
    } else if (preset === 'THIS_MONTH') {
      const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
      setStartDateFilter(firstDay);
      setEndDateFilter(today);
    }
  };

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    const isErr = msg.toLowerCase().includes('fail') || msg.toLowerCase().includes('error');
    erpToast(msg, isErr ? 'error' : 'success');
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Sync prop changes
  React.useEffect(() => {
    if (propOrders !== undefined) {
      setOrders(propOrders.filter((o) => !o.id.startsWith('po-rec-')));
    }
  }, [propOrders]);

  // Real-time live storage and event sync when mounted standalone (ErpApp handles scoped prop syncing)
  React.useEffect(() => {
    const handleLiveRecordSync = () => {
      if (propOrders !== undefined) return;
      const live = getProductionRecords().filter((o) => !o.id.startsWith('po-rec-'));
      setOrders(live);
    };
    const handleResetBlank = () => {
      setOrders([]);
    };
    window.addEventListener('erp_production_records_updated', handleLiveRecordSync);
    window.addEventListener('erp_system_reset_blank', handleResetBlank);
    return () => {
      window.removeEventListener('erp_production_records_updated', handleLiveRecordSync);
      window.removeEventListener('erp_system_reset_blank', handleResetBlank);
    };
  }, [propOrders]);

  // Keep details sub-view in sync when orders update
  React.useEffect(() => {
    if (subView.type === 'details') {
      const refreshed = orders.find((o) => o.id === subView.order.id);
      if (refreshed && refreshed !== subView.order) {
        setSubView({ type: 'details', order: refreshed });
      }
    }
  }, [orders]);

  // Production Management Data (Reactive to management store updates)
  const [managedUnits, setManagedUnits] = useState<ProductionUnit[]>([]);
  const [managedFloors, setManagedFloors] = useState<ProductionFloor[]>([]);
  const [managedSections, setManagedSections] = useState<ProductionSection[]>([]);
  const [managedLines, setManagedLines] = useState<ProductionLine[]>([]);
  const [managementLinesCount, setManagementLinesCount] = useState<number>(8);

  React.useEffect(() => {
    const refreshManagementData = () => {
      const units = getProductionUnits();
      const fls = getProductionFloors();
      const sections = getProductionSections();
      const lines = getProductionLines();
      setManagedUnits(units);
      setManagedFloors(fls);
      setManagedSections(sections);
      setManagedLines(lines);
      setManagementLinesCount(lines.length);
    };
    refreshManagementData();
    syncProductionManagementFromServer().then(() => refreshManagementData());
    window.addEventListener('erp_production_management_updated', refreshManagementData);
    window.addEventListener('erp_production_floors_updated', refreshManagementData);
    window.addEventListener('erp_system_reset_blank', refreshManagementData);
    return () => {
      window.removeEventListener('erp_production_management_updated', refreshManagementData);
      window.removeEventListener('erp_production_floors_updated', refreshManagementData);
      window.removeEventListener('erp_system_reset_blank', refreshManagementData);
    };
  }, []);

  const updateOrders = (updated: ProductionOrder[]) => {
    const clean = updated.filter((o) => !o.id.startsWith('po-rec-'));
    setOrders(clean);
    saveProductionRecords(clean);
    onUpdateOrders?.(clean);
  };

  // Orders matching active Date Range (used for Summary and real metrics calculation)
  const dateFilteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const orderDateStr = o.recordDate || (o.createdAt ? o.createdAt.split('T')[0] : '');
      let matchesDate = true;
      if (startDateFilter && orderDateStr) {
        matchesDate = matchesDate && orderDateStr >= startDateFilter;
      }
      if (endDateFilter && orderDateStr) {
        matchesDate = matchesDate && orderDateStr <= endDateFilter;
      }
      return matchesDate;
    });
  }, [orders, startDateFilter, endDateFilter]);

  // Smart section and line matchers for Unit, Floor Section, and Line filters
  const matchesSectionFilter = (o: ProductionOrder, filter: string): boolean => {
    if (filter === 'ALL') return true;
    const f = filter.toLowerCase().trim();
    const sec = (o.section || o.sewingLine || '').toLowerCase().trim();
    if (f.includes('cut')) return isCuttingSectionRecord(o) || sec.includes('cut');
    if (f.includes('sew')) return isSewingSectionRecord(o) || sec.includes('sew');
    if (f.includes('finish')) return isFinishingSectionRecord(o) || sec.includes('finish');
    if (f.includes('pack')) return isPackingSectionRecord(o) || sec.includes('pack');
    if (f.includes('wash')) return isWashingSectionRecord(o) || sec.includes('wash');
    if (f.includes('qa') || f.includes('qual')) return isQualitySectionRecord(o) || sec.includes('qa') || sec.includes('qual');
    return sec === f || sec.includes(f) || f.includes(sec);
  };

  const matchesLineFilter = (o: ProductionOrder, filter: string): boolean => {
    if (filter === 'ALL') return true;
    const f = filter.toLowerCase().trim();
    const lineId = (o.lineId || '').toLowerCase().trim();
    const lineName = (o.sewingLine || '').toLowerCase().trim();
    return lineId === f || lineName === f || lineName.includes(f) || f.includes(lineId) || lineId.includes(f);
  };

  const matchesUnitFilter = (o: ProductionOrder, filter: string): boolean => {
    if (filter === 'ALL') return true;
    const f = filter.toLowerCase().trim();
    const u = (o.unit || 'Unit 01').toLowerCase().trim();
    return u === f || u.includes(f) || f.includes(u);
  };

  const matchesFloorFilter = (o: ProductionOrder, filter: string): boolean => {
    if (filter === 'ALL') return true;
    const f = filter.toLowerCase().trim();
    const orderFloor = (o.floor || '').toLowerCase().trim();
    if (orderFloor === f || orderFloor.includes(f) || f.includes(orderFloor)) return true;
    const lineObj = managedLines.find(
      (l) => l.lineCode === o.lineId || l.name === o.sewingLine || l.id === o.lineId
    );
    if (lineObj && lineObj.floor) {
      const lf = lineObj.floor.toLowerCase().trim();
      return lf === f || lf.includes(f) || f.includes(lf);
    }
    return false;
  };

  // Real dynamic KPIs linked directly from matching production records in date + unit + floor + section + line filters
  const summaryOrders = useMemo(() => {
    return dateFilteredOrders.filter((o) => {
      const matchesUnit = matchesUnitFilter(o, unitFilter);
      const matchesFloor = matchesFloorFilter(o, floorFilter);
      const matchesSection = matchesSectionFilter(o, sectionFilter);
      const matchesLine = matchesLineFilter(o, lineFilter);
      return matchesUnit && matchesFloor && matchesSection && matchesLine;
    });
  }, [dateFilteredOrders, unitFilter, floorFilter, sectionFilter, lineFilter, managedLines]);

  // Section Quantities Breakdown (Sewing, Finishing, Cutting, Packing, Other)
  const sectionBreakdown = useMemo(() => {
    // 1. Sewing
    const sewingList = summaryOrders.filter((o) => isSewingSectionRecord(o));
    const sewingQty = sewingList.reduce((s, o) => s + calculateRecordCheckedQty(o), 0);
    const sewingTarget = sewingList.reduce((s, o) => s + calculateRecordTargetQty(o), 0);
    const sewingEff = sewingList.length > 0 ? (sewingList.reduce((s, o) => s + (o.efficiencyPercent || 82), 0) / sewingList.length).toFixed(1) : '0';
    const sewingRej = sewingList.reduce((s, o) => s + (o.rejectQuantity || 0), 0);
    const sewingDefects = sewingList.reduce((s, o) => s + (o.totalDefects || 0), 0);
    const sewingDHU = sewingQty > 0 ? ((sewingDefects / sewingQty) * 100).toFixed(2) : '0.00';

    // 2. Finishing
    const finishingList = summaryOrders.filter((o) => isFinishingSectionRecord(o));
    const finishingQty = finishingList.reduce((s, o) => s + calculateRecordCheckedQty(o), 0);
    const finishingTarget = finishingList.reduce((s, o) => s + calculateRecordTargetQty(o), 0);
    const finishingEff = finishingList.length > 0 ? (finishingList.reduce((s, o) => s + (o.efficiencyPercent || 85), 0) / finishingList.length).toFixed(1) : '0';
    const finishingRej = finishingList.reduce((s, o) => s + (o.rejectQuantity || 0), 0);

    // 3. Cutting
    const cuttingList = summaryOrders.filter((o) => isCuttingSectionRecord(o));
    const cuttingQty = cuttingList.reduce((s, o) => s + calculateRecordCheckedQty(o), 0);
    const cuttingTarget = cuttingList.reduce((s, o) => s + calculateRecordTargetQty(o), 0);
    const cuttingEff = cuttingList.length > 0 ? (cuttingList.reduce((s, o) => s + (o.efficiencyPercent || 90), 0) / cuttingList.length).toFixed(1) : '0';
    const cuttingRej = cuttingList.reduce((s, o) => s + (o.rejectQuantity || 0), 0);

    // 4. Packing
    const packingList = summaryOrders.filter((o) => isPackingSectionRecord(o));
    const packingQty = packingList.reduce((s, o) => s + calculateRecordCheckedQty(o), 0);
    const packingTarget = packingList.reduce((s, o) => s + calculateRecordTargetQty(o), 0);
    const packingCartons = Math.ceil(packingQty / 24);

    // 5. Washing & Other
    const otherList = summaryOrders.filter(
      (o) =>
        isWashingSectionRecord(o) ||
        isQualitySectionRecord(o) ||
        (!isSewingSectionRecord(o) &&
          !isFinishingSectionRecord(o) &&
          !isCuttingSectionRecord(o) &&
          !isPackingSectionRecord(o))
    );
    const otherQty = otherList.reduce((s, o) => s + calculateRecordCheckedQty(o), 0);
    const otherTarget = otherList.reduce((s, o) => s + calculateRecordTargetQty(o), 0);

    const totalAllSectionQty = sewingQty + finishingQty + cuttingQty + packingQty + otherQty;

    return {
      sewing: {
        qty: sewingQty,
        target: sewingTarget,
        eff: sewingEff,
        rejects: sewingRej,
        dhu: sewingDHU,
        recordsCount: sewingList.length,
        pct: totalAllSectionQty > 0 ? Math.round((sewingQty / totalAllSectionQty) * 100) : 0,
      },
      finishing: {
        qty: finishingQty,
        target: finishingTarget,
        eff: finishingEff,
        rejects: finishingRej,
        recordsCount: finishingList.length,
        pct: totalAllSectionQty > 0 ? Math.round((finishingQty / totalAllSectionQty) * 100) : 0,
      },
      cutting: {
        qty: cuttingQty,
        target: cuttingTarget,
        eff: cuttingEff,
        rejects: cuttingRej,
        recordsCount: cuttingList.length,
        pct: totalAllSectionQty > 0 ? Math.round((cuttingQty / totalAllSectionQty) * 100) : 0,
      },
      packing: {
        qty: packingQty,
        target: packingTarget,
        cartons: packingCartons,
        recordsCount: packingList.length,
        pct: totalAllSectionQty > 0 ? Math.round((packingQty / totalAllSectionQty) * 100) : 0,
      },
      other: {
        qty: otherQty,
        target: otherTarget,
        recordsCount: otherList.length,
        pct: totalAllSectionQty > 0 ? Math.round((otherQty / totalAllSectionQty) * 100) : 0,
      },
      totalAllSectionQty,
    };
  }, [summaryOrders]);

  const totalOrders = summaryOrders.length;
  const totalTarget = summaryOrders.reduce((sum, o) => sum + calculateRecordTargetQty(o), 0);
  const totalCompleted = summaryOrders.reduce((sum, o) => sum + (o.completedQuantity || 0), 0);

  // Real inspected / checked pieces count:
  const totalCheckedQty = summaryOrders.reduce((sum, o) => {
    if (o.hourlyReports && o.hourlyReports.length > 0) {
      const hrChecked = o.hourlyReports.reduce((s, h) => s + (h.checkedQty || 0), 0);
      if (hrChecked > 0) return sum + hrChecked;
    }
    return sum + (o.completedQuantity || 0);
  }, 0);

  // Real defects count: sum of hourly inspection defects or order totalDefects
  const totalDefects = summaryOrders.reduce((sum, o) => {
    if (o.hourlyReports && o.hourlyReports.length > 0) {
      const hrDefects = o.hourlyReports.reduce((s, h) => s + (h.defectQty || 0), 0);
      if (hrDefects > 0) return sum + hrDefects;
    }
    return (
      sum +
      (o.totalDefects ??
        Math.round((o.completedQuantity || 0) * ((o.dhuRate || o.defectRate || 1.2) / 100)))
    );
  }, 0);

  const totalRejects = summaryOrders.reduce(
    (sum, o) => sum + (o.rejectQuantity || 0),
    0
  );

  const completionRate = totalTarget > 0 ? Math.round((totalCompleted / totalTarget) * 100) : 0;

  const avgEfficiency = (
    summaryOrders.length > 0
      ? summaryOrders.reduce((sum, o) => sum + (o.efficiencyPercent ?? 82.5), 0) / summaryOrders.length
      : 0
  ).toFixed(1);

  // Real DHU% calculated from total defects vs checked qty
  const avgDHU = (
    totalCheckedQty > 0
      ? (totalDefects / totalCheckedQty) * 100
      : summaryOrders.length > 0
        ? summaryOrders.reduce((sum, o) => sum + (o.dhuRate ?? o.defectRate ?? 1.15), 0) / summaryOrders.length
        : 0
  ).toFixed(2);

  // Real RFT% calculated from (checked - defects) / checked
  const avgRFT = (
    totalCheckedQty > 0
      ? Math.max(0, ((totalCheckedQty - totalDefects) / totalCheckedQty) * 100)
      : summaryOrders.length > 0
        ? summaryOrders.reduce((sum, o) => sum + (o.rftRate ?? 98.2), 0) / summaryOrders.length
        : 100
  ).toFixed(1);

  const totalRejectRate = totalCompleted > 0 ? ((totalRejects / totalCompleted) * 100).toFixed(2) : '0.00';

  // Real Top Defects aggregated from records in this filter
  const topDefectsInDateRange = useMemo(() => {
    const defectMap = new Map<string, number>();
    summaryOrders.forEach((o) => {
      if (o.hourlyReports && o.hourlyReports.length > 0) {
        o.hourlyReports.forEach((h) => {
          if (h.defectBreakdown && h.defectBreakdown.length > 0) {
            h.defectBreakdown.forEach((d) => {
              defectMap.set(d.defectType, (defectMap.get(d.defectType) || 0) + d.count);
            });
          } else if (h.topDefect && h.topDefect !== 'None' && (h.defectQty || 0) > 0) {
            defectMap.set(h.topDefect, (defectMap.get(h.topDefect) || 0) + (h.defectQty || 1));
          }
        });
      } else if (o.top3Defects && o.top3Defects.length > 0) {
        o.top3Defects.forEach((t) => {
          defectMap.set(t.defectType, (defectMap.get(t.defectType) || 0) + t.count);
        });
      }
    });

    const total = Array.from(defectMap.values()).reduce((s, v) => s + v, 0);
    const sorted = Array.from(defectMap.entries())
      .map(([defectType, count]) => ({
        defectType,
        count,
        percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return sorted.slice(0, 5);
  }, [summaryOrders]);

  // Clean Management-Driven Connected Lists for Unit, Section, and Line filters
  const availableUnits = useMemo(() => {
    const list = managedUnits.length > 0 ? managedUnits : INITIAL_PRODUCTION_UNITS;
    return list.filter((u) => u.status !== 'INACTIVE');
  }, [managedUnits]);

  // Connected Sections:
  // When unitFilter === 'ALL': show all active management sections (deduplicated by name)
  // When unitFilter !== 'ALL': only show sections connected to the selected unit
  const availableSections = useMemo<ProductionSection[]>(() => {
    const allSecs: ProductionSection[] = managedSections.length > 0 ? managedSections : INITIAL_PRODUCTION_SECTIONS;
    const activeSecs = allSecs.filter((s: ProductionSection) => s.status !== 'INACTIVE');

    if (unitFilter === 'ALL') {
      const seen = new Set<string>();
      return activeSecs.filter((s: ProductionSection) => {
        if (seen.has(s.name)) return false;
        seen.add(s.name);
        return true;
      });
    }

    const selUnit = availableUnits.find(
      (u) => u.name === unitFilter || u.id === unitFilter || u.unitCode === unitFilter
    );

    const seen = new Set<string>();
    return activeSecs.filter((s: ProductionSection) => {
      const belongsDirectly =
        s.unitId === 'ALL' ||
        (selUnit && (s.unitId === selUnit.id || s.unitName === selUnit.name)) ||
        s.unitName === unitFilter ||
        s.unitId === unitFilter;

      const hasLinesInUnit = managedLines.some((l: ProductionLine) => {
        const lineInUnit =
          (selUnit && (l.unitId === selUnit.id || l.unitName === selUnit.name)) ||
          l.unitName === unitFilter ||
          l.unitId === unitFilter;
        return lineInUnit && (l.sectionId === s.id || l.sectionName === s.name);
      });

      if ((belongsDirectly || hasLinesInUnit) && !seen.has(s.name)) {
        seen.add(s.name);
        return true;
      }
      return false;
    });
  }, [managedSections, availableUnits, unitFilter, managedLines]);

  // Available Floors filtered by selected unit
  const availableFloors = useMemo<ProductionFloor[]>(() => {
    const list = managedFloors.length > 0 ? managedFloors : [];
    const activeFloors = list.filter((f) => f.status !== 'INACTIVE');
    if (unitFilter === 'ALL') return activeFloors;
    const selUnit = availableUnits.find(
      (u) => u.name === unitFilter || u.id === unitFilter || u.unitCode === unitFilter
    );
    return activeFloors.filter((f) =>
      (selUnit && (f.unitId === selUnit.id || f.unitName === selUnit.name)) ||
      f.unitName === unitFilter ||
      f.unitId === unitFilter
    );
  }, [managedFloors, availableUnits, unitFilter]);

  // Connected Lines:
  // Filtered by selected unit AND floor AND selected section
  const availableLines = useMemo<ProductionLine[]>(() => {
    const allLines: ProductionLine[] = managedLines.length > 0 ? managedLines : INITIAL_PRODUCTION_LINES;
    const activeLines = allLines.filter((l: ProductionLine) => l.status !== 'INACTIVE');

    const selUnit = availableUnits.find(
      (u) => u.name === unitFilter || u.id === unitFilter || u.unitCode === unitFilter
    );

    return activeLines.filter((l: ProductionLine) => {
      // Unit match
      if (unitFilter !== 'ALL') {
        const matchesUnit =
          (selUnit && (l.unitId === selUnit.id || l.unitName === selUnit.name)) ||
          l.unitName === unitFilter ||
          l.unitId === unitFilter;
        if (!matchesUnit) return false;
      }

      // Floor match
      if (floorFilter !== 'ALL') {
        const matchesFloor =
          l.floor === floorFilter ||
          (l.floor && l.floor.toLowerCase().includes(floorFilter.toLowerCase())) ||
          (floorFilter && floorFilter.toLowerCase().includes(l.floor?.toLowerCase() || ''));
        if (!matchesFloor) return false;
      }

      // Section match
      if (sectionFilter !== 'ALL') {
        const matchesSection =
          l.sectionName === sectionFilter ||
          (l.sectionName && l.sectionName.toLowerCase().includes(sectionFilter.toLowerCase())) ||
          (sectionFilter && sectionFilter.toLowerCase().includes(l.sectionName?.toLowerCase() || ''));
        if (!matchesSection) return false;
      }

      return true;
    });
  }, [managedLines, availableUnits, unitFilter, floorFilter, sectionFilter]);

  // Cascading Filter Handlers
  const handleUnitFilterChange = (newUnit: string) => {
    setUnitFilter(newUnit);
    if (newUnit === 'ALL') return;

    const selUnit = availableUnits.find(
      (u) => u.name === newUnit || u.id === newUnit || u.unitCode === newUnit
    );

    // Validate Floor Filter
    if (floorFilter !== 'ALL') {
      const validFloors = managedFloors.filter((f) =>
        (selUnit && (f.unitId === selUnit.id || f.unitName === selUnit.name)) ||
        f.unitName === newUnit ||
        f.unitId === newUnit
      );
      if (!validFloors.some((f) => f.name === floorFilter)) {
        setFloorFilter('ALL');
      }
    }

    const allSecs: ProductionSection[] = managedSections.length > 0 ? managedSections : INITIAL_PRODUCTION_SECTIONS;
    const validSections = allSecs.filter((s: ProductionSection) => {
      const belongs =
        s.unitId === 'ALL' ||
        (selUnit && (s.unitId === selUnit.id || s.unitName === selUnit.name)) ||
        s.unitName === newUnit ||
        s.unitId === newUnit;
      const hasLines = managedLines.some((l: ProductionLine) => {
        const lineInUnit =
          (selUnit && (l.unitId === selUnit.id || l.unitName === selUnit.name)) ||
          l.unitName === newUnit ||
          l.unitId === newUnit;
        return lineInUnit && (l.sectionId === s.id || l.sectionName === s.name);
      });
      return belongs || hasLines;
    });

    if (sectionFilter !== 'ALL' && !validSections.some((s: ProductionSection) => s.name === sectionFilter)) {
      setSectionFilter('ALL');
      setLineFilter('ALL');
    }
  };

  const handleFloorFilterChange = (newFloor: string) => {
    setFloorFilter(newFloor);
    if (newFloor === 'ALL') return;

    if (lineFilter !== 'ALL') {
      const matchingLine = managedLines.find(
        (l) => (l.name === lineFilter || l.lineCode === lineFilter || l.id === lineFilter) && l.floor === newFloor
      );
      if (!matchingLine) {
        setLineFilter('ALL');
      }
    }
  };

  const handleSectionFilterChange = (newSec: string) => {
    setSectionFilter(newSec);
    if (newSec === 'ALL') return;

    const selUnit = availableUnits.find(
      (u) => u.name === unitFilter || u.id === unitFilter || u.unitCode === unitFilter
    );
    const allLines: ProductionLine[] = managedLines.length > 0 ? managedLines : INITIAL_PRODUCTION_LINES;
    const validLines = allLines.filter((l: ProductionLine) => {
      if (unitFilter !== 'ALL') {
        const matchesUnit =
          (selUnit && (l.unitId === selUnit.id || l.unitName === selUnit.name)) ||
          l.unitName === unitFilter ||
          l.unitId === unitFilter;
        if (!matchesUnit) return false;
      }
      return (
        l.sectionName === newSec ||
        (l.sectionName && l.sectionName.toLowerCase().includes(newSec.toLowerCase())) ||
        (newSec && newSec.toLowerCase().includes(l.sectionName?.toLowerCase() || ''))
      );
    });

    if (
      lineFilter !== 'ALL' &&
      !validLines.some(
        (l: ProductionLine) => l.name === lineFilter || l.lineCode === lineFilter || l.id === lineFilter
      )
    ) {
      setLineFilter('ALL');
    }
  };

  const uniqueBuyers = useMemo(() => {
    return Array.from(new Set(orders.map((o) => o.buyer))).filter(Boolean);
  }, [orders]);

  // Filtered Orders for the DataTable (combines date filter + unit/floor/section/line/buyer/status)
  const filteredOrders = useMemo(() => {
    return dateFilteredOrders.filter((o) => {
      const matchesUnit = matchesUnitFilter(o, unitFilter);
      const matchesFloor = matchesFloorFilter(o, floorFilter);
      const matchesSection = matchesSectionFilter(o, sectionFilter);
      const matchesLine = matchesLineFilter(o, lineFilter);
      const matchesBuyer = buyerFilter === 'ALL' || o.buyer === buyerFilter;
      const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
      return matchesUnit && matchesFloor && matchesSection && matchesLine && matchesBuyer && matchesStatus;
    });
  }, [dateFilteredOrders, unitFilter, floorFilter, sectionFilter, lineFilter, buyerFilter, statusFilter, managedLines]);

  const persistSingleRecord = (savedOrder: ProductionOrder, nextList: ProductionOrder[], isEdit: boolean) => {
    const clean = nextList.filter((o) => !o.id.startsWith('po-rec-'));
    setOrders(clean);

    if (onSaveRecord) {
      Promise.resolve(onSaveRecord(savedOrder, isEdit)).catch((err) => {
        console.error('Failed saving production record via live handler:', err);
      });
      return;
    }

    // Standalone fallback (when rendered outside ErpApp)
    saveProductionRecords(clean);
    onUpdateOrders?.(clean);
    syncProductionRecordToBuyerOrders(savedOrder);
    fetch('/api/production-records', {
      method: 'POST',
      headers: getClientAuthHeaders(true),
      body: JSON.stringify({ record: savedOrder }),
    }).catch(() => { });
  };

  // Save / Update Handler
  const handleSaveOrder = (data: NewProductionOrderData) => {
    let savedOrder: ProductionOrder | undefined;
    if (data.id) {
      // Edit existing
      const updated = orders.map((o) => {
        if (o.id === data.id) {
          savedOrder = {
            ...o,
            orderNumber: data.orderNumber,
            buyer: data.buyer,
            styleName: data.styleName,
            styleNumber: data.styleNumber,
            unit: data.unit,
            floor: data.floor || o.floor,
            section: data.section,
            targetQuantity: data.targetQuantity,
            completedQuantity: data.completedQuantity,
            totalDefects: data.totalDefects,
            dhuRate: data.dhuRate,
            rftRate: data.rftRate,
            efficiencyPercent: data.efficiencyPercent,
            rejectQuantity: data.rejectQuantity,
            sewingLine: data.sewingLine,
            lineId: data.lineId,
            status: data.status,
            dueDate: data.dueDate,
            operatorCount: data.operatorCount,
            supervisorName: data.supervisorName,
            remarks: data.remarks,
            smvTarget: data.smvTarget ?? o.smvTarget,
            hourlyTarget: data.hourlyTarget ?? o.hourlyTarget,
            shiftTarget: data.shiftTarget ?? o.shiftTarget,
          };
          return savedOrder;
        }
        return o;
      });
      if (savedOrder) {
        persistSingleRecord(savedOrder, updated, true);
        trackEntityUpdate(
          'PRODUCTION',
          savedOrder.id,
          savedOrder.orderNumber,
          recordToEdit || {},
          savedOrder,
          {
            userName: user?.name || savedOrder.supervisorName || 'Floor Manager',
            userRole: user?.role || 'PRODUCTION_MANAGER',
            userId: user?.id,
            summary: `Updated Production record ${savedOrder.orderNumber} (${savedOrder.section || savedOrder.sewingLine})`,
          }
        );
        const checkedQty = calculateRecordCheckedQty(savedOrder);
        const sectionName = savedOrder.section || savedOrder.sewingLine || 'Production';
        showToast(
          `✓ Updated ${sectionName} record & synced ${checkedQty.toLocaleString()} pcs to PO ${data.orderNumber} (Live MySQL & WIP updated)`
        );
      } else {
        updateOrders(updated);
        showToast(`Updated production & quality record ${data.orderNumber}`);
      }
    } else {
      // Create new
      savedOrder = {
        id: `po-${Date.now()}`,
        orderNumber: data.orderNumber,
        buyer: data.buyer,
        styleName: data.styleName,
        styleNumber: data.styleNumber,
        unit: data.unit,
        floor: data.floor || (data.lineId ? managedLines.find((l) => l.lineCode === data.lineId || l.name === data.sewingLine)?.floor : undefined),
        section: data.section,
        targetQuantity: data.targetQuantity,
        completedQuantity: data.completedQuantity,
        totalDefects: data.totalDefects,
        defectRate: data.dhuRate,
        dhuRate: data.dhuRate,
        rftRate: data.rftRate,
        efficiencyPercent: data.efficiencyPercent,
        rejectQuantity: data.rejectQuantity,
        sewingLine: data.sewingLine,
        lineId: data.lineId,
        status: data.status,
        dueDate: data.dueDate,
        operatorCount: data.operatorCount,
        supervisorName: data.supervisorName,
        remarks: data.remarks,
        smvTarget: data.smvTarget,
        hourlyTarget: data.hourlyTarget,
        shiftTarget: data.shiftTarget,
        recordDate: data.recordDate || new Date().toISOString().split('T')[0],
        createdAt: data.createdAt || new Date().toISOString(),
      };
      const updated = [savedOrder, ...orders];
      persistSingleRecord(savedOrder, updated, false);
      trackEntityCreate(
        'PRODUCTION',
        savedOrder.id,
        savedOrder.orderNumber,
        savedOrder,
        {
          userName: user?.name || savedOrder.supervisorName || 'Floor Manager',
          userRole: user?.role || 'PRODUCTION_MANAGER',
          userId: user?.id,
          summary: `Created Production record ${savedOrder.orderNumber} (${savedOrder.section || savedOrder.sewingLine})`,
        }
      );
      const checkedQty = calculateRecordCheckedQty(savedOrder);
      const sectionName = savedOrder.section || savedOrder.sewingLine || 'Production';
      showToast(
        `✓ Created ${sectionName} record & synced ${checkedQty.toLocaleString()} pcs to PO ${data.orderNumber} (Live MySQL & WIP updated)`
      );
    }
    setIsAddOrderOpen(false);
    setRecordToEdit(null);
  };

  // Full-Page Clean Record Save Handler (Includes Record Date and Hourly Reports)
  const handleSaveFullPageRecord = (savedOrder: ProductionOrder) => {
    const existingIdx = orders.findIndex((o) => o.id === savedOrder.id);
    let updated: ProductionOrder[];
    if (existingIdx >= 0) {
      updated = orders.map((o) => (o.id === savedOrder.id ? savedOrder : o));
      trackEntityUpdate(
        'PRODUCTION',
        savedOrder.id,
        savedOrder.orderNumber,
        orders[existingIdx],
        savedOrder,
        {
          userName: user?.name || savedOrder.supervisorName || 'Floor Manager',
          userRole: user?.role || 'PRODUCTION_MANAGER',
          userId: user?.id,
          summary: `Updated Production record ${savedOrder.orderNumber} (${savedOrder.section || savedOrder.sewingLine})`,
        }
      );
    } else {
      updated = [savedOrder, ...orders];
      trackEntityCreate(
        'PRODUCTION',
        savedOrder.id,
        savedOrder.orderNumber,
        savedOrder,
        {
          userName: user?.name || savedOrder.supervisorName || 'Floor Manager',
          userRole: user?.role || 'PRODUCTION_MANAGER',
          userId: user?.id,
          summary: `Created Production record ${savedOrder.orderNumber} (${savedOrder.section || savedOrder.sewingLine})`,
        }
      );
    }

    persistSingleRecord(savedOrder, updated, existingIdx >= 0);

    const checkedQty = calculateRecordCheckedQty(savedOrder);
    const sectionName = savedOrder.section || savedOrder.sewingLine || 'Production';
    showToast(
      existingIdx >= 0
        ? `✓ Updated ${sectionName} record & synced ${checkedQty.toLocaleString()} pcs to PO ${savedOrder.orderNumber} (Live MySQL & WIP updated)`
        : `✓ Saved ${sectionName} record & synced ${checkedQty.toLocaleString()} pcs to PO ${savedOrder.orderNumber} (Live MySQL & WIP updated)`
    );
  };

  // Output Log Save Handler
  const handleSaveOutputLog = (entry: OutputLogEntry) => {
    setOutputLogs((prev) => [entry, ...prev]);
    let targetUpdated: ProductionOrder | undefined;
    const updated = orders.map((o) => {
      if (o.id === entry.productionOrderId) {
        targetUpdated = {
          ...o,
          completedQuantity: (o.completedQuantity || 0) + entry.actualOutput,
          efficiencyPercent: entry.efficiencyPercent,
          dhuRate: entry.dhuPercent,
          defectRate: entry.dhuPercent,
        };
        return targetUpdated;
      }
      return o;
    });
    if (targetUpdated) {
      persistSingleRecord(targetUpdated, updated, true);
      trackEntityUpdate(
        'PRODUCTION',
        targetUpdated.id,
        targetUpdated.orderNumber,
        orders.find((o) => o.id === targetUpdated!.id) || {},
        targetUpdated,
        {
          userName: user?.name || targetUpdated.supervisorName || 'Floor Manager',
          userRole: user?.role || 'PRODUCTION_MANAGER',
          userId: user?.id,
          summary: `Logged ${entry.actualOutput} pcs on Shift ${entry.shift} for ${targetUpdated.orderNumber} (Eff: ${entry.efficiencyPercent}%, DHU: ${entry.dhuPercent}%)`,
        }
      );
    } else {
      updateOrders(updated);
    }
    showToast(
      `✓ Logged ${entry.actualOutput} pcs on Shift ${entry.shift} (Eff: ${entry.efficiencyPercent}%, DHU: ${entry.dhuPercent}%)`
    );
  };

  // Quality & Technical Review Handler
  const handleSaveReview = (
    orderId: string,
    reviewData: {
      isReviewed: boolean;
      reviewStatus: 'PENDING' | 'REVIEWED';
      reviewedBy: string;
      reviewedById?: string;
      reviewedByRole: string;
      reviewedAt: string;
      reviewNotes: string;
    }
  ) => {
    const previousOrder = orders.find((o) => o.id === orderId);
    let targetOrder: ProductionOrder | undefined;
    const updated = orders.map((o) => {
      if (o.id === orderId) {
        targetOrder = {
          ...o,
          isReviewed: reviewData.isReviewed,
          reviewStatus: reviewData.reviewStatus,
          reviewedBy: reviewData.reviewedBy,
          reviewedById: reviewData.reviewedById,
          reviewedByRole: reviewData.reviewedByRole,
          reviewedAt: reviewData.reviewedAt,
          reviewNotes: reviewData.reviewNotes,
        };
        return targetOrder;
      }
      return o;
    });

    if (targetOrder) {
      persistSingleRecord(targetOrder, updated, true);
    } else {
      updateOrders(updated);
    }

    // If currently viewing details of this order, update subView state as well
    if (subView.type === 'details' && subView.order.id === orderId && targetOrder) {
      setSubView({ type: 'details', order: targetOrder });
    }

    if (targetOrder) {
      trackEntityUpdate(
        'PRODUCTION',
        targetOrder.id,
        targetOrder.orderNumber,
        previousOrder || { isReviewed: !reviewData.isReviewed },
        targetOrder,
        {
          userName: reviewData.reviewedBy || user?.name || 'QC Manager',
          userRole: reviewData.reviewedByRole || user?.role || 'QC_MANAGER',
          userId: reviewData.reviewedById || user?.id,
          summary: reviewData.isReviewed
            ? `Officially Reviewed Production & Quality record ${targetOrder.orderNumber} (${reviewData.reviewedByRole})`
            : `Marked Production & Quality record ${targetOrder.orderNumber} as Pending Review`,
        }
      );
    }

    showToast(
      reviewData.isReviewed
        ? `✓ Production record ${targetOrder?.orderNumber || ''} reviewed by ${reviewData.reviewedBy} (${reviewData.reviewedByRole})`
        : `Record ${targetOrder?.orderNumber || ''} marked as Pending Review`
    );
  };

  // Delete Confirmation
  const confirmDeleteRecords = async () => {
    if (!recordDeleteModal || recordDeleteModal.orders.length === 0) return;
    const idsToDelete = new Set(recordDeleteModal.orders.map((o) => o.id));
    const updated = orders.filter((o) => !idsToDelete.has(o.id));
    setOrders(updated);

    for (const ord of recordDeleteModal.orders) {
      trackEntityDelete(
        'PRODUCTION',
        ord.id,
        ord.orderNumber,
        ord,
        {
          userName: user?.name || 'Floor Manager',
          userRole: user?.role || 'PRODUCTION_MANAGER',
          userId: user?.id,
          summary: `Deleted Production record ${ord.orderNumber} (${ord.section || ord.sewingLine})`,
        }
      );
    }

    if (onDeleteRecords) {
      Promise.resolve(onDeleteRecords(Array.from(idsToDelete))).catch((err) => {
        console.error('Failed deleting production records via live handler:', err);
      });
    } else {
      updateOrders(updated);
      for (const ord of recordDeleteModal.orders) {
        deleteProductionRecordFromBackend(ord.id);
      }
    }

    if (subView.type === 'details' && idsToDelete.has(subView.order.id)) {
      setSubView({ type: 'none' });
    }

    const count = recordDeleteModal.orders.length;
    showToast(
      count === 1
        ? `Deleted record ${recordDeleteModal.orders[0].orderNumber}`
        : `Deleted ${count} records successfully`
    );
    setRecordDeleteModal(null);
  };

  // DataTable Column Definitions — clean 7-column layout designed to fit desktop without horizontal clipping
  const columns: ColumnDef<ProductionOrder>[] = [
    {
      key: 'record_date',
      header: 'Date & Shift',
      sortable: true,
      accessor: (row) => row.recordDate || row.createdAt || '',
      cell: (row) => {
        const dateStr = row.recordDate || (row.createdAt ? row.createdAt.split('T')[0] : '—');
        return (
          <div className="whitespace-nowrap">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-blue-50 text-blue-800 border border-blue-100 whitespace-nowrap">
              <Calendar className="w-3 h-3 text-blue-600 shrink-0" />
              <span>{dateStr}</span>
            </div>
            {row.shift && (
              <div className="text-[11px] text-slate-500 font-medium mt-1 truncate max-w-[115px]" title={row.shift}>
                {row.shift.split('(')[0].trim()}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'buyer_order_style',
      header: 'Order & Style',
      sortable: true,
      accessor: (row) => `${row.orderNumber || ''} ${row.buyer || ''} ${row.styleNumber || ''} ${row.styleName || ''}`,
      cell: (row) => (
        <div className="min-w-[185px] max-w-[240px] space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSubView({ type: 'details', order: row })}
              className="font-mono font-bold text-blue-700 hover:text-blue-900 hover:underline text-xs whitespace-nowrap cursor-pointer text-left"
              title={`Open details for ${row.orderNumber}`}
            >
              {row.orderNumber}
            </button>
            {row.styleNumber && (
              <span className="font-mono text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded whitespace-nowrap">
                {row.styleNumber}
              </span>
            )}
          </div>
          <div className="text-xs font-semibold text-slate-800 truncate" title={row.buyer}>
            {row.buyer}
          </div>
          {row.styleName && (
            <div className="text-[11px] text-slate-500 truncate" title={row.styleName}>
              {row.styleName}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'unit_section_line',
      header: 'Unit & Line',
      sortable: true,
      accessor: (row) => `${row.unit || ''} ${row.section || ''} ${row.sewingLine || ''} ${row.lineId || ''}`,
      cell: (row) => {
        const unitLabel = row.unit ? row.unit.split('(')[0].trim() : 'Unit 01';
        const floorLabel = row.floor ? row.floor.split('(')[0].trim() : '';
        const sectionLabel = row.section ? row.section.replace(/\s*Section$/i, '').trim() : '';
        return (
          <div className="min-w-[175px] max-w-[225px] space-y-1">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                <Building2 className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                {unitLabel}
                {floorLabel ? ` · ${floorLabel}` : ''}
              </span>
              {sectionLabel && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
                  <Layers className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                  {sectionLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              {row.lineId && (
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-blue-100 text-blue-800 border border-blue-200 shrink-0 whitespace-nowrap">
                  {row.lineId}
                </span>
              )}
              <span className="text-xs font-semibold text-slate-800 truncate" title={row.sewingLine || row.section}>
                {row.sewingLine || row.section || 'Production Line'}
              </span>
            </div>
            {(row.supervisorName || row.qualityInspector) && (
              <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium truncate">
                {row.supervisorName && (
                  <span className="truncate" title={`Line Chief: ${row.supervisorName}`}>
                    Chief: {row.supervisorName.split('(')[0].trim()}
                  </span>
                )}
                {row.qualityInspector && (
                  <span
                    className="inline-flex items-center gap-0.5 text-emerald-700 truncate shrink-0"
                    title={`QC Inspector: ${row.qualityInspector}`}
                  >
                    <ShieldCheck className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                    {row.qualityInspector.split('(')[0].trim()}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'production_target',
      header: 'Output & Eff.',
      sortable: true,
      align: 'right',
      accessor: (row) => row.completedQuantity,
      cell: (row) => {
        const target = calculateRecordTargetQty(row);
        const comp = row.completedQuantity || 0;
        const pct = target > 0 ? Math.round((comp / target) * 100) : 0;
        const eff = Number((row.efficiencyPercent ?? 0).toFixed(1));
        const effCls =
          eff >= 85
            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
            : eff >= 75
              ? 'text-blue-700 bg-blue-50 border-blue-200'
              : 'text-amber-700 bg-amber-50 border-amber-200';
        return (
          <div className="text-right min-w-[140px] max-w-[165px] ml-auto space-y-1">
            <div className="font-mono font-bold text-slate-900 text-xs whitespace-nowrap">
              {comp.toLocaleString()}{' '}
              <span className="text-[10px] text-slate-400 font-normal">/ {target.toLocaleString()}</span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${pct >= 85 ? 'bg-emerald-500' : pct >= 65 ? 'bg-blue-600' : 'bg-amber-500'
                  }`}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-end gap-1.5 text-[10px] whitespace-nowrap">
              <span className={`font-semibold ${pct >= 90 ? 'text-emerald-600' : pct >= 70 ? 'text-blue-600' : 'text-amber-600'}`}>
                {pct}%
              </span>
              <span className={`font-mono font-bold px-1.5 py-0.2 rounded border ${effCls}`}>
                Eff {eff}%
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'quality_kpis',
      header: 'Quality & Rejects',
      sortable: true,
      align: 'right',
      accessor: (row) => row.dhuRate ?? row.defectRate ?? 0,
      cell: (row) => {
        const comp = row.completedQuantity || 0;
        const def = row.totalDefects ?? 0;
        const dhu =
          def === 0
            ? 0
            : Number((row.dhuRate ?? row.defectRate ?? (comp > 0 ? (def / comp) * 100 : 0)).toFixed(2));
        const rft = Number(
          (row.rftRate !== undefined ? row.rftRate : comp > 0 ? Math.max(0, 100 - dhu) : 0).toFixed(1)
        );
        const rej = row.rejectQuantity || 0;
        const scrapRate = comp > 0 ? ((rej / comp) * 100).toFixed(2) : '0.00';

        const dhuColor =
          dhu <= 2.0
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : dhu <= 3.0
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : 'bg-rose-50 text-rose-700 border-rose-200';
        const rftCls =
          rft >= 95
            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
            : rft >= 90
              ? 'text-amber-700 bg-amber-50 border-amber-200'
              : 'text-rose-700 bg-rose-50 border-rose-200';

        return (
          <div className="text-right min-w-[145px] ml-auto space-y-1 whitespace-nowrap">
            <div className="flex items-center justify-end gap-1">
              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${dhuColor}`}>
                DHU {dhu}%
              </span>
              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${rftCls}`}>
                RFT {rft}%
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 text-[10px] font-mono">
              <span className="font-semibold text-amber-700">{def.toLocaleString()} def</span>
              <span className="text-slate-300">·</span>
              <span className={`font-semibold ${rej > 0 ? 'text-rose-600' : 'text-slate-500'}`} title={`${scrapRate}% scrap`}>
                {rej.toLocaleString()} rej
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      accessor: (row) => row.status,
      cell: (row) => (
        <div className="flex flex-col gap-1 whitespace-nowrap">
          <StatusChip status={row.status} />
          {row.isReviewed || row.reviewStatus === 'REVIEWED' ? (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.2 rounded w-fit"
              title={`Reviewed by ${row.reviewedBy || 'QC'} (${row.reviewedByRole || 'Reviewer'})`}
            >
              <ClipboardCheck className="w-2.5 h-2.5 text-purple-600" />
              Reviewed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 bg-slate-50 border border-slate-200 px-1.5 py-0.2 rounded w-fit">
              Pending
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setSubView({ type: 'details', order: row })}
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
            title="View Full Record Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setSubView({ type: 'edit_record', order: row });
              }}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Edit Record & Hourly Sheet"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setSubView({ type: 'mobile_entry', order: row });
              }}
              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 border border-indigo-200 transition-colors cursor-pointer"
              title="Mobile QC / Quick Touch Entry Edit"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          )}
          {(canReview || canApprove) && (
            <button
              type="button"
              onClick={() => setOrderForReview(row)}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${row.isReviewed || row.reviewStatus === 'REVIEWED'
                ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                }`}
              title={
                row.isReviewed || row.reviewStatus === 'REVIEWED'
                  ? `Reviewed by ${row.reviewedBy} (${row.reviewedByRole}) - Click to update`
                  : 'Review & sign-off production record'
              }
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
            </button>
          )}
          {canExport && (
            <button
              type="button"
              onClick={() => {
                setOrderForSingleExport(row);
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
              title="Export Record (PDF or Excel)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setRecordDeleteModal({ isOpen: true, orders: [row] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title="Delete Record"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Batch actions matching Buyer & Order with RBAC checks
  const batchActions: BatchAction<ProductionOrder>[] = useMemo(() => {
    const actions: BatchAction<ProductionOrder>[] = [];
    if (canExport) {
      actions.push({
        label: 'Export Selected (PDF/Excel)',
        icon: <FileDown className="w-3.5 h-3.5" />,
        onClick: (selected) => {
          setSelectedOrdersForExport(selected);
          setIsGlobalExportModalOpen(true);
        },
      });
    }
    if (canDelete) {
      actions.push({
        label: 'Delete Selected',
        variant: 'danger',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        onClick: (selected) => {
          setRecordDeleteModal({
            isOpen: true,
            orders: selected,
          });
        },
      });
    }
    if (canEdit) {
      actions.push({
        label: 'Mark as Completed',
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        onClick: (selected) => {
          const selectedIds = new Set(selected.map((s) => s.id));
          const updated = orders.map((o) =>
            selectedIds.has(o.id) ? { ...o, status: 'COMPLETED' as LineStatus } : o
          );
          updateOrders(updated);
          showToast(`Marked ${selected.length} orders as Completed`);
        },
      });
    }
    return actions;
  }, [canExport, canDelete, canEdit, orders]);

  return (
    <div className="space-y-4">
      {/* Toast Notification matching Buyer & Order module */}
      {toastMessage && (
        <div className="fixed top-16 sm:top-5 inset-x-3 sm:inset-x-auto sm:right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER */}
      {subView.type !== 'details' && subView.type !== 'mobile_entry' && (
        <ModuleHeader
          title="Production & Quality"
          activeView={subView.type !== 'none' ? 'list' : viewMode}
          onViewChange={(mode) => {
            setSubView({ type: 'none' });
            setViewMode(mode);
          }}
          customTabs={[
            { id: 'summary', label: 'Summary' },
            { id: 'list', label: 'Production Records', count: orders.length },
            ...(canManage ? [{ id: 'section', label: 'Management', count: managementLinesCount }] : []),
          ]}
          actions={
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsTvAndonOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/90 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shrink-0"
                title="Launch Fullscreen Factory Floor TV / Andon Live Board"
              >
                <Tv className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>TV Andon</span>
              </button>
              {canExport && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrdersForExport([]);
                    setIsGlobalExportModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200/90 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Global Export: Production Floor Register (PDF or Excel)"
                >
                  <FileDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Export</span>
                </button>
              )}
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setSubView({ type: 'mobile_entry' })}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/70 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Mobile Live Floor Entry: Touch-optimized for Handheld Phones"
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Mobile Entry</span>
                </button>
              )}
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setSubView({ type: 'add_record' })}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Record</span>
                </button>
              )}
            </div>
          }
        />
      )}

      {/* RENDER DEDICATED SEPARATE SUB-PAGE IF ACTIVE */}
      {subView.type === 'details' ? (
        <ProductionRecordDetailsPage
          order={subView.order}
          outputLogs={outputLogs}
          onBack={() => setSubView({ type: 'none' })}
          onEdit={(ord) => setSubView({ type: 'edit_record', order: ord })}
          onMobileEdit={(ord) => setSubView({ type: 'mobile_entry', order: ord })}
          onDelete={(ord) => {
            setRecordDeleteModal({ isOpen: true, orders: [ord] });
          }}
          onExport={(ord) => {
            setOrderForSingleExport(ord);
            setIsSingleExportModalOpen(true);
          }}
          onReview={(ord) => setOrderForReview(ord)}
          showToast={showToast}
        />
      ) : subView.type === 'mobile_entry' ? (
        <MobileProductionEntryPage
          orders={orders}
          initialOrder={subView.order}
          onSave={(savedRecord) => {
            handleSaveFullPageRecord(savedRecord);
            setViewMode('list');
            setUnitFilter('ALL');
            setSectionFilter('ALL');
            setBuyerFilter('ALL');
            setStatusFilter('ALL');
            setStartDateFilter('');
            setEndDateFilter('');
            setSubView({ type: 'none' });
          }}
          onBack={() => setSubView({ type: 'none' })}
          showToast={showToast}
        />
      ) : subView.type === 'add_record' || subView.type === 'edit_record' ? (
        <AddProductionRecordPage
          initialOrder={subView.type === 'edit_record' ? subView.order : null}
          onSave={(savedRecord) => {
            handleSaveFullPageRecord(savedRecord);
            setSubView({ type: 'details', order: savedRecord });
          }}
          onCancel={() => setSubView({ type: 'none' })}
          showToast={showToast}
        />
      ) : (
        <>
          {/* TAB 1: SUMMARY (WITH DETAILED 11-METRIC SECTION BREAKDOWN TABLE) */}
          {/* TAB 1: SUMMARY (WITH DATE FILTER TOOLBAR & REAL DATA LINKED FROM RECORDS) */}
          {viewMode === 'summary' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* CLEAN UNIFIED SINGLE-BAR FILTER TOOLBAR (SUMMARY TAB) */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 px-3 py-2 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
                {/* Left Cluster: Segmented Date Control + Clean Inline Floor Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Segmented Date Preset Switcher */}
                  <div
                    role="group"
                    aria-label="Date range presets"
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60"
                  >
                    {[
                      { id: 'ALL', label: 'All' },
                      { id: 'TODAY', label: 'Today' },
                      { id: 'YESTERDAY', label: 'Yesterday' },
                      { id: 'LAST_7_DAYS', label: '7 Days' },
                      { id: 'THIS_MONTH', label: 'Month' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectDatePreset(p.id)}
                        className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${dateRangePreset === p.id
                          ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {/* Subtle Divider */}
                  <span className="hidden xl:block w-px h-5 bg-slate-200 dark:bg-slate-700/80" />

                  {/* Icon-Inside Clean Floor Selectors */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Unit */}
                    <div className="relative">
                      <Building2 className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${unitFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                      <select
                        aria-label="Filter by Unit"
                        value={unitFilter}
                        onChange={(e) => handleUnitFilterChange(e.target.value)}
                        className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[160px] truncate ${unitFilter !== 'ALL'
                          ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                          }`}
                      >
                        <option value="ALL">All Units ({availableUnits.length})</option>
                        {availableUnits.map((u) => (
                          <option key={u.id || u.name} value={u.name}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>

                    {/* Section */}
                    <div className="relative">
                      <Layers className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${sectionFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                      <select
                        aria-label="Filter by Section"
                        value={sectionFilter}
                        onChange={(e) => handleSectionFilterChange(e.target.value)}
                        className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[165px] truncate ${sectionFilter !== 'ALL'
                          ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                          }`}
                      >
                        <option value="ALL">All Sections ({availableSections.length})</option>
                        {availableSections.map((s) => (
                          <option key={s.id || s.name} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>

                    {/* Line */}
                    <div className="relative">
                      <Factory className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${lineFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                      <select
                        aria-label="Filter by Line"
                        value={lineFilter}
                        onChange={(e) => setLineFilter(e.target.value)}
                        className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[165px] truncate ${lineFilter !== 'ALL'
                          ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                          }`}
                      >
                        <option value="ALL">All Lines ({availableLines.length})</option>
                        {availableLines.map((l) => (
                          <option key={l.id || l.lineCode} value={l.name}>
                            {l.lineCode ? `[${l.lineCode}] ${l.name}` : l.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>
                </div>

                {/* Right Cluster: Compact Joined Date Range + Count + Conditional Reset */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="date"
                      aria-label="Start date"
                      value={startDateFilter}
                      onChange={(e) => {
                        setStartDateFilter(e.target.value);
                        setDateRangePreset('CUSTOM');
                      }}
                      className="bg-transparent text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer w-[108px]"
                    />
                    <span className="text-slate-300 dark:text-slate-600">→</span>
                    <input
                      type="date"
                      aria-label="End date"
                      value={endDateFilter}
                      onChange={(e) => {
                        setEndDateFilter(e.target.value);
                        setDateRangePreset('CUSTOM');
                      }}
                      className="bg-transparent text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer w-[108px]"
                    />
                  </div>

                  {(unitFilter !== 'ALL' || sectionFilter !== 'ALL' || lineFilter !== 'ALL' || startDateFilter || endDateFilter || dateRangePreset !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setUnitFilter('ALL');
                        setSectionFilter('ALL');
                        setLineFilter('ALL');
                        handleSelectDatePreset('ALL');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                      title="Reset all filters"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}

                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800 px-2 py-1 rounded-md tabular-nums">
                    {summaryOrders.length} {summaryOrders.length === 1 ? 'record' : 'records'}
                  </span>
                </div>
              </div>

              {/* Stat Cards styled like Buyer & Order Module (Dynamically calculated from filtered records) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <StatCard
                  title="Total Production"
                  value={totalCompleted > 0 ? `${(totalCompleted / 1000).toFixed(1)}k pcs` : '0 pcs'}
                  subtitle={`${completionRate}% of target volume`}
                  icon={CheckCircle2}
                  tone="blue"
                  delta={{ value: `${summaryOrders.length} records`, isPositive: true }}
                />
                <StatCard
                  title="Daily Floor Target"
                  value={totalTarget > 0 ? `${(totalTarget / 1000).toFixed(1)}k pcs` : '0 pcs'}
                  subtitle={`Calculated from shift & hourly target pace`}
                  icon={Layers}
                  tone="indigo"
                  delta={{ value: `${completionRate}% Achieved`, isPositive: completionRate >= 85 }}
                />
                <StatCard
                  title="Floor Efficiency"
                  value={`${avgEfficiency}%`}
                  subtitle="Standard pace: ≥ 80%"
                  icon={TrendingUp}
                  tone="emerald"
                  delta={{ value: parseFloat(avgEfficiency) >= 80 ? 'Target Met' : 'Below Target', isPositive: parseFloat(avgEfficiency) >= 80 }}
                />
                <StatCard
                  title="DHU Rate"
                  value={`${avgDHU}%`}
                  subtitle={`${totalDefects.toLocaleString()} defects / ${totalCheckedQty.toLocaleString()} checked`}
                  icon={AlertCircle}
                  tone={parseFloat(avgDHU) <= 2.0 ? 'purple' : 'rose'}
                />
                <StatCard
                  title="Right First Time"
                  value={`${avgRFT}%`}
                  subtitle="Zero-rework pass rate"
                  icon={ShieldCheck}
                  tone="emerald"
                  delta={{ value: parseFloat(avgRFT) >= 95 ? 'Passed QA' : 'Under Review', isPositive: parseFloat(avgRFT) >= 95 }}
                />
                <StatCard
                  title="Total Rejects"
                  value={`${totalRejects.toLocaleString()} pcs`}
                  subtitle={`${totalRejectRate}% overall scrap`}
                  icon={AlertTriangle}
                  tone="amber"
                />
              </div>

              {/* Section-Wise Production Summary Cards (LIGHT EXECUTIVE THEME) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-200/60">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold tracking-wide text-slate-900 uppercase flex items-center gap-2">
                        Section-Wise Production Summary
                        <span className="text-[10px] normal-case bg-blue-50 text-blue-700 font-bold px-2.5 py-0.5 rounded-full border border-blue-200">
                          {sectionBreakdown.totalAllSectionQty.toLocaleString()} Total Output Pcs
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500">
                        Real-time floor summary across Cutting, Sewing, Finishing, Packing &amp; Other Sections
                        {unitFilter !== 'ALL' && ` • Unit: ${unitFilter}`}
                        {sectionFilter !== 'ALL' && ` • Section: ${sectionFilter}`}
                        {lineFilter !== 'ALL' && ` • Line: ${lineFilter}`}
                      </p>
                    </div>
                  </div>
                  {sectionFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSectionFilter('ALL')}
                      className="text-xs text-blue-600 hover:text-blue-800 underline font-semibold self-start sm:self-auto cursor-pointer"
                    >
                      Clear Section Filter ({sectionFilter})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {/* 1. Cutting Section */}
                  <div
                    onClick={() => setSectionFilter(sectionFilter === 'Cutting' ? 'ALL' : 'Cutting')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${sectionFilter === 'Cutting'
                      ? 'bg-indigo-50/80 border-indigo-400 ring-2 ring-indigo-500/30 shadow-xs'
                      : 'bg-white hover:bg-indigo-50/30 border-slate-200 hover:border-indigo-300 shadow-2xs'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg border border-indigo-100">
                          <Scissors className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Cutting Section</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        {sectionBreakdown.cutting.recordsCount} runs
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">
                      {sectionBreakdown.cutting.qty.toLocaleString()}{' '}
                      <span className="text-xs font-semibold text-slate-400">pcs</span>
                    </div>
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Target:</span>
                        <span className="font-semibold text-slate-800">
                          {sectionBreakdown.cutting.target.toLocaleString()} pcs
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Efficiency:</span>
                        <span className="font-bold text-emerald-600">{sectionBreakdown.cutting.eff}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Scrap/Loss:</span>
                        <span className="font-semibold text-amber-600">
                          {sectionBreakdown.cutting.rejects.toLocaleString()} pcs
                        </span>
                      </div>
                    </div>
                    {/* Share bar */}
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>Floor Share</span>
                        <span className="font-bold text-indigo-600">{sectionBreakdown.cutting.pct}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, sectionBreakdown.cutting.pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Sewing Section */}
                  <div
                    onClick={() => setSectionFilter(sectionFilter === 'Sewing' ? 'ALL' : 'Sewing')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${sectionFilter === 'Sewing'
                      ? 'bg-blue-50/80 border-blue-400 ring-2 ring-blue-500/30 shadow-xs'
                      : 'bg-white hover:bg-blue-50/30 border-slate-200 hover:border-blue-300 shadow-2xs'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg border border-blue-100">
                          <Shirt className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Sewing Section</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        {sectionBreakdown.sewing.recordsCount} runs
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">
                      {sectionBreakdown.sewing.qty.toLocaleString()}{' '}
                      <span className="text-xs font-semibold text-slate-400">pcs</span>
                    </div>
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Target:</span>
                        <span className="font-semibold text-slate-800">
                          {sectionBreakdown.sewing.target.toLocaleString()} pcs
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Efficiency:</span>
                        <span className="font-bold text-emerald-600">{sectionBreakdown.sewing.eff}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">DHU Rate:</span>
                        <span className="font-bold text-purple-600">{sectionBreakdown.sewing.dhu}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Rejects:</span>
                        <span className="font-semibold text-amber-600">
                          {sectionBreakdown.sewing.rejects.toLocaleString()} pcs
                        </span>
                      </div>
                    </div>
                    {/* Share bar */}
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>Floor Share</span>
                        <span className="font-bold text-blue-600">{sectionBreakdown.sewing.pct}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-600 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, sectionBreakdown.sewing.pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3. Finishing Section */}
                  <div
                    onClick={() => setSectionFilter(sectionFilter === 'Finishing' ? 'ALL' : 'Finishing')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${sectionFilter === 'Finishing'
                      ? 'bg-emerald-50/80 border-emerald-400 ring-2 ring-emerald-500/30 shadow-xs'
                      : 'bg-white hover:bg-emerald-50/30 border-slate-200 hover:border-emerald-300 shadow-2xs'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Finishing Section</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        {sectionBreakdown.finishing.recordsCount} runs
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">
                      {sectionBreakdown.finishing.qty.toLocaleString()}{' '}
                      <span className="text-xs font-semibold text-slate-400">pcs</span>
                    </div>
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Target:</span>
                        <span className="font-semibold text-slate-800">
                          {sectionBreakdown.finishing.target.toLocaleString()} pcs
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Efficiency:</span>
                        <span className="font-bold text-emerald-600">{sectionBreakdown.finishing.eff}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Rejects:</span>
                        <span className="font-semibold text-amber-600">
                          {sectionBreakdown.finishing.rejects.toLocaleString()} pcs
                        </span>
                      </div>
                    </div>
                    {/* Share bar */}
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>Floor Share</span>
                        <span className="font-bold text-emerald-600">{sectionBreakdown.finishing.pct}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, sectionBreakdown.finishing.pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4. Packing Section */}
                  <div
                    onClick={() => setSectionFilter(sectionFilter === 'Packing' ? 'ALL' : 'Packing')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${sectionFilter === 'Packing'
                      ? 'bg-amber-50/80 border-amber-400 ring-2 ring-amber-500/30 shadow-xs'
                      : 'bg-white hover:bg-amber-50/30 border-slate-200 hover:border-amber-300 shadow-2xs'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg border border-amber-100">
                          <PackageCheck className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Packing Section</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        {sectionBreakdown.packing.recordsCount} runs
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">
                      {sectionBreakdown.packing.qty.toLocaleString()}{' '}
                      <span className="text-xs font-semibold text-slate-400">pcs</span>
                    </div>
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Target:</span>
                        <span className="font-semibold text-slate-800">
                          {sectionBreakdown.packing.target.toLocaleString()} pcs
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Cartons:</span>
                        <span className="font-bold text-amber-600">
                          {sectionBreakdown.packing.cartons.toLocaleString()} ctn
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Status:</span>
                        <span className="font-semibold text-emerald-600">Ready to Ship</span>
                      </div>
                    </div>
                    {/* Share bar */}
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>Floor Share</span>
                        <span className="font-bold text-amber-600">{sectionBreakdown.packing.pct}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-amber-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, sectionBreakdown.packing.pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 5. Other Sections (Washing, QA, Store) */}
                  <div
                    onClick={() => {
                      if (['Washing', 'Quality', 'QA', 'Other'].includes(sectionFilter)) {
                        setSectionFilter('ALL');
                      } else {
                        setSectionFilter('Washing');
                      }
                    }}
                    className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${['Washing', 'Quality', 'QA', 'Other'].includes(sectionFilter)
                      ? 'bg-purple-50/80 border-purple-400 ring-2 ring-purple-500/30 shadow-xs'
                      : 'bg-white hover:bg-purple-50/30 border-slate-200 hover:border-purple-300 shadow-2xs'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="p-1.5 bg-purple-50 text-purple-600 rounded-lg border border-purple-100">
                          <Droplets className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Other Sections</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        {sectionBreakdown.other.recordsCount} runs
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">
                      {sectionBreakdown.other.qty.toLocaleString()}{' '}
                      <span className="text-xs font-semibold text-slate-400">pcs</span>
                    </div>
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Target:</span>
                        <span className="font-semibold text-slate-800">
                          {sectionBreakdown.other.target.toLocaleString()} pcs
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Scope:</span>
                        <span className="font-semibold text-slate-700">Washing &amp; QA</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Status:</span>
                        <span className="font-semibold text-emerald-600">Active</span>
                      </div>
                    </div>
                    {/* Share bar */}
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>Floor Share</span>
                        <span className="font-bold text-purple-600">{sectionBreakdown.other.pct}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-purple-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, sectionBreakdown.other.pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Statistical Charts: Defect Pareto (80/20), Efficiency vs Target & Floor Quality Matrix */}
              <ProductionQualityCharts
                orders={orders}
                summaryOrders={summaryOrders}
                sectionBreakdown={sectionBreakdown}
                avgEfficiency={avgEfficiency}
                avgDHU={avgDHU}
                avgRFT={avgRFT}
                totalTarget={totalTarget}
                totalCompleted={totalCompleted}
                totalDefects={totalDefects}
                totalRejects={totalRejects}
                totalRejectRate={totalRejectRate}
                onViewRecords={() => setViewMode('list')}
                onSelectSectionFilter={(sec) => setSectionFilter(sec)}
              />
            </div>
          )}

          {/* TAB 2: PRODUCTION & QUALITY RECORDS (WITH UNIFIED SEARCH, FILTER DROPDOWNS & TABLE BUTTONS) */}
          {viewMode === 'list' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* CLEAN UNIFIED FILTER & DATE RANGE TOOLBAR (RECORDS TAB) */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs px-3 py-2.5 space-y-2">
                {/* Row 1: Segmented Date Control + Joined Date Range + Count */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Date range presets"
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60"
                  >
                    {[
                      { id: 'ALL', label: 'All' },
                      { id: 'TODAY', label: 'Today' },
                      { id: 'YESTERDAY', label: 'Yesterday' },
                      { id: 'LAST_7_DAYS', label: '7 Days' },
                      { id: 'THIS_MONTH', label: 'Month' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectDatePreset(p.id)}
                        className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${dateRangePreset === p.id
                          ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-500">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="date"
                        aria-label="Start date"
                        value={startDateFilter}
                        onChange={(e) => {
                          setStartDateFilter(e.target.value);
                          setDateRangePreset('CUSTOM');
                        }}
                        className="bg-transparent text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer w-[108px]"
                      />
                      <span className="text-slate-300 dark:text-slate-600">→</span>
                      <input
                        type="date"
                        aria-label="End date"
                        value={endDateFilter}
                        onChange={(e) => {
                          setEndDateFilter(e.target.value);
                          setDateRangePreset('CUSTOM');
                        }}
                        className="bg-transparent text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer w-[108px]"
                      />
                    </div>

                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800 px-2 py-1 rounded-md tabular-nums">
                      {filteredOrders.length} {filteredOrders.length === 1 ? 'record' : 'records'}
                    </span>
                  </div>
                </div>

                {/* Row 2: Clean Icon-Inside Dropdown Filters */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  {/* Unit */}
                  <div className="relative">
                    <Building2 className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${unitFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                    <select
                      aria-label="Filter by Unit"
                      value={unitFilter}
                      onChange={(e) => handleUnitFilterChange(e.target.value)}
                      className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[155px] truncate ${unitFilter !== 'ALL'
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                        }`}
                    >
                      <option value="ALL">All Units ({availableUnits.length})</option>
                      {availableUnits.map((u) => (
                        <option key={u.id || u.name} value={u.name}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>

                  {/* Floor */}
                  <div className="relative">
                    <Layers className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${floorFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                    <select
                      aria-label="Filter by Floor"
                      value={floorFilter}
                      onChange={(e) => handleFloorFilterChange(e.target.value)}
                      className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[155px] truncate ${floorFilter !== 'ALL'
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                        }`}
                    >
                      <option value="ALL">All Floors ({availableFloors.length})</option>
                      {availableFloors.map((fl) => (
                        <option key={fl.id || fl.name} value={fl.name}>
                          {fl.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>

                  {/* Section */}
                  <div className="relative">
                    <Filter className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${sectionFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                    <select
                      aria-label="Filter by Section"
                      value={sectionFilter}
                      onChange={(e) => handleSectionFilterChange(e.target.value)}
                      className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[155px] truncate ${sectionFilter !== 'ALL'
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                        }`}
                    >
                      <option value="ALL">All Sections ({availableSections.length})</option>
                      {availableSections.map((s) => (
                        <option key={s.id || s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>

                  {/* Line */}
                  <div className="relative">
                    <Factory className={`w-3.5 h-3.5 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${lineFilter !== 'ALL' ? 'text-blue-600' : 'text-slate-400'}`} />
                    <select
                      aria-label="Filter by Line"
                      value={lineFilter}
                      onChange={(e) => setLineFilter(e.target.value)}
                      className={`appearance-none pl-7 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[155px] truncate ${lineFilter !== 'ALL'
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                        }`}
                    >
                      <option value="ALL">All Lines ({availableLines.length})</option>
                      {availableLines.map((l) => (
                        <option key={l.id || l.lineCode} value={l.name}>
                          {l.lineCode ? `[${l.lineCode}] ${l.name}` : l.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>

                  {/* Buyer */}
                  <div className="relative">
                    <select
                      aria-label="Filter by Buyer"
                      value={buyerFilter}
                      onChange={(e) => setBuyerFilter(e.target.value)}
                      className={`appearance-none pl-2.5 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer max-w-[150px] truncate ${buyerFilter !== 'ALL'
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                        }`}
                    >
                      <option value="ALL">All Buyers ({uniqueBuyers.length})</option>
                      {uniqueBuyers.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>

                  {/* Status */}
                  <div className="relative">
                    <select
                      aria-label="Filter by Status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className={`appearance-none pl-2.5 pr-6 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer ${statusFilter !== 'ALL'
                        ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70'
                        }`}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="RUNNING">Running</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="PAUSED">Paused</option>
                    </select>
                    <ChevronDown className="w-3 h-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>

                  {(unitFilter !== 'ALL' || floorFilter !== 'ALL' || sectionFilter !== 'ALL' || lineFilter !== 'ALL' || buyerFilter !== 'ALL' || statusFilter !== 'ALL' || startDateFilter || endDateFilter || dateRangePreset !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setUnitFilter('ALL');
                        setFloorFilter('ALL');
                        setSectionFilter('ALL');
                        setLineFilter('ALL');
                        setBuyerFilter('ALL');
                        setStatusFilter('ALL');
                        handleSelectDatePreset('ALL');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              <DataTable
                hideExport
                id="production-quality-records-table"
                emptyTitle="No production & quality records yet"
                emptyMessage="Create a sewing line production batch or hourly floor QC record to track line efficiency and DHU."
                emptyActionLabel={canCreate ? 'Create First Production Record' : undefined}
                onEmptyAction={canCreate ? () => setSubView({ type: 'add_record' }) : undefined}
                data={filteredOrders}
                columns={columns}
                searchPlaceholder="Search order, style, buyer, section, unit..."
                searchableKeys={[
                  'orderNumber',
                  'buyer',
                  'styleName',
                  'styleNumber',
                  'recordDate',
                  'shift',
                  'qualityInspector',
                  'unit',
                  'section',
                  'sewingLine',
                  'lineId',
                  'status',
                ]}
                primaryAction={undefined}
                moduleKey="production"
                onExport={
                  canExport
                    ? (exportItems) => {
                      setSelectedOrdersForExport(exportItems.length < orders.length ? exportItems : []);
                      setIsGlobalExportModalOpen(true);
                    }
                    : undefined
                }
                batchActions={batchActions}
              />
            </div>
          )}

          {/* TAB 3: MANAGEMENT (UNITS, SECTIONS & PRODUCTION LINES WITH ASSIGNED ROLES) */}
          {viewMode === 'section' && canManage && (
            <ProductionManagementView showToast={showToast} />
          )}
        </>
      )}

      {/* Add / Edit Production Order Modal */}
      <AddProductionOrderModal
        isOpen={isAddOrderOpen}
        onClose={() => {
          setIsAddOrderOpen(false);
          setRecordToEdit(null);
        }}
        onSave={handleSaveOrder}
        orderToEdit={recordToEdit}
      />

      {/* Log Output Modal */}
      <LogOutputModal
        isOpen={isLogOutputOpen}
        onClose={() => setIsLogOutputOpen(false)}
        orders={logTargetOrderId ? orders.filter((o) => o.id === logTargetOrderId) : orders}
        onSave={handleSaveOutputLog}
      />

      {/* Fullscreen Factory Floor TV / Andon Live Display Mode */}
      {isTvAndonOpen && (
        <FloorTvAndonMode
          orders={orders}
          onOrdersSynced={(fresh) => {
            setOrders(fresh);
            onUpdateOrders?.(fresh);
          }}
          onClose={() => setIsTvAndonOpen(false)}
        />
      )}

      {/* Delete Confirmation Modal styled like Buyer & Order */}
      {recordDeleteModal && (
        <DeleteConfirmationModal
          isOpen={recordDeleteModal.isOpen}
          title="Confirm Delete Production Record"
          itemTypeLabel="production record"
          items={recordDeleteModal.orders.map((o) => ({
            id: o.id,
            title: `${o.orderNumber} — ${o.styleName}`,
            subtitle: `${o.buyer} • ${o.unit || 'Unit 01'} • ${o.section || o.sewingLine}`,
            value: `${o.completedQuantity.toLocaleString()} pcs produced`,
          }))}
          onConfirm={confirmDeleteRecords}
          onCancel={() => setRecordDeleteModal(null)}
        />
      )}

      {/* Global Export Modal: PDF or Excel */}
      <ProductionExportModal
        isOpen={isGlobalExportModalOpen}
        onClose={() => {
          setIsGlobalExportModalOpen(false);
          setSelectedOrdersForExport([]);
        }}
        allOrders={orders}
        selectedOrders={selectedOrdersForExport}
      />

      {/* Individual Record Export Modal: PDF or Excel */}
      <ProductionSingleExportModal
        isOpen={isSingleExportModalOpen}
        onClose={() => {
          setIsSingleExportModalOpen(false);
          setOrderForSingleExport(null);
        }}
        order={orderForSingleExport}
      />

      {/* Production & Quality Review Modal */}
      <ProductionReviewModal
        isOpen={Boolean(orderForReview)}
        onClose={() => setOrderForReview(null)}
        order={orderForReview}
        onSaveReview={handleSaveReview}
      />
    </div>
  );
}
