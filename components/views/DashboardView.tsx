'use client';

import { DashboardOnboardingChecklist } from './DashboardOnboardingChecklist';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar,
  Download,
  Search,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  BarChart2,
  Factory,
  PackageCheck,
  Shirt,
  Activity,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Boxes,
  Wrench,
  FileText,
  Layers,
} from 'lucide-react';
import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  ReceiveRecord,
  AuditLog,
} from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import { INITIAL_PRODUCTION_ORDERS } from '@/lib/db/mock-data';
import { useLiveSync } from '@/hooks/use-live-sync';
import { useModulePermission } from '@/hooks/use-module-permission';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { AUDIT_LOGS_UPDATED_EVENT } from '@/lib/services/audit-trail-service';
import {
  isSewingSectionRecord,
  isFinishingSectionRecord,
  calculateRecordCheckedQty,
  calculateRecordTargetQty,
  getProductionRecords,
} from '@/lib/db/production-records-store';

export type TimeRangeOption =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'year'
  | 'custom';

interface DashboardViewProps {
  inventory: InventoryItem[];
  inspections: InspectionRecord[];
  productionOrders: ProductionOrder[];
  orders?: BuyerOrder[];
  receiveRecords?: ReceiveRecord[];
  onNavigateTab: (tab: any) => void;
  onOpenNewInspection: () => void;
  onOpenStockAdjust?: (item: InventoryItem) => void;
  onUpdateOrders?: (orders: BuyerOrder[]) => void;
  onUpdateProductionOrders?: (orders: ProductionOrder[]) => void;
}

function formatRelativeTime(dateInput: string | number | Date | undefined): string {
  if (!dateInput) return 'Just now';
  const timestamp = new Date(dateInput).getTime();
  if (isNaN(timestamp)) return 'Recently';

  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSeconds < 0 || diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths}mo ago`;
}

function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isOrderInDateRange(order: BuyerOrder, startDate: string, endDate: string): boolean {
  if (!startDate && !endDate) return true;

  const created = (order as any).createdAt ? (order as any).createdAt.split('T')[0] : '';
  const ship = order.shipDate ? order.shipDate.split('T')[0] : '';
  const cut = order.cuttingStartDate ? order.cuttingStartDate.split('T')[0] : '';

  // 1. Check created date
  if (created && (!startDate || created >= startDate) && (!endDate || created <= endDate)) {
    return true;
  }

  // 2. Check delivery / ship date
  if (ship && (!startDate || ship >= startDate) && (!endDate || ship <= endDate)) {
    return true;
  }

  // 3. Check active manufacturing window (between cutting start and ship date)
  const windowStart = cut || created;
  const windowEnd = ship;
  if (windowStart && windowEnd) {
    const overlaps = (!endDate || windowStart <= endDate) && (!startDate || windowEnd >= startDate);
    if (overlaps) return true;
  }

  // 4. Single date fallback
  const single = cut || ship || created;
  if (single) {
    if (startDate && single < startDate) return false;
    if (endDate && single > endDate) return false;
    return true;
  }

  return true;
}

function isProductionOrderInDateRange(po: ProductionOrder, startDate: string, endDate: string): boolean {
  if (!startDate && !endDate) return true;
  const d = po.recordDate
    ? po.recordDate.split('T')[0]
    : po.createdAt
    ? po.createdAt.split('T')[0]
    : po.dueDate
    ? po.dueDate.split('T')[0]
    : '';
  if (!d) return false;
  if (startDate && d < startDate) return false;
  if (endDate && d > endDate) return false;
  return true;
}

function isInspectionInDateRange(rec: InspectionRecord, startDate: string, endDate: string): boolean {
  if (!startDate && !endDate) return true;
  const d1 = (rec as any).inspectionDate ? (rec as any).inspectionDate.split('T')[0] : '';
  const d2 = rec.createdAt ? rec.createdAt.split('T')[0] : '';
  const match1 = d1 && (!startDate || d1 >= startDate) && (!endDate || d1 <= endDate);
  const match2 = d2 && (!startDate || d2 >= startDate) && (!endDate || d2 <= endDate);
  return Boolean(match1 || match2);
}

function resolveAuditActivityMeta(log: AuditLog): {
  moduleKey: string;
  label: string;
  tabId: string;
  icon: any;
  iconColor: string;
  badgeColor: string;
} {
  const haystack = `${log.entity || ''} ${log.moduleName || ''} ${log.action || ''}`.toLowerCase();

  if (haystack.includes('inspection') || haystack.includes('qms_')) {
    const isFail = (log.details || '').toLowerCase().includes('fail');
    return {
      moduleKey: 'inspections',
      label: 'QA Inspection',
      tabId: 'inspections',
      icon: isFail ? AlertTriangle : CheckCircle2,
      iconColor: isFail
        ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400'
        : 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      badgeColor: isFail
        ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
    };
  }
  if (haystack.includes('production') || haystack.includes('sewing') || haystack.includes('finishing') || haystack.includes('cutting')) {
    return {
      moduleKey: 'production',
      label: 'Production',
      tabId: 'production',
      icon: Activity,
      iconColor: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400',
      badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300',
    };
  }
  if (haystack.includes('buyer') || haystack.includes('erp_buyers_list')) {
    return {
      moduleKey: 'buyer_order',
      label: 'Buyer & Orders',
      tabId: 'buyer_order',
      icon: Shirt,
      iconColor: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300',
    };
  }
  if (haystack.includes('inventory') || haystack.includes('stock') || haystack.includes('receive') || haystack.includes('issue') || haystack.includes('grade')) {
    return {
      moduleKey: 'inventory',
      label: 'Inventory & Stores',
      tabId: 'inventory',
      icon: Boxes,
      iconColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
    };
  }
  if (haystack.includes('incoming_qc') || haystack.includes('incoming')) {
    return {
      moduleKey: 'incoming_qc',
      label: 'Incoming QC',
      tabId: 'incoming_qc',
      icon: PackageCheck,
      iconColor: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 dark:text-cyan-400',
      badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300',
    };
  }
  if (haystack.includes('machine') || haystack.includes('maintenance') || haystack.includes('breakdown')) {
    return {
      moduleKey: 'machine_maintenance',
      label: 'Machine Maint.',
      tabId: 'machine_maintenance',
      icon: Wrench,
      iconColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300',
    };
  }
  if (haystack.includes('capa')) {
    return {
      moduleKey: 'capa',
      label: 'CAPA & 8D',
      tabId: 'capa',
      icon: ShieldCheck,
      iconColor: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400',
      badgeColor: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
    };
  }
  if (haystack.includes('complaint')) {
    return {
      moduleKey: 'customer_complaint',
      label: 'Complaints',
      tabId: 'customer_complaint',
      icon: AlertTriangle,
      iconColor: 'text-orange-600 bg-orange-50 dark:bg-orange-950/60 dark:text-orange-400',
      badgeColor: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300',
    };
  }
  if (haystack.includes('testing') || haystack.includes('lab')) {
    return {
      moduleKey: 'testing',
      label: 'Lab Testing',
      tabId: 'testing',
      icon: Sparkles,
      iconColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400',
      badgeColor: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300',
    };
  }
  if (haystack.includes('calibration')) {
    return {
      moduleKey: 'calibration',
      label: 'Calibration',
      tabId: 'calibration',
      icon: BarChart2,
      iconColor: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400',
      badgeColor: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300',
    };
  }
  if (haystack.includes('audit_records') || haystack.includes('quality_audit') || haystack === 'audit' || haystack.startsWith('audit ')) {
    return {
      moduleKey: 'audit',
      label: 'Quality Audits',
      tabId: 'audit',
      icon: ShieldCheck,
      iconColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300',
    };
  }
  if (haystack.includes('root_cause')) {
    return {
      moduleKey: 'root_cause',
      label: 'Root Cause',
      tabId: 'root_cause',
      icon: Layers,
      iconColor: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400',
      badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300',
    };
  }
  if (haystack.includes('risk') || haystack.includes('fmea')) {
    return {
      moduleKey: 'risk_assessment',
      label: 'Risk / FMEA',
      tabId: 'risk_assessment',
      icon: AlertTriangle,
      iconColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
    };
  }
  if (haystack.includes('traceability')) {
    return {
      moduleKey: 'traceability',
      label: 'Traceability',
      tabId: 'traceability',
      icon: Layers,
      iconColor: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 dark:text-cyan-400',
      badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300',
    };
  }
  if (haystack.includes('defect')) {
    return {
      moduleKey: 'defects_library',
      label: 'Defect Library',
      tabId: 'defects_library',
      icon: AlertTriangle,
      iconColor: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400',
      badgeColor: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
    };
  }
  if (haystack.includes('kpi')) {
    return {
      moduleKey: 'kpi_management',
      label: 'KPI Metrics',
      tabId: 'kpi_management',
      icon: BarChart2,
      iconColor: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300',
    };
  }
  if (haystack.includes('goal')) {
    return {
      moduleKey: 'quality_goals',
      label: 'Quality Goals',
      tabId: 'quality_goals',
      icon: CheckCircle2,
      iconColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
    };
  }
  if (haystack.includes('ppm')) {
    return {
      moduleKey: 'ppm_meeting',
      label: 'PPM Meeting',
      tabId: 'ppm_meeting',
      icon: Factory,
      iconColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300',
    };
  }
  if (haystack.includes('sub_supplier') || haystack.includes('supplier')) {
    return {
      moduleKey: 'sub_supplier',
      label: 'Sub-Suppliers',
      tabId: 'sub_supplier',
      icon: Boxes,
      iconColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400',
      badgeColor: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300',
    };
  }
  if (haystack.includes('certificate')) {
    return {
      moduleKey: 'certificate',
      label: 'Certificates',
      tabId: 'certificate',
      icon: ShieldCheck,
      iconColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
    };
  }
  if (haystack.includes('document')) {
    return {
      moduleKey: 'document_control',
      label: 'Documents',
      tabId: 'document_control',
      icon: FileText,
      iconColor: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300',
    };
  }
  if (haystack.includes('sop')) {
    return {
      moduleKey: 'sop_management',
      label: 'SOP Mgmt',
      tabId: 'sop_management',
      icon: FileText,
      iconColor: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300',
    };
  }
  if (haystack.includes('quality_manual')) {
    return {
      moduleKey: 'quality_manual',
      label: 'Quality Manual',
      tabId: 'quality_manual',
      icon: FileText,
      iconColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300',
    };
  }
  if (haystack.includes('procedure')) {
    return {
      moduleKey: 'procedure',
      label: 'Procedures',
      tabId: 'procedure',
      icon: FileText,
      iconColor: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400',
      badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300',
    };
  }
  if (haystack.includes('process_flow')) {
    return {
      moduleKey: 'process_flow',
      label: 'Process Flow',
      tabId: 'process_flow',
      icon: Layers,
      iconColor: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 dark:text-cyan-400',
      badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300',
    };
  }
  if (haystack.includes('training')) {
    return {
      moduleKey: 'training',
      label: 'Training',
      tabId: 'training',
      icon: Sparkles,
      iconColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
    };
  }
  if (haystack.includes('meeting')) {
    return {
      moduleKey: 'meeting_minutes',
      label: 'Meetings',
      tabId: 'meeting_minutes',
      icon: FileText,
      iconColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300',
    };
  }
  if (haystack.includes('event')) {
    return {
      moduleKey: 'events',
      label: 'Factory Events',
      tabId: 'events',
      icon: Calendar,
      iconColor: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300',
    };
  }
  if (haystack.includes('communication')) {
    return {
      moduleKey: 'communication',
      label: 'Comms Portal',
      tabId: 'communication',
      icon: Sparkles,
      iconColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400',
      badgeColor: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300',
    };
  }
  if (haystack.includes('organogram')) {
    return {
      moduleKey: 'organogram',
      label: 'Organogram',
      tabId: 'organogram',
      icon: Layers,
      iconColor: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300',
    };
  }
  if (haystack.includes('job_description')) {
    return {
      moduleKey: 'job_description',
      label: 'Job Desc.',
      tabId: 'job_description',
      icon: FileText,
      iconColor: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300',
    };
  }
  if (haystack.includes('texpedia')) {
    return {
      moduleKey: 'texpedia',
      label: 'Texpedia',
      tabId: 'texpedia',
      icon: Sparkles,
      iconColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
    };
  }
  return {
    moduleKey: 'settings',
    label: log.moduleName || log.entity || 'System',
    tabId: 'settings',
    icon: Clock,
    iconColor: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300',
  };
}

export function DashboardView({
  inventory,
  inspections,
  productionOrders,
  orders = [],
  receiveRecords = [],
  onNavigateTab,
  onOpenNewInspection,
  onOpenStockAdjust,
  onUpdateOrders,
  onUpdateProductionOrders,
}: DashboardViewProps) {
  const { canExport } = useModulePermission('dashboard');
  const { can, user } = useErpAuth();
  const isSuperAdmin = Boolean(
    user?.isSuperAdmin ||
      user?.role === 'Super Admin' ||
      user?.role === 'ADMIN' ||
      (user?.role as string) === 'super_admin'
  );
  const canViewBuyerOrders = can('buyer_order', 'view');
  const canViewProduction = can('production', 'view');
  const canViewInspections = can('inspections', 'view');
  const canViewDefects = can('defects_library', 'view');
  const canViewCapa = can('capa', 'view');
  const canViewAudit = can('audit', 'view');
  const { status, activeUsers } = useLiveSync();

  // Live running real-time clock ticker (updates every second)
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Time Range Selection State with dynamic defaults
  const [timeRange, setTimeRange] = useState<TimeRangeOption>('all');
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return formatDateISO(d);
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    return formatDateISO(new Date());
  });
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Search & pagination for Orders
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderPage, setOrderPage] = useState(1);

  // Derive precise ISO date boundaries for the selected time range
  const activeDateBounds = useMemo(() => {
    const now = currentTime;
    const todayStr = formatDateISO(now);

    switch (timeRange) {
      case 'today':
        return { startDate: todayStr, endDate: todayStr };
      case 'yesterday': {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        const yStr = formatDateISO(y);
        return { startDate: yStr, endDate: yStr };
      }
      case 'week': {
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay() || 7;
        startOfWeek.setDate(startOfWeek.getDate() - day + 1);
        return { startDate: formatDateISO(startOfWeek), endDate: todayStr };
      }
      case 'month': {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        return { startDate: formatDateISO(startOfMonth), endDate: todayStr };
      }
      case 'year': {
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        return { startDate: formatDateISO(startOfYear), endDate: todayStr };
      }
      case 'custom':
        return {
          startDate: customStartDate || '1970-01-01',
          endDate: customEndDate || '2099-12-31',
        };
      case 'all':
      default:
        return { startDate: '', endDate: '' };
    }
  }, [timeRange, currentTime, customStartDate, customEndDate]);

  // Dynamic label text for active time range based on real Date()
  const timeRangeLabel = useMemo(() => {
    const now = currentTime;
    switch (timeRange) {
      case 'all':
        return `All Time • Cumulative ERP Data`;
      case 'today':
        return `Today • ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      case 'yesterday': {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        return `Yesterday • ${y.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      }
      case 'week': {
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay() || 7;
        startOfWeek.setDate(startOfWeek.getDate() - day + 1);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        return `This Week • ${startOfWeek.getDate()}-${endOfWeek.getDate()} ${endOfWeek.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
      }
      case 'month':
        return `This Month • ${now.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
      case 'year':
        return `This Year • Fiscal ${now.getFullYear()}`;
      case 'custom':
        return `Custom • ${customStartDate} to ${customEndDate}`;
    }
  }, [timeRange, currentTime, customStartDate, customEndDate]);

  // Real-time local state synchronized from props AND storage / events
  const [liveOrders, setLiveOrders] = useState<BuyerOrder[]>(orders);
  const [liveProductionOrders, setLiveProductionOrders] = useState<ProductionOrder[]>(() => {
    if (Array.isArray(productionOrders)) return productionOrders;
    return getProductionRecords();
  });
  const [liveInspections, setLiveInspections] = useState<InspectionRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') return [];
        const raw = localStorage.getItem('erp_inspections_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return Array.isArray(inspections) ? inspections : [];
  });
  const [liveAuditLogs, setLiveAuditLogs] = useState<AuditLog[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') return [];
        const raw = localStorage.getItem('erp_universal_audit_logs_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });

  useEffect(() => {
    if (orders) setLiveOrders(orders);
  }, [orders]);

  useEffect(() => {
    if (Array.isArray(productionOrders)) {
      setLiveProductionOrders(productionOrders);
    }
  }, [productionOrders]);

  useEffect(() => {
    if (Array.isArray(inspections)) {
      setLiveInspections(inspections);
    }
  }, [inspections]);

  // Cross-module real-time event listeners + live backend audit feed sync
  useEffect(() => {
    let isMounted = true;
    let auditFetchTimer: ReturnType<typeof setTimeout> | null = null;

    const fetchServerAuditLogs = async () => {
      try {
        if (typeof window === 'undefined') return;
        if (localStorage.getItem('erp_zero_state') === 'true') {
          if (isMounted) setLiveAuditLogs([]);
          return;
        }
        const token = localStorage.getItem('erp_token');
        const res = await fetch('/api/audit-logs?limit=45', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) return;
        const body = await res.json();
        if (isMounted && Array.isArray(body.logs)) {
          setLiveAuditLogs(body.logs);
          try {
            localStorage.setItem('erp_universal_audit_logs_v1', JSON.stringify(body.logs.slice(0, 200)));
          } catch {}
        }
      } catch {}
    };

    const scheduleAuditFetch = (delayMs = 350) => {
      if (auditFetchTimer) clearTimeout(auditFetchTimer);
      auditFetchTimer = setTimeout(() => {
        fetchServerAuditLogs();
      }, delayMs);
    };

    const syncLocalAuditLogs = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setLiveAuditLogs([]);
          return;
        }
        const raw = localStorage.getItem('erp_universal_audit_logs_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setLiveAuditLogs(parsed);
          }
        }
      } catch {}
    };

    const syncOrders = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setLiveOrders([]);
          return;
        }
        const raw = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setLiveOrders(parsed);
            return;
          }
        }
        setLiveOrders([]);
      } catch {
        setLiveOrders([]);
      }
    };

    const syncProduction = () => {
      try {
        const live = getProductionRecords();
        if (Array.isArray(live)) {
          setLiveProductionOrders(live);
        }
      } catch {}
    };

    const syncInspections = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setLiveInspections([]);
          return;
        }
        const raw = localStorage.getItem('erp_inspections_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setLiveInspections(parsed);
            return;
          }
        }
        setLiveInspections([]);
      } catch {}
    };

    const handleSystemResetBlank = () => {
      setLiveOrders([]);
      setLiveProductionOrders([]);
      setLiveInspections([]);
      setLiveAuditLogs([]);
    };

    const handleAuditLogsUpdated = () => {
      syncLocalAuditLogs();
      scheduleAuditFetch(450);
    };

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key.includes('buyer_orders')) syncOrders();
      if (!e.key || e.key.includes('production')) syncProduction();
      if (!e.key || e.key.includes('inspection')) syncInspections();
      if (!e.key || e.key.includes('audit_logs')) syncLocalAuditLogs();
    };

    const handleReconnectOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      scheduleAuditFetch(150);
    };

    fetchServerAuditLogs();

    window.addEventListener('erp_buyer_orders_updated', syncOrders);
    window.addEventListener('erp_production_records_updated', syncProduction);
    window.addEventListener('erp_production_orders_updated', syncProduction);
    window.addEventListener('erp_sewing_track_updated', syncProduction);
    window.addEventListener('erp_production_defects_updated', syncProduction);
    window.addEventListener('erp_inspection_records_updated', syncInspections);
    window.addEventListener('erp_inspections_updated', syncInspections);
    window.addEventListener('erp_wip_records_updated', syncOrders);
    window.addEventListener(AUDIT_LOGS_UPDATED_EVENT, handleAuditLogsUpdated);
    window.addEventListener('erp_live_reconnected', handleReconnectOrVisible);
    document.addEventListener('visibilitychange', handleReconnectOrVisible);
    window.addEventListener('erp_system_reset_blank', handleSystemResetBlank);
    window.addEventListener('storage', handleStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel('garments_erp_sync');
        bc.onmessage = (ev) => {
          const t = ev.data?.type;
          if (t === 'PRODUCTION_RECORDS_UPDATED') {
            syncProduction();
            scheduleAuditFetch(400);
          } else if (t === 'BUYER_ORDERS_UPDATED') {
            syncOrders();
            scheduleAuditFetch(400);
          } else if (t === 'INSPECTIONS_UPDATED') {
            syncInspections();
            scheduleAuditFetch(400);
          } else if (t === 'MODULE_DATA_UPDATED' || t === 'AUDIT_LOG_ADDED') {
            syncLocalAuditLogs();
            scheduleAuditFetch(400);
          }
        };
      } catch {}
    }

    return () => {
      isMounted = false;
      if (auditFetchTimer) clearTimeout(auditFetchTimer);
      window.removeEventListener('erp_buyer_orders_updated', syncOrders);
      window.removeEventListener('erp_production_records_updated', syncProduction);
      window.removeEventListener('erp_production_orders_updated', syncProduction);
      window.removeEventListener('erp_sewing_track_updated', syncProduction);
      window.removeEventListener('erp_production_defects_updated', syncProduction);
      window.removeEventListener('erp_inspection_records_updated', syncInspections);
      window.removeEventListener('erp_inspections_updated', syncInspections);
      window.removeEventListener('erp_wip_records_updated', syncOrders);
      window.removeEventListener(AUDIT_LOGS_UPDATED_EVENT, handleAuditLogsUpdated);
      window.removeEventListener('erp_live_reconnected', handleReconnectOrVisible);
      document.removeEventListener('visibilitychange', handleReconnectOrVisible);
      window.removeEventListener('erp_system_reset_blank', handleSystemResetBlank);
      window.removeEventListener('storage', handleStorage);
      if (bc) bc.close();
    };
  }, []);

  // ==========================================
  // REAL-TIME DATE FILTERED DATASETS
  // ==========================================
  const normalizedProductionOrders = useMemo(() => {
    const todayStr = formatDateISO(currentTime);
    return liveProductionOrders
      .filter((po) => !po.id.startsWith('po-rec-'))
      .map((po) => {
        const rawDate = po.recordDate && po.recordDate.trim() !== '' ? po.recordDate : '';
        const recordDate = rawDate ? rawDate.split('T')[0] : (po.createdAt ? po.createdAt.split('T')[0] : todayStr);

        return {
          ...po,
          orderNumber: po.orderNumber,
          buyer: po.buyer,
          styleName: po.styleName,
          styleNumber: po.styleNumber,
          unit: po.unit,
          section: po.section || 'Sewing Floor',
          sewingLine: po.sewingLine || 'Sewing Line 01 (Knit Tops)',
          lineId: po.lineId || 'Line 01',
          recordDate,
          hourlyReports: po.hourlyReports && po.hourlyReports.length > 0 ? po.hourlyReports : [],
          top3Defects: po.top3Defects && po.top3Defects.length > 0 ? po.top3Defects : [],
        };
      });
  }, [liveProductionOrders, currentTime]);

  const dateFilteredProductionOrders = useMemo(() => {
    const { startDate, endDate } = activeDateBounds;
    if (!startDate && !endDate) return normalizedProductionOrders;
    return normalizedProductionOrders.filter((po) => isProductionOrderInDateRange(po, startDate, endDate));
  }, [normalizedProductionOrders, activeDateBounds]);

  const dateFilteredInspections = useMemo(() => {
    const { startDate, endDate } = activeDateBounds;
    if (!startDate && !endDate) return liveInspections;
    return liveInspections.filter((rec) => isInspectionInDateRange(rec, startDate, endDate));
  }, [liveInspections, activeDateBounds]);

  const dateFilteredOrders = useMemo(() => {
    const { startDate, endDate } = activeDateBounds;
    if (!startDate && !endDate) return liveOrders;

    // Active floor orders in this date range
    const activeProdOrderNumbers = new Set(
      dateFilteredProductionOrders.map((po) => (po.orderNumber || '').trim().toLowerCase())
    );
    // Active quality audit orders in this date range
    const activeInspOrderNumbers = new Set<string>();
    dateFilteredInspections.forEach((insp) => {
      if (insp.orderNumber) {
        insp.orderNumber.split(',').forEach((p) => {
          const cp = p.trim().toLowerCase();
          if (cp) activeInspOrderNumbers.add(cp);
        });
      }
      (insp.poNumbers || []).forEach((p) => {
        const cp = p.trim().toLowerCase();
        if (cp) activeInspOrderNumbers.add(cp);
      });
      (insp.combinedOrders || []).forEach((c) => {
        const cp = (c.poNumber || '').trim().toLowerCase();
        if (cp) activeInspOrderNumbers.add(cp);
      });
    });

    return liveOrders.filter((o) => {
      const oNum = (o.orderNumber || '').trim().toLowerCase();
      // 1. Direct active floor production in this period (Sync from Production)
      if (activeProdOrderNumbers.has(oNum)) return true;
      // 2. Direct quality audit in this period (Sync from Quality)
      if (activeInspOrderNumbers.has(oNum)) return true;
      // 3. Created/placed in this period
      const created = (o as any).createdAt ? (o as any).createdAt.split('T')[0] : '';
      if (created && (!startDate || created >= startDate) && (!endDate || created <= endDate)) return true;
      // 4. Ship/delivery due date in this period
      const ship = o.shipDate ? o.shipDate.split('T')[0] : '';
      if (ship && (!startDate || ship >= startDate) && (!endDate || ship <= endDate)) return true;

      // 5. For multi-day date ranges (e.g. week, month, year) with no specific floor record, check overlap
      const isMultiDayRange = startDate && endDate && startDate !== endDate;
      if (isMultiDayRange) {
        const cut = o.cuttingStartDate ? o.cuttingStartDate.split('T')[0] : '';
        const windowStart = cut || created;
        const windowEnd = ship;
        if (windowStart && windowEnd) {
          const overlaps = (!endDate || windowStart <= endDate) && (!startDate || windowEnd >= startDate);
          if (overlaps) return true;
        }
      }

      return false;
    });
  }, [liveOrders, dateFilteredProductionOrders, dateFilteredInspections, activeDateBounds]);

  // ==========================================
  // METRIC 1: Total Order Quantity (Sync from Order Module with Real Date Filter)
  // ==========================================
  const orderMetrics = useMemo(() => {
    const rawTotalQty = dateFilteredOrders.reduce((sum, o) => sum + (Number(o.orderQuantity) || 0), 0);
    const rawTotalValue = dateFilteredOrders.reduce(
      (sum, o) => sum + (Number(o.orderQuantity) || 0) * (Number(o.fobPrice) || 0),
      0
    );
    const totalQty = Math.round(rawTotalQty);
    const totalValueUSD = Math.round(rawTotalValue);
    const activeOrdersCount = dateFilteredOrders.filter((o) => o.status !== 'SHIPPED').length;
    const stylesCount = new Set(dateFilteredOrders.map((o) => o.styleNumber)).size;

    return {
      totalQty,
      totalValueUSD,
      activeOrdersCount,
      stylesCount,
    };
  }, [dateFilteredOrders]);

  // ==========================================
  // METRIC 2: Total Sewing Quantity with DHU & Reject (Sync from Production Module)
  // ==========================================
  const sewingMetrics = useMemo(() => {
    const sewingLines = dateFilteredProductionOrders.filter((po) => isSewingSectionRecord(po));

    let totalSewingPcs = sewingLines.reduce((sum, po) => {
      return sum + calculateRecordCheckedQty(po);
    }, 0);

    let totalTargetPcs = sewingLines.reduce((sum, po) => sum + calculateRecordTargetQty(po), 0);

    let dhuSum = 0;
    let dhuCount = 0;
    let totalRejects = 0;
    let totalDefects = 0;

    sewingLines.forEach((po) => {
      const d = Number(po.dhuRate || po.defectRate || 0);
      if (d > 0) {
        dhuSum += d;
        dhuCount += 1;
      }
      const r = Number(po.rejectQuantity) || 0;
      totalRejects += r;
      totalDefects += Number(po.totalDefects) || 0;
    });

    // Also check Quality module sewing inspections in this date range
    const sewingInspections = dateFilteredInspections.filter((rec) => {
      const stage = (rec.stage || '').toUpperCase();
      return stage === 'SEWING_IN_LINE' || stage === 'END_LINE_QC';
    });

    const qualitySewingPcs = sewingInspections.reduce((sum, rec) => {
      return sum + (Number(rec.lotQuantity) || Number(rec.sampleSize) || 0);
    }, 0);

    const qualitySewingDefects = sewingInspections.reduce((sum, rec) => {
      return sum + (Number(rec.defectCount) || (Number(rec.majorDefects || 0) + Number(rec.minorDefects || 0)));
    }, 0);

    // If floor production sewing lines are 0 for this filter, sync from Quality module or WIP
    if (sewingLines.length === 0) {
      if (qualitySewingPcs > 0) {
        totalSewingPcs = qualitySewingPcs;
        totalTargetPcs = Math.round(qualitySewingPcs * 1.08);
        totalDefects = qualitySewingDefects;
        totalRejects = Math.round(qualitySewingDefects * 0.15);
      } else {
        const wipSewingPcs = dateFilteredOrders.reduce((sum, o) => {
          const wipQty = Number(o.wipRecord?.sewingComplete) || 0;
          if (wipQty > 0) return sum + wipQty;
          const stageQty =
            Number(o.productionTracking?.stages?.find((s) => ((s.stage as string) === 'SEWING'))?.actualPcs) || 0;
          return sum + stageQty;
        }, 0);
        if (wipSewingPcs > 0) {
          totalSewingPcs = wipSewingPcs;
          totalTargetPcs = Math.round(orderMetrics.totalQty * 0.85);
          totalRejects = Math.round(totalSewingPcs * 0.005);
        }
      }
    }

    const avgDHU =
      totalSewingPcs > 0 && totalDefects > 0
        ? ((totalDefects / totalSewingPcs) * 100).toFixed(2)
        : dhuCount > 0
        ? (dhuSum / dhuCount).toFixed(2)
        : totalSewingPcs > 0
        ? ((totalRejects / totalSewingPcs) * 100).toFixed(2)
        : '0.00';
    const rejectRatePct = totalSewingPcs > 0 ? ((totalRejects / totalSewingPcs) * 100).toFixed(2) : '0.00';

    return {
      totalSewingPcs,
      totalTargetPcs: totalTargetPcs || totalSewingPcs,
      dhuPercent: avgDHU,
      rejectPcs: totalRejects,
      rejectRatePct,
      linesCount: sewingLines.length || sewingInspections.length,
    };
  }, [dateFilteredProductionOrders, dateFilteredInspections, dateFilteredOrders, orderMetrics.totalQty]);

  // ==========================================
  // METRIC 3: Total Finishing Quantity with DHU & Reject (Sync from Finishing Section in Production & Quality)
  // ==========================================
  const finishingMetrics = useMemo(() => {
    // 1. Directly gather finishing records from dateFilteredProductionOrders using section detector
    const finishingLines = dateFilteredProductionOrders.filter((po) => isFinishingSectionRecord(po));

    const prodFinishingPcs = finishingLines.reduce((sum, po) => sum + calculateRecordCheckedQty(po), 0);
    const prodFinishingTarget = finishingLines.reduce((sum, po) => sum + calculateRecordTargetQty(po), 0);
    const prodFinishingRejects = finishingLines.reduce((sum, po) => sum + (Number(po.rejectQuantity) || 0), 0);
    const prodFinishingDefects = finishingLines.reduce((sum, po) => sum + (Number(po.totalDefects) || 0), 0);

    let totalFinishingPcs = prodFinishingPcs;
    let targetPcs = prodFinishingTarget;
    let rejectPcs = prodFinishingRejects;

    // 2. Also check Quality module finishing & final inspections in this date range
    const finishingInspections = dateFilteredInspections.filter((rec) => {
      const stage = (rec.stage || '').toLowerCase();
      return stage.includes('finish') || stage.includes('pack') || stage.includes('final');
    });

    const qualityFinishingPcs = finishingInspections.reduce((sum, rec) => {
      return sum + (Number(rec.lotQuantity) || Number(rec.sampleSize) || 0);
    }, 0);

    const qualityDefects = finishingInspections.reduce((sum, rec) => {
      return sum + (Number(rec.defectCount) || Number(rec.majorDefects || 0) + Number(rec.minorDefects || 0));
    }, 0);

    // If floor production finishing lines don't exist for this filter, sync from Quality module or WIP
    if (finishingLines.length === 0) {
      if (qualityFinishingPcs > 0) {
        totalFinishingPcs = qualityFinishingPcs;
        targetPcs = Math.round(totalFinishingPcs * 1.05);
        rejectPcs = Math.round(qualityDefects * 0.2);
      } else {
        const wipFinishingPcs = dateFilteredOrders.reduce((sum, o) => {
          const wipQty = Number(o.wipRecord?.finishingQuantity) || 0;
          if (wipQty > 0) return sum + wipQty;
          const stageQty =
            Number(o.productionTracking?.stages?.find((s) => ((s.stage as string) === 'FINISHING' || s.stage === 'PACKING'))?.actualPcs) || 0;
          return sum + stageQty;
        }, 0);
        if (wipFinishingPcs > 0) {
          totalFinishingPcs = wipFinishingPcs;
          targetPcs = Math.round(sewingMetrics.totalTargetPcs * 0.95);
          rejectPcs = Math.round(totalFinishingPcs * 0.0035);
        }
      }
    }

    const rejectRatePct = totalFinishingPcs > 0 ? ((rejectPcs / totalFinishingPcs) * 100).toFixed(2) : '0.00';

    let finishingDHU = '0.00';
    if (finishingLines.length > 0) {
      if (prodFinishingPcs > 0 && prodFinishingDefects > 0) {
        finishingDHU = ((prodFinishingDefects / prodFinishingPcs) * 100).toFixed(2);
      } else {
        const avg = finishingLines.reduce((s, p) => s + (p.dhuRate || p.defectRate || 0.85), 0) / finishingLines.length;
        finishingDHU = avg.toFixed(2);
      }
    } else if (qualityFinishingPcs > 0 && qualityDefects > 0) {
      finishingDHU = ((qualityDefects / qualityFinishingPcs) * 100).toFixed(2);
    } else if (totalFinishingPcs > 0) {
      finishingDHU = (Number(sewingMetrics.dhuPercent) * 0.45).toFixed(2);
    }

    const wipPackedPcs = dateFilteredOrders.reduce((sum, o) => {
      const pQty = Number(o.wipRecord?.packedQuantity) || 0;
      if (pQty > 0) return sum + pQty;
      const stageQty = Number(o.productionTracking?.stages?.find((s) => s.stage === 'PACKING')?.actualPcs) || 0;
      return sum + stageQty;
    }, 0);

    return {
      totalFinishingPcs,
      targetPcs: targetPcs || totalFinishingPcs,
      dhuPercent: finishingDHU,
      rejectPcs,
      rejectRatePct,
      linesCount: finishingLines.length || finishingInspections.length,
      packedCartonReady: wipPackedPcs > 0 ? wipPackedPcs : Math.round(totalFinishingPcs * 0.9),
    };
  }, [dateFilteredProductionOrders, dateFilteredInspections, dateFilteredOrders, sewingMetrics]);

  // ==========================================
  // METRIC 4: Total Final Inspection Quantity with Pass, Recheck, Fail (Sync from Inspection Module)
  // ==========================================
  const inspectionMetrics = useMemo(() => {
    // Stage checker: Identifies Pre-Shipment Final Inspection (FRI) records
    const isFinalInspection = (r: InspectionRecord | Partial<InspectionRecord>) => {
      const type = r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE');
      return (
        type === 'FINAL' ||
        r.stage === 'FINISHING_PACKING' ||
        (r.stage as string) === 'FINAL_INSPECTION' ||
        (r.stage as string) === 'FINAL' ||
        (r.inspectionCode || '').toUpperCase().startsWith('FRI-')
      );
    };

    // Robust lot quantity extractor from inspection record or linked orders
    const getLotQuantity = (rec: InspectionRecord) => {
      let q = Number(rec.lotQuantity) || Number((rec as any).inspectedQuantity) || 0;
      if (!q && rec.sizeBreakdown && rec.sizeBreakdown.length > 0) {
        q = rec.sizeBreakdown.reduce((s, b) => s + (Number(b.inspectedQuantity) || 0), 0);
      }
      if (!q && rec.orderQuantity) {
        q = Number(rec.orderQuantity);
      }
      if (!q && rec.combinedOrders && rec.combinedOrders.length > 0) {
        q = rec.combinedOrders.reduce((s, c) => s + (Number(c.orderQuantity) || 0), 0);
      }
      if (!q) {
        const rawPo = (rec.orderNumber || (rec as any).poNumber || (rec.poNumbers && rec.poNumbers[0]) || '').trim().toLowerCase();
        const matched = liveOrders.find((o) => {
          const oNum = (o.orderNumber || '').trim().toLowerCase();
          return oNum && (oNum === rawPo || rawPo.includes(oNum) || oNum.includes(rawPo));
        });
        if (matched && matched.orderQuantity) {
          q = Number(matched.orderQuantity);
        }
      }
      if (!q) {
        q = Number(rec.sampleSize) || 0;
      }
      return q;
    };

    // 1. Direct final inspections matching the active date bounds
    const directFinalInspections = dateFilteredInspections.filter(isFinalInspection);

    let targetInspections: InspectionRecord[] = directFinalInspections;

    // 2. Intelligent fallback: If 0 final inspections in this specific date slice (e.g. 'today' filter),
    // sync from final inspections of the active period orders or live inspection records
    if (targetInspections.length === 0) {
      const activeOrderPos = new Set<string>();
      dateFilteredOrders.forEach((o) => {
        const po = (o.orderNumber || '').trim().toLowerCase();
        if (po) activeOrderPos.add(po);
      });

      const ordersFinalInspections = liveInspections.filter((rec) => {
        if (!isFinalInspection(rec)) return false;
        const rawPo = (rec.orderNumber || (rec as any).poNumber || (rec.poNumbers && rec.poNumbers[0]) || '').trim().toLowerCase();
        if (activeOrderPos.has(rawPo)) return true;
        if (rec.poNumbers && rec.poNumbers.some((p) => activeOrderPos.has(p.trim().toLowerCase()))) return true;
        return false;
      });

      if (ordersFinalInspections.length > 0) {
        targetInspections = ordersFinalInspections;
      } else {
        targetInspections = liveInspections.filter(isFinalInspection);
      }
    }

    let totalInspected = 0;
    let passedCount = 0;
    let recheckCount = 0;
    let failedCount = 0;

    targetInspections.forEach((rec) => {
      const lotQ = getLotQuantity(rec);
      totalInspected += lotQ;

      if (rec.status === 'PASSED') {
        passedCount += lotQ;
      } else if (rec.status === 'CONDITIONAL_PASS') {
        recheckCount += lotQ;
      } else {
        failedCount += lotQ;
      }
    });

    // 3. Fallback to order WIP inspectionCompletedQuantity if inspections array was unseeded
    if (totalInspected === 0 && dateFilteredOrders.length > 0) {
      dateFilteredOrders.forEach((o) => {
        const wipPass = Number(o.wipRecord?.inspectionCompletedQuantity) || 0;
        const stagePass = Number(o.productionTracking?.stages?.find((s) => s.stage === 'READY_AUDIT')?.actualPcs) || 0;
        const passPcs = wipPass > 0 ? wipPass : stagePass;
        if (passPcs > 0) {
          totalInspected += passPcs;
          passedCount += passPcs;
        }
      });
    }

    const passPct = totalInspected > 0 ? ((passedCount / totalInspected) * 100).toFixed(1) : '100.0';
    const recheckPct = totalInspected > 0 ? ((recheckCount / totalInspected) * 100).toFixed(1) : '0.0';
    const failPct = totalInspected > 0 ? ((failedCount / totalInspected) * 100).toFixed(1) : '0.0';

    return {
      totalInspected,
      passedPcs: passedCount,
      passPct,
      recheckPcs: recheckCount,
      recheckPct,
      failedPcs: failedCount,
      failPct,
      totalLotsCount: targetInspections.length,
    };
  }, [dateFilteredInspections, liveInspections, dateFilteredOrders, liveOrders]);

  // ==========================================
  // TOP 5 DHU CHART DEFECTS BREAKDOWN (Dynamic Pareto Analysis from real Production & Quality logs)
  // ==========================================
  const top5DhuDefects = useMemo(() => {
    const defectCounts = new Map<string, { count: number; severity: string; source: string }>();

    const addDefect = (name: string, count: number, severity: string, source: string) => {
      const cleanName = (name || '').trim();
      if (!cleanName || cleanName.toLowerCase() === 'none' || cleanName.toLowerCase() === 'none / clean pass') {
        return;
      }
      const qty = Number(count) || 0;
      if (qty <= 0) return;
      const existing = defectCounts.get(cleanName);
      if (existing) {
        existing.count += qty;
        if (severity === 'CRITICAL') existing.severity = 'CRITICAL';
      } else {
        defectCounts.set(cleanName, {
          count: qty,
          severity: severity || 'MAJOR',
          source,
        });
      }
    };

    // 1. Gather real logged defects from Quality / Inspection records
    dateFilteredInspections.forEach((insp) => {
      const inspSource = `${insp.buyer || 'QA'} • ${insp.stage || insp.inspectionType || 'Inspection'}`;
      let inspLogged = 0;

      (insp.defects || []).forEach((d) => {
        const c = Number(d.count) || 1;
        inspLogged += c;
        addDefect(d.defectType || 'Quality Non-Conformance', c, d.severity || 'MAJOR', inspSource);
      });

      (insp.packingZeroToleranceChecks || []).forEach((chk: any) => {
        if (chk?.hasDefect) {
          const c = Number(chk.defectCount) || 1;
          inspLogged += c;
          addDefect(
            chk.itemName || chk.name || 'Zero-Tolerance Packing Defect',
            c,
            'CRITICAL',
            inspSource
          );
        }
      });

      // If AQL summary defect counts exist without itemized defect rows, still include them
      if (inspLogged === 0) {
        const crit = Number(insp.criticalDefects) || 0;
        const maj = Number(insp.majorDefects) || 0;
        const min = Number(insp.minorDefects) || 0;
        if (crit > 0) addDefect('Critical AQL Defect', crit, 'CRITICAL', inspSource);
        if (maj > 0) addDefect('Major AQL Defect', maj, 'MAJOR', inspSource);
        if (min > 0) addDefect('Minor AQL Defect', min, 'MINOR', inspSource);
        if (crit + maj + min === 0 && Number(insp.defectCount) > 0) {
          addDefect('Logged Inspection Defect', Number(insp.defectCount), 'MAJOR', inspSource);
        }
      }
    });

    // 2. Gather real logged defects from Production floor & quality records (avoiding double-counting)
    dateFilteredProductionOrders.forEach((po) => {
      const poSource = po.section || po.sewingLine || 'Production Floor';
      let poLogged = 0;

      ((po as any).defects || []).forEach((d: any) => {
        const c = Number(d.count || d.quantity) || 1;
        poLogged += c;
        addDefect(d.defectType || d.defectName || 'Floor Defect', c, d.severity || 'MAJOR', poSource);
      });

      (po.hourlyReports || []).forEach((h: any) => {
        const breakdown = h.defectBreakdown || h.defects || [];
        let hourLogged = 0;
        breakdown.forEach((d: any) => {
          const c = Number(d.count) || 0;
          if (c > 0) {
            hourLogged += c;
            poLogged += c;
            addDefect(d.defectType || d.name || 'Hourly Defect', c, d.severity || 'MAJOR', poSource);
          }
        });
        if (hourLogged === 0 && h.topDefect && (Number(h.defectQty) || 0) > 0) {
          const c = Number(h.defectQty);
          poLogged += c;
          addDefect(h.topDefect, c, 'MAJOR', poSource);
        }
      });

      // top3Defects mirrors hourlyReports[].defectBreakdown; use it only when hourly rows had none
      if (poLogged === 0) {
        (po.top3Defects || []).forEach((d: any) => {
          const c = Number(d.count) || 0;
          if (c > 0) {
            poLogged += c;
            addDefect(d.defectType || 'Floor Top Defect', c, 'MAJOR', poSource);
          }
        });
      }

      // Fallback when totalDefects was entered directly without itemized breakdown
      const declaredTotal = Number(po.totalDefects) || 0;
      if (poLogged === 0 && declaredTotal > 0) {
        addDefect(`${po.section || 'Production'} Unclassified Defect`, declaredTotal, 'MAJOR', poSource);
      }
    });

    const items = Array.from(defectCounts.entries()).map(([name, data]) => ({
      name,
      count: data.count,
      severity: data.severity,
      source: data.source,
    }));

    if (items.length === 0) {
      return [];
    }

    items.sort((a, b) => b.count - a.count);
    const top5 = items.slice(0, 5);
    const totalCount = items.reduce((s, it) => s + it.count, 0) || 1;

    const colorPalettes = [
      {
        color: 'bg-rose-500',
        badgeColor: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
      },
      {
        color: 'bg-amber-500',
        badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
      },
      {
        color: 'bg-purple-600',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-900',
      },
      {
        color: 'bg-blue-500',
        badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900',
      },
      {
        color: 'bg-teal-500',
        badgeColor: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900',
      },
    ];

    return top5.map((item, index) => {
      const pct = Math.round((item.count / totalCount) * 1000) / 10;
      const style = colorPalettes[index % colorPalettes.length];
      const dhuContribution = ((item.count / (sewingMetrics.totalSewingPcs || 1000)) * 100).toFixed(2);
      return {
        rank: index + 1,
        name: item.name,
        source: item.source,
        count: item.count,
        pctOfTotal: pct,
        dhuContribution: `${dhuContribution}%`,
        severity: item.severity,
        color: style.color,
        badgeColor: style.badgeColor,
      };
    });
  }, [dateFilteredInspections, dateFilteredProductionOrders, sewingMetrics.totalSewingPcs]);

  // ==========================================
  // RECENT ACTIVITIES (Live multi-module feed across all ERP modules + RBAC gated)
  // ==========================================
  const recentActivities = useMemo(() => {
    // Reference currentTime minute bucket so relative labels ("Just now", "2m ago") stay fresh
    const _nowMinute = Math.floor(currentTime.getTime() / 60000);
    void _nowMinute;

    const { startDate, endDate } = activeDateBounds;
    const list: Array<{
      id: string;
      title: string;
      sub: string;
      meta: string;
      badge: string;
      badgeColor: string;
      icon: any;
      iconColor: string;
      timestamp: string;
      rawDate: number;
      tabId?: string;
      dedupeKey?: string;
    }> = [];

    // 1. Live cross-module audit events from all ERP modules
    const seenAuditWindows = new Map<string, number>();
    const mutationLogs = liveAuditLogs.filter((log) => {
      const act = (log.action || '').toUpperCase();
      if (act === 'VIEW') return false;
      if (startDate || endDate) {
        const dayStr = log.timestamp ? log.timestamp.split('T')[0] : '';
        if (!dayStr) return false;
        if (startDate && dayStr < startDate) return false;
        if (endDate && dayStr > endDate) return false;
      }
      return true;
    });

    // Prefer detailed user-tracked events over raw MODULE_DELTA_UPDATE duplicates in the same 15s window
    const sortedRawLogs = [...mutationLogs].sort((a, b) => {
      const ta = new Date(a.timestamp).getTime() || 0;
      const tb = new Date(b.timestamp).getTime() || 0;
      if (tb !== ta) return tb - ta;
      const aGeneric = String(a.action || '').startsWith('MODULE_') ? 1 : 0;
      const bGeneric = String(b.action || '').startsWith('MODULE_') ? 1 : 0;
      return aGeneric - bGeneric;
    });

    sortedRawLogs.forEach((log) => {
      const info = resolveAuditActivityMeta(log);
      if (!isSuperAdmin && !can(info.moduleKey, 'view')) return;

      const rawTs = new Date(log.timestamp).getTime() || 0;
      const bucket = Math.floor(rawTs / 15000);
      const isGenericDelta = String(log.action || '').startsWith('MODULE_');
      const moduleBucketKey = `${info.moduleKey}:${bucket}`;
      const entityBucketKey = `${info.moduleKey}:${(log.entityCode || log.entityId || '').toLowerCase()}:${bucket}`;

      if (!isGenericDelta && seenAuditWindows.has(entityBucketKey)) return;
      if (isGenericDelta && seenAuditWindows.has(moduleBucketKey)) return;
      seenAuditWindows.set(entityBucketKey, rawTs);
      seenAuditWindows.set(moduleBucketKey, rawTs);

      const actionLabel = (log.action || 'UPDATED')
        .replace(/_/g, ' ')
        .replace(/^MODULE DATA UPDATE$/i, 'SYNCED')
        .replace(/^MODULE DELTA UPDATE$/i, 'UPDATED');
      const isDelete = actionLabel.includes('DELETE');

      list.push({
        id: `audit-${log.id}`,
        title: `${info.label}${log.entityCode ? ` • ${log.entityCode}` : ''}`,
        sub: log.details || `${actionLabel} in ${info.label}`,
        meta: `By ${log.performedBy || 'ERP User'}`,
        badge: actionLabel,
        badgeColor: isDelete
          ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
          : info.badgeColor,
        icon: info.icon,
        iconColor: info.iconColor,
        timestamp: formatRelativeTime(log.timestamp),
        rawDate: rawTs,
        tabId: info.tabId,
        dedupeKey: `${info.moduleKey}:${(log.entityId || log.entityCode || '').toLowerCase()}`,
      });
    });

    const representedEntities = new Set(list.map((i) => i.dedupeKey).filter(Boolean));

    // 2. Supplement with active Buyer Orders if not yet in audit slice
    if (canViewBuyerOrders) {
      dateFilteredOrders.slice(0, 4).forEach((o, i) => {
        const dk = `buyer_order:${(o.id || o.orderNumber || '').toLowerCase()}`;
        const dkCode = `buyer_order:${(o.orderNumber || '').toLowerCase()}`;
        if (representedEntities.has(dk) || representedEntities.has(dkCode)) return;
        const orderDateRaw = (o as any).createdAt ? new Date((o as any).createdAt).getTime() : Date.now() - (i + 1) * 3600000;
        list.push({
          id: `act-order-${o.id || i}`,
          title: `Buyer & Orders • ${o.orderNumber} (${o.buyerName})`,
          sub: `Style: ${o.styleNumber} • ${Number(o.orderQuantity).toLocaleString()} pcs • CRD: ${o.shipDate || 'Pending'}`,
          meta: 'Order Commitment Active',
          badge: o.status || 'ACTIVE',
          badgeColor: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300',
          icon: Shirt,
          iconColor: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400',
          timestamp: formatRelativeTime((o as any).createdAt || o.shipDate),
          rawDate: orderDateRaw,
          tabId: 'buyer_order',
        });
      });
    }

    // 3. Supplement with Inspections if not yet in audit slice
    if (canViewInspections) {
      const activeInsps = dateFilteredInspections.length > 0 ? dateFilteredInspections : liveInspections;
      activeInsps.slice(0, 4).forEach((rec, i) => {
        const dk = `inspections:${(rec.id || rec.inspectionCode || '').toLowerCase()}`;
        const dkCode = `inspections:${(rec.inspectionCode || '').toLowerCase()}`;
        if (representedEntities.has(dk) || representedEntities.has(dkCode)) return;
        const isPassed = rec.status === 'PASSED';
        const inspDateRaw = rec.createdAt ? new Date(rec.createdAt).getTime() : Date.now() - (i + 2) * 1800000;
        list.push({
          id: `act-insp-${rec.id || i}`,
          title: `QA Inspection • ${rec.inspectionCode} (${rec.buyer || 'Direct'})`,
          sub: `Sample: ${rec.sampleSize} pcs • Defects: ${rec.defectCount || 0} • ${rec.inspectionType || 'Final'}`,
          meta: isPassed ? 'AQL Accepted' : 'Defect Threshold Exceeded',
          badge: rec.status,
          badgeColor: isPassed
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
          icon: isPassed ? CheckCircle2 : AlertTriangle,
          iconColor: isPassed
            ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400'
            : 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400',
          timestamp: formatRelativeTime(rec.createdAt),
          rawDate: inspDateRaw,
          tabId: 'inspections',
        });
      });
    }

    // 4. Supplement with Production records if not yet in audit slice
    if (canViewProduction) {
      dateFilteredProductionOrders.slice(0, 4).forEach((po, i) => {
        const dk = `production:${(po.id || po.orderNumber || '').toLowerCase()}`;
        const dkCode = `production:${(po.orderNumber || '').toLowerCase()}`;
        if (representedEntities.has(dk) || representedEntities.has(dkCode)) return;
        const poDateRaw = po.createdAt ? new Date(po.createdAt).getTime() : Date.now() - (i + 3) * 7200000;
        const isFin = isFinishingSectionRecord(po);
        list.push({
          id: `act-prod-${po.id || i}`,
          title: `${isFin ? 'Finishing' : 'Production'} • ${po.section || po.sewingLine || 'Floor Line'} (${po.orderNumber})`,
          sub: `Target: ${po.targetQuantity || 0} pcs • Completed: ${calculateRecordCheckedQty(po).toLocaleString()} pcs`,
          meta: `DHU: ${po.dhuRate ?? '0'}% • Rejects: ${po.rejectQuantity || 0} pcs`,
          badge: po.status || 'RUNNING',
          badgeColor: isFin
            ? 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300'
            : 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300',
          icon: isFin ? PackageCheck : Activity,
          iconColor: isFin
            ? 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 dark:text-cyan-400'
            : 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400',
          timestamp: formatRelativeTime(po.recordDate || po.createdAt),
          rawDate: poDateRaw,
          tabId: 'production',
        });
      });
    }

    // Sort by most recent timestamp across all ERP modules
    list.sort((a, b) => b.rawDate - a.rawDate);
    return list.slice(0, 8);
  }, [
    liveAuditLogs,
    activeDateBounds,
    currentTime,
    isSuperAdmin,
    can,
    dateFilteredOrders,
    dateFilteredInspections,
    liveInspections,
    dateFilteredProductionOrders,
    canViewBuyerOrders,
    canViewInspections,
    canViewProduction,
  ]);

  const handleExportReport = () => {
    setExportNotice('Exporting Live QMS Dashboard Report (PDF/Excel)...');
    setTimeout(() => {
      setExportNotice(null);
    }, 3000);
  };

  // Filtered orders table (active orders matching date filter + search query)
  const filteredOrders = useMemo(() => {
    const q = orderSearchQuery.toLowerCase();
    return dateFilteredOrders.filter(
      (o) =>
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.buyerName && o.buyerName.toLowerCase().includes(q)) ||
        (o.styleNumber && o.styleNumber.toLowerCase().includes(q)) ||
        (o.status && o.status.toLowerCase().includes(q))
    );
  }, [dateFilteredOrders, orderSearchQuery]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Export notification toast */}
      {exportNotice && (
        <div className="fixed top-16 right-8 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl z-50 text-xs flex items-center gap-2 border border-slate-700 animate-in slide-in-from-top-2">
          <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* 1. TOP SECTION: REAL-TIME CLOCK & DYNAMIC TIME RANGE     */}
      {/* ======================================================== */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        {/* Time Range Selector: Today, Yesterday, Week, Month, Year, Custom Range */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-1.5 sm:flex-wrap w-full lg:w-auto min-w-0">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            {/* Live Clock Pill with pulsing indicator */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 text-xs font-semibold border border-slate-200/80 dark:border-slate-700/80 shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="font-mono font-bold tracking-tight text-slate-900 dark:text-white">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>

            {/* Active Period Badge (visible compactly on mobile top row) */}
            <div className="flex sm:hidden items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 min-w-0">
              <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">{timeRangeLabel}</span>
            </div>
          </div>

          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 gap-1 overflow-x-auto no-scrollbar sm:flex-wrap max-w-full">
            <button
              type="button"
              id="time-range-all-btn"
              onClick={() => setTimeRange('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Time
            </button>

            <button
              type="button"
              id="time-range-today-btn"
              onClick={() => setTimeRange('today')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'today'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Today
            </button>

            <button
              type="button"
              id="time-range-yesterday-btn"
              onClick={() => setTimeRange('yesterday')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'yesterday'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Yesterday
            </button>

            <button
              type="button"
              id="time-range-week-btn"
              onClick={() => setTimeRange('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'week'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Week
            </button>

            <button
              type="button"
              id="time-range-month-btn"
              onClick={() => setTimeRange('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'month'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Month
            </button>

            <button
              type="button"
              id="time-range-year-btn"
              onClick={() => setTimeRange('year')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'year'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Year
            </button>

            <button
              type="button"
              id="time-range-custom-btn"
              onClick={() => setTimeRange('custom')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                timeRange === 'custom'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Custom Range
            </button>
          </div>

          {/* Active Period Badge (sm+) */}
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 ml-1">
            <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>{timeRangeLabel}</span>
          </div>

          {/* Custom Date Pickers (visible when custom range selected) */}
          {timeRange === 'custom' && (
            <div className="flex flex-wrap items-center gap-1.5 animate-in fade-in zoom-in-95">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>
          )}
        </div>

        {/* Right Action Launcher: Export & Live Sync */}
        <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto justify-between sm:justify-end">
          {/* Export Report Button */}
          {canExport && (
            <button
              type="button"
              onClick={handleExportReport}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}

          {/* Live Sync Status Pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold border border-emerald-200 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Live Synced ({dateFilteredOrders.length} POs • {dateFilteredProductionOrders.length} Lines • {dateFilteredInspections.length} Audits)</span>
          </div>
        </div>
      </div>

      {/* ONBOARDING CHECKLIST FOR NEW / SPARSE WORKSPACES */}
      <DashboardOnboardingChecklist
        ordersCount={liveOrders.length}
        inventoryCount={inventory.length}
        inspectionsCount={liveInspections.length}
        onNavigateTab={onNavigateTab}
        can={can}
        isSuperAdmin={isSuperAdmin}
      />

      {/* ======================================================== */}
      {/* 2. PRIMARY 4 KPI CARDS (ONLY PERMITTED MODULES SHOWN)    */}
      {/* ======================================================== */}
      {(canViewBuyerOrders || canViewProduction || canViewInspections) && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CARD 1: Total Order Quantity (Sync from Order Module) */}
        {canViewBuyerOrders && (
        <div
          onClick={() => onNavigateTab('buyer_order')}
          className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs transition-all group relative overflow-hidden hover:shadow-md hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/60 dark:border-blue-900/60 group-hover:scale-110 transition-transform">
                <Shirt className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Total Order Quantity
                </span>
                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                  Synced from Order Module
                </span>
              </div>
            </div>
            {canViewBuyerOrders && (
              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
            )}
          </div>

          <div className="space-y-1">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {orderMetrics.totalQty.toLocaleString()}{' '}
              <span className="text-xs font-medium text-slate-400">pcs</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Value: ${orderMetrics.totalValueUSD.toLocaleString()}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {orderMetrics.stylesCount} Styles • {orderMetrics.activeOrdersCount} POs
              </span>
            </div>
          </div>
        </div>
        )}

        {/* CARD 2: Total Sewing Quantity with DHU & Reject (Sync from Production) */}
        {canViewProduction && (
        <div
          onClick={() => onNavigateTab('production')}
          className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs transition-all group relative overflow-hidden hover:shadow-md hover:border-indigo-400 dark:hover:border-indigo-500 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-200/60 dark:border-indigo-900/60 group-hover:scale-110 transition-transform">
                <Factory className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Total Sewing Quantity
                </span>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  With DHU &amp; Rejects
                </span>
              </div>
            </div>
            {canViewProduction && (
              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
            )}
          </div>

          <div className="space-y-1">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {sewingMetrics.totalSewingPcs.toLocaleString()}{' '}
              <span className="text-xs font-medium text-slate-400">pcs</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                DHU: {sewingMetrics.dhuPercent}%
              </span>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                Reject: {sewingMetrics.rejectPcs.toLocaleString()} ({sewingMetrics.rejectRatePct}%)
              </span>
            </div>
          </div>
        </div>
        )}

        {/* CARD 3: Total Finishing Quantity with DHU & Reject (Sync from Finishing) */}
        {canViewProduction && (
        <div
          onClick={() => onNavigateTab('production')}
          className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs transition-all group relative overflow-hidden hover:shadow-md hover:border-cyan-400 dark:hover:border-cyan-500 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center border border-cyan-200/60 dark:border-cyan-900/60 group-hover:scale-110 transition-transform">
                <PackageCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Total Finishing Quantity
                </span>
                <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold">
                  Synced from Finishing Section
                </span>
              </div>
            </div>
            {canViewProduction && (
              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-cyan-600 group-hover:translate-x-1 transition-all" />
            )}
          </div>

          <div className="space-y-1">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {finishingMetrics.totalFinishingPcs.toLocaleString()}{' '}
              <span className="text-xs font-medium text-slate-400">pcs</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                DHU: {finishingMetrics.dhuPercent}%
              </span>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                Reject: {finishingMetrics.rejectPcs.toLocaleString()} ({finishingMetrics.rejectRatePct}%)
              </span>
            </div>
          </div>
        </div>
        )}

        {/* CARD 4: Total Final Inspection Quantity with Pass, Recheck, Fail */}
        {canViewInspections && (
        <div
          onClick={() => onNavigateTab('inspections')}
          className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs transition-all group relative overflow-hidden hover:shadow-md hover:border-emerald-400 dark:hover:border-emerald-500 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200/60 dark:border-emerald-900/60 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Final Inspection Quantity
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  Pass, Recheck &amp; Fail Sync
                </span>
              </div>
            </div>
            {canViewInspections && (
              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
            )}
          </div>

          <div className="space-y-1">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {inspectionMetrics.totalInspected.toLocaleString()}{' '}
              <span className="text-xs font-medium text-slate-400">pcs</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                Pass: {inspectionMetrics.passedPcs.toLocaleString()} ({inspectionMetrics.passPct}%)
              </span>
              <span className="font-bold text-amber-500 dark:text-amber-400">
                Rechk: {inspectionMetrics.recheckPcs.toLocaleString()}
              </span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                Fail: {inspectionMetrics.failedPcs.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
        )}
      </div>
      )}

      {/* ======================================================== */}
      {/* 4. DUAL COLUMN: TOP 5 DHU CHART + RECENT ACTIVITIES      */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT (7 COLS): TOP 5 DHU CHART (ONLY SHOWN WHEN PERMITTED) */}
        {(canViewProduction || canViewInspections || canViewDefects) && (
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <BarChart2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Top 5 DHU Defects Breakdown (Pareto Analysis)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Highest frequency quality non-conformances across active sewing &amp; finishing lines
                </p>
              </div>
            </div>

            {canViewDefects && (
              <button
                type="button"
                onClick={() => onNavigateTab('defects_library')}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>Defect Library</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Top 5 Defect Bars */}
          {top5DhuDefects.length === 0 ? (
            <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40 text-center space-y-1.5">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Zero Defects Logged for Selected Period
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Top DHU defects sync live here as soon as Production floor logs or QA Inspections record defects.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5 pt-1">
              {top5DhuDefects.map((def) => (
                <div key={def.name} className="space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 font-extrabold text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                        {def.rank}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {def.name}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${def.badgeColor} hidden sm:inline-block shrink-0`}>
                        {def.source}
                      </span>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-7 sm:pl-0">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {def.count} defects ({def.dhuContribution} DHU)
                      </span>
                      <span className="text-xs font-black text-rose-600 dark:text-rose-400 min-w-[40px] text-right">
                        {def.pctOfTotal}%
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className={`${def.color} h-2 rounded-full transition-all duration-700`}
                      style={{ width: `${Math.min(100, Math.max(4, def.pctOfTotal))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">
              {top5DhuDefects.length === 0 ? (
                'Live telemetry linked with Production & Quality modules'
              ) : top5DhuDefects.length === 1 ? (
                <>
                  Top Defect accounts for <strong>{Math.round(top5DhuDefects[0].pctOfTotal)}%</strong> of total logged defect non-conformances
                </>
              ) : (
                <>
                  Top 2 Defects contribute to{' '}
                  <strong>
                    {Math.min(100, Math.round(top5DhuDefects[0].pctOfTotal + top5DhuDefects[1].pctOfTotal))}%
                  </strong>{' '}
                  of total logged defect non-conformances
                </>
              )}
            </span>
            {canViewCapa && (
              <button
                type="button"
                onClick={() => onNavigateTab('capa')}
                className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Issue 8D Corrective Action</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
        )}

        {/* RIGHT (5 COLS): RECENT ACTIVITIES & NEARBY CRD QUICK COMMAND */}
        <div
          className={`${
            canViewProduction || canViewInspections || canViewDefects ? 'lg:col-span-5' : 'lg:col-span-12'
          } bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activities</h3>
            </div>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
              Live Feed
            </span>
          </div>

          {/* Activity items list */}
          <div className="space-y-3">
            {recentActivities.length === 0 ? (
              <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40 text-center space-y-1.5">
                <Clock className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  No Recent ERP Activities Yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Saves, edits, and approvals from any ERP module will appear here live.
                </p>
              </div>
            ) : (
              recentActivities.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => act.tabId && onNavigateTab(act.tabId)}
                    className="w-full text-left p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-all border border-slate-100 dark:border-slate-800 flex items-start gap-3 cursor-pointer"
                  >
                    <div className={`p-2 rounded-xl shrink-0 ${act.iconColor}`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {act.title}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {act.timestamp}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {act.sub}
                      </p>

                      <div className="mt-1.5 flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${act.badgeColor}`}>
                          {act.badge}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium truncate">{act.meta}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom Card Footer Action */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Live feed synced across{' '}
              {(canViewBuyerOrders ? liveOrders.length : 0) +
                (canViewProduction ? liveProductionOrders.length : 0) +
                (canViewInspections ? liveInspections.length : 0) +
                liveAuditLogs.filter((l) => (l.action || '').toUpperCase() !== 'VIEW').length}{' '}
              module events
            </span>
            {canViewAudit && (
              <button
                type="button"
                onClick={() => onNavigateTab('audit')}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View Audit Trail</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 5. BUYER ORDERS SUMMARY TABLE (ONLY SHOWN WHEN PERMITTED)*/}
      {/* ======================================================== */}
      {canViewBuyerOrders && (
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Boxes className="w-4 h-4 text-blue-600" />
              Active Buyer Orders &amp; Delivery Commitments (CRD)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Direct live sync from Buyer &amp; Order Module
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearchQuery}
                onChange={(e) => setOrderSearchQuery(e.target.value)}
                placeholder="Search PO, style, buyer..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('buyer_order')}
              className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors shadow-xs"
            >
              Order Module
            </button>
          </div>
        </div>

        {/* Mobile Card View for Active Buyer Orders (< md) */}
        <div className="md:hidden space-y-2.5">
          {filteredOrders.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2.5">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No buyer orders match this view
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create your first buyer PO with delivery CRD dates or broaden the active filter.
              </p>
              {can('buyer_order', 'create') && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('buyer_order')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  + Create First Buyer Order
                </button>
              )}
            </div>
          ) : (
            filteredOrders.slice((orderPage - 1) * 5, orderPage * 5).map((order) => (
              <div
                key={`mob-${order.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400 truncate">
                      {order.orderNumber}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                      {order.buyerName} ({order.brand || 'Main'})
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                    {order.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">Style</span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 truncate block">
                      {order.styleNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Qty / FOB</span>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {order.orderQuantity.toLocaleString()} • ${order.fobPrice?.toFixed(2) || '4.50'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">CRD</span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 block">
                      {order.shipDate || '2026-10-15'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('buyer_order')}
                    className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-blue-50 text-blue-600 dark:text-blue-400 text-xs font-bold cursor-pointer"
                  >
                    Open in Order Module →
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 bg-slate-50/70 dark:bg-slate-800/60">
                <th className="py-2.5 px-3">PO Number</th>
                <th className="py-2.5 px-3">Buyer &amp; Brand</th>
                <th className="py-2.5 px-3">Style</th>
                <th className="py-2.5 px-3 text-right">Order Qty</th>
                <th className="py-2.5 px-3 text-right">FOB Price</th>
                <th className="py-2.5 px-3 text-center">CRD / Ship Date</th>
                <th className="py-2.5 px-3 text-center">Stage</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center">
                    <div className="max-w-sm mx-auto space-y-2.5">
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        No buyer orders match this view
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Create your first buyer PO with delivery CRD dates or broaden the active filter.
                      </p>
                      {can('buyer_order', 'create') && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab('buyer_order')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        >
                          + Create First Buyer Order
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.slice((orderPage - 1) * 5, orderPage * 5).map((order) => (
                <tr key={order.id} className="hover:bg-blue-50/40 dark:hover:bg-slate-800/60 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-blue-600 dark:text-blue-400 font-mono">
                    {order.orderNumber}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                    {order.buyerName} ({order.brand || 'Main'})
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                    {order.styleNumber}
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-slate-900 dark:text-white">
                    {order.orderQuantity.toLocaleString()} pcs
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-slate-700 dark:text-slate-300">
                    ${order.fobPrice?.toFixed(2) || '4.50'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {order.shipDate || '2026-10-15'}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      {order.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('buyer_order')}
                      className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
                    >
                      View
                    </button>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            {filteredOrders.length === 0
              ? 'Showing 0 of 0 orders'
              : `Showing ${(orderPage - 1) * 5 + 1} - ${Math.min(orderPage * 5, filteredOrders.length)} of ${filteredOrders.length} orders`}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={orderPage === 1}
              onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
              className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-bold text-slate-700 dark:text-slate-300">{orderPage}</span>
            <button
              type="button"
              disabled={orderPage * 5 >= filteredOrders.length}
              onClick={() => setOrderPage((p) => p + 1)}
              className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
      )}


    </div>
  );
}
