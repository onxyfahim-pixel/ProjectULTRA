'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  ShoppingBag,
  ShieldCheck,
  Award,
  BarChart3,
  Users,
  Bell,
  AlertCircle,
  Info,
  CheckCircle2,
  ClipboardCheck,
  Zap,
  RefreshCw,
  Package,
  Lightbulb,
  Clock,
  Settings,
  Trophy,
  ArrowRight,
  Shirt,
  PackageCheck,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  ReceiveRecord,
} from '@/lib/types/erp';
import { BuyerOrder, QualityAudit, CapaItem, KpiMetric } from '@/lib/types/modules';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useAppearance } from '@/hooks/use-appearance';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import { useLiveModuleData } from '@/hooks/use-live-module-data';
import {
  isSewingSectionRecord,
  isFinishingSectionRecord,
  calculateRecordCheckedQty,
  calculateRecordTargetQty,
  getProductionRecords,
} from '@/lib/db/production-records-store';
import { DashboardOnboardingChecklist } from './DashboardOnboardingChecklist';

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

type OverviewRange = 'today' | 'week' | 'month' | 'year';

function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatCompactNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.round(n).toLocaleString();
}

function formatRelativeTime(dateInput?: string | number | Date): string {
  if (!dateInput) return 'Just now';
  const ts = new Date(dateInput).getTime();
  if (Number.isNaN(ts)) return 'Today';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr > 1 ? 's' : ''} ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getRecordDateStr(rec: ProductionOrder): string {
  if (rec.recordDate) return rec.recordDate.split('T')[0];
  if (rec.createdAt) return rec.createdAt.split('T')[0];
  return '';
}

function isPackingSectionRecord(rec: ProductionOrder): boolean {
  const txt = `${rec.section || ''} ${rec.sewingLine || ''}`.toLowerCase();
  return txt.includes('pack') || txt.includes('carton') || txt.includes('poly');
}

function parseHourNumber(slot?: string | number): number | null {
  if (typeof slot === 'number' && Number.isFinite(slot)) return slot;
  if (!slot) return null;
  const s = String(slot).trim().toUpperCase();
  const match24 = s.match(/^(\d{1,2})\s*:/);
  if (match24) {
    let h = parseInt(match24[1], 10);
    if (s.includes('PM') && h < 12) h += 12;
    if (s.includes('AM') && h === 12) h = 0;
    return h;
  }
  const matchAmPm = s.match(/(\d{1,2})\s*(AM|PM)/);
  if (matchAmPm) {
    let h = parseInt(matchAmPm[1], 10);
    if (matchAmPm[2] === 'PM' && h < 12) h += 12;
    if (matchAmPm[2] === 'AM' && h === 12) h = 0;
    return h;
  }
  const matchH = s.match(/H(?:OUR)?\s*(\d{1,2})/);
  if (matchH) {
    return 7 + parseInt(matchH[1], 10);
  }
  return null;
}

function formatHourLabel(hour24: number): string {
  const h = ((Math.round(hour24) % 24) + 24) % 24;
  if (h === 0) return '12AM';
  if (h < 12) return `${h}AM`;
  if (h === 12) return '12PM';
  return `${h - 12}PM`;
}

function extractHourSlotInfo(
  hr: { hourSlot?: string; timeSlot?: string; hour?: number | string },
  fallbackIdx: number
): { key: string; label: string; hourNum: number | null; isOt: boolean } {
  const raw = String(hr.hourSlot || hr.timeSlot || hr.hour || '').trim();
  const parsed = parseHourNumber(raw);
  const isOt = /\bOT\b/i.test(raw) || (parsed !== null && (parsed >= 18 || parsed < 6));
  if (parsed !== null) {
    const normalized = ((parsed % 24) + 24) % 24;
    return {
      key: `h:${normalized}`,
      label: formatHourLabel(normalized),
      hourNum: normalized,
      isOt,
    };
  }
  const cleanLabel = raw ? raw.split('(')[0].split('-')[0].trim().slice(0, 8) : `H${fallbackIdx + 1}`;
  return {
    key: `raw:${cleanLabel.toLowerCase()}`,
    label: cleanLabel,
    hourNum: null,
    isOt,
  };
}

function computeQualityStats(records: ProductionOrder[]) {
  if (records.length === 0) {
    return {
      totalOutput: 0,
      totalTarget: 0,
      totalChecked: 0,
      totalDefects: 0,
      totalRejects: 0,
      dhu: null as number | null,
      rft: null as number | null,
      efficiency: null as number | null,
    };
  }

  let totalOutput = 0;
  let totalTarget = 0;
  let totalChecked = 0;
  let totalDefects = 0;
  let totalRejects = 0;
  let effSum = 0;
  let effCount = 0;
  let rftWeightedSum = 0;
  let rftWeight = 0;

  for (const r of records) {
    const out = Number(r.completedQuantity || 0);
    const tgt = calculateRecordTargetQty(r);
    const chk = calculateRecordCheckedQty(r);
    const def = Number(r.totalDefects || 0);
    const rej = Number(r.rejectQuantity || 0);

    totalOutput += out;
    totalTarget += tgt;
    totalChecked += chk;
    totalDefects += def;
    totalRejects += rej;

    if (typeof r.efficiencyPercent === 'number' && r.efficiencyPercent > 0) {
      effSum += r.efficiencyPercent;
      effCount += 1;
    } else if (tgt > 0 && out > 0) {
      effSum += Math.min(120, (out / tgt) * 100);
      effCount += 1;
    }

    if (chk > 0) {
      const recRft =
        typeof r.rftRate === 'number'
          ? r.rftRate
          : Math.max(0, Math.min(100, ((chk - def - rej) / chk) * 100));
      rftWeightedSum += recRft * chk;
      rftWeight += chk;
    }
  }

  const dhu = totalChecked > 0 ? Number(((totalDefects / totalChecked) * 100).toFixed(2)) : null;
  const rft = rftWeight > 0 ? Number((rftWeightedSum / rftWeight).toFixed(1)) : null;
  const efficiency = effCount > 0 ? Number((effSum / effCount).toFixed(1)) : null;

  return {
    totalOutput,
    totalTarget,
    totalChecked,
    totalDefects,
    totalRejects,
    dhu,
    rft,
    efficiency,
  };
}

function MiniSparkline({
  values,
  strokeColor,
  fillId,
}: {
  values: number[];
  strokeColor: string;
  fillId: string;
}) {
  const pts = values.length >= 2 ? values : [0, 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = max - min || 1;
  const w = 220;
  const h = 34;

  const coords = pts.map((v, idx) => {
    const x = (idx / Math.max(pts.length - 1, 1)) * w;
    const norm = max === min ? 0.55 : (v - min) / range;
    const y = h - 4 - norm * (h - 10);
    return { x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="w-full h-7 block overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${fillId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CircularRing({
  percent,
  label,
  strokeColor,
  trackColor,
  icon: Icon,
  iconBg,
  hasData,
  onClick,
}: {
  percent: number;
  label: string;
  strokeColor: string;
  trackColor: string;
  icon: React.ElementType;
  iconBg: string;
  hasData: boolean;
  onClick?: () => void;
}) {
  const size = 76;
  const strokeWidth = 6.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-2 p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
    >
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={hasData ? offset : circumference}
            strokeLinecap="round"
            className="transition-all duration-700"
          />
        </svg>
        <span className="absolute text-[13px] font-extrabold text-slate-900 dark:text-white tracking-tight">
          {hasData ? `${clamped.toFixed(1)}%` : '—'}
        </span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${iconBg}`}>
          <Icon className="w-3.5 h-3.5" />
        </span>
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 group-hover:text-blue-600 transition-colors">
          {label}
        </span>
      </div>
    </button>
  );
}

function FactorySkylineArt({ variant = 'watermark' }: { variant?: 'watermark' | 'banner' }) {
  if (variant === 'watermark') {
    return (
      <svg
        viewBox="0 0 420 110"
        fill="none"
        className="w-full h-full object-cover opacity-20 dark:opacity-15 pointer-events-none select-none"
        aria-hidden="true"
      >
        <path d="M40 105V52L95 36V105H40Z" fill="#64748b" fillOpacity="0.35" />
        <rect x="95" y="24" width="140" height="81" rx="2" fill="#475569" fillOpacity="0.4" />
        <path d="M235 42L315 58V105H235V42Z" fill="#64748b" fillOpacity="0.32" />
        <rect x="315" y="65" width="75" height="40" fill="#94a3b8" fillOpacity="0.28" />
        {[0, 1, 2, 3, 4, 5].map((col) => (
          <g key={col}>
            <rect x={106 + col * 20} y={36} width={13} height={11} rx="1" fill="#ffffff" fillOpacity="0.7" />
            <rect x={106 + col * 20} y={54} width={13} height={11} rx="1" fill="#ffffff" fillOpacity="0.7" />
            <rect x={106 + col * 20} y={72} width={13} height={11} rx="1" fill="#ffffff" fillOpacity="0.6" />
          </g>
        ))}
        <line x1="95" y1="24" x2="235" y2="24" stroke="#2563eb" strokeWidth="3" strokeOpacity="0.6" />
        <line x1="15" y1="105" x2="405" y2="105" stroke="#94a3b8" strokeWidth="1.5" strokeOpacity="0.5" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 120"
      fill="none"
      className="w-full h-full object-cover pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dash-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#dbeafe" />
        </linearGradient>
      </defs>
      <rect width="240" height="120" fill="url(#dash-sky-grad)" />
      <circle cx="195" cy="24" r="18" fill="#fef9c3" fillOpacity="0.65" />
      <path d="M26 104V46L108 26V104H26Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
      <path d="M108 26L212 48V104H108V26Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
      <path d="M26 52L108 33V41L26 59V52Z" fill="#2563eb" />
      <path d="M108 33L212 54V60L108 41V33Z" fill="#1d4ed8" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={36 + i * 17} y={64 - i * 3} width={11} height={11} rx="1" fill="#3b82f6" fillOpacity="0.7" />
          <rect x={36 + i * 17} y={81 - i * 2} width={11} height={11} rx="1" fill="#60a5fa" fillOpacity="0.65" />
          <rect x={118 + i * 21} y={58 + i * 3} width={14} height={10} rx="1" fill="#2563eb" fillOpacity="0.65" />
          <rect x={118 + i * 21} y={74 + i * 3} width={14} height={10} rx="1" fill="#3b82f6" fillOpacity="0.55" />
        </g>
      ))}
      <path d="M0 104Q80 96 160 102T240 100V120H0V104Z" fill="#16a34a" fillOpacity="0.75" />
      <path d="M0 110Q100 104 240 110V120H0V110Z" fill="#15803d" />
    </svg>
  );
}

export function DashboardView({
  inventory,
  inspections,
  productionOrders,
  orders = [],
  onNavigateTab,
}: DashboardViewProps) {
  const { user, can } = useErpAuth();
  const { appearance } = useAppearance();

  const [audits] = useLiveModuleData<QualityAudit[]>('audit_records', []);
  const [capas] = useLiveModuleData<CapaItem[]>('capa_records', []);
  const [kpis] = useLiveModuleData<KpiMetric[]>('kpi_metrics', [], 'erp_kpis_v1');

  const [liveProductionRecords, setLiveProductionRecords] = useState<ProductionOrder[]>(productionOrders);
  const [liveBuyerOrders, setLiveBuyerOrders] = useState<BuyerOrder[]>(orders);
  const [liveInspections, setLiveInspections] = useState<InspectionRecord[]>(inspections);

  useEffect(() => {
    setLiveProductionRecords(productionOrders);
  }, [productionOrders]);

  useEffect(() => {
    setLiveBuyerOrders(orders);
  }, [orders]);

  useEffect(() => {
    setLiveInspections(inspections);
  }, [inspections]);

  useEffect(() => {
    let isMounted = true;
    const fetchLiveProduction = async () => {
      try {
        const res = await fetch('/api/production-records', {
          cache: 'no-store',
          headers: getClientAuthHeaders(),
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const list = Array.isArray(json?.records)
          ? json.records
          : Array.isArray(json?.orders)
            ? json.orders
            : Array.isArray(json?.data)
              ? json.data
              : null;
        if (isMounted && list) {
          setLiveProductionRecords(list);
        }
      } catch { }
    };

    const handleSync = () => {
      try {
        const latest = getProductionRecords();
        if (Array.isArray(latest) && latest.length >= 0) {
          setLiveProductionRecords(latest);
        }
      } catch { }
      fetchLiveProduction();
    };
    window.addEventListener('erp_production_records_updated', handleSync);
    window.addEventListener('erp_live_reconnected', fetchLiveProduction);
    return () => {
      isMounted = false;
      window.removeEventListener('erp_production_records_updated', handleSync);
      window.removeEventListener('erp_live_reconnected', fetchLiveProduction);
    };
  }, []);

  // Real-time live sync for Buyer & Order records across devices/tabs
  useEffect(() => {
    let isMounted = true;
    const fetchLiveOrders = async () => {
      try {
        const res = await fetch('/api/buyer-orders', {
          cache: 'no-store',
          headers: getClientAuthHeaders(),
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const list = Array.isArray(json?.orders)
          ? json.orders
          : Array.isArray(json?.data)
            ? json.data
            : null;
        if (isMounted && list) {
          setLiveBuyerOrders(list);
        }
      } catch { }
    };

    const handleOrdersUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (Array.isArray(detail)) {
        setLiveBuyerOrders(detail);
      } else {
        fetchLiveOrders();
      }
    };

    window.addEventListener('erp_buyer_orders_updated', handleOrdersUpdated);
    window.addEventListener('erp_module_buyer_orders_updated', handleOrdersUpdated);
    window.addEventListener('erp_live_reconnected', fetchLiveOrders);
    return () => {
      isMounted = false;
      window.removeEventListener('erp_buyer_orders_updated', handleOrdersUpdated);
      window.removeEventListener('erp_module_buyer_orders_updated', handleOrdersUpdated);
      window.removeEventListener('erp_live_reconnected', fetchLiveOrders);
    };
  }, []);

  // Real-time live sync for QMS Inspections across devices/tabs
  useEffect(() => {
    let isMounted = true;
    const fetchLiveInspections = async () => {
      try {
        const res = await fetch('/api/qms/inspections', {
          cache: 'no-store',
          headers: getClientAuthHeaders(),
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const list = Array.isArray(json?.inspections)
          ? json.inspections
          : Array.isArray(json?.records)
            ? json.records
            : Array.isArray(json?.data)
              ? json.data
              : null;
        if (isMounted && list) {
          setLiveInspections(list);
        }
      } catch { }
    };

    const handleInspectionsUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (Array.isArray(detail)) {
        setLiveInspections(detail);
      } else {
        fetchLiveInspections();
      }
    };

    window.addEventListener('erp_inspections_updated', handleInspectionsUpdated);
    window.addEventListener('erp_module_qms_inspections_updated', handleInspectionsUpdated);
    window.addEventListener('erp_live_reconnected', fetchLiveInspections);
    return () => {
      isMounted = false;
      window.removeEventListener('erp_inspections_updated', handleInspectionsUpdated);
      window.removeEventListener('erp_module_qms_inspections_updated', handleInspectionsUpdated);
      window.removeEventListener('erp_live_reconnected', fetchLiveInspections);
    };
  }, []);

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Top Global Dashboard Date Filter (All | Today | Yesterday | This Week | This Month | This Year | Custom Range)
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  const [overviewRange, setOverviewRange] = useState<OverviewRange>('today');
  const [hoveredOverviewIdx, setHoveredOverviewIdx] = useState<number | null>(null);
  const [hourlySectionFilter, setHourlySectionFilter] = useState<string>('ALL');
  const [hourlyLineFilter, setHourlyLineFilter] = useState<string>('ALL');
  const [qualityTrendDays, setQualityTrendDays] = useState<7 | 14 | 30>(7);
  const [hoveredQualityIdx, setHoveredQualityIdx] = useState<number | null>(null);

  const todayISO = useMemo(() => formatDateISO(now), [now]);
  const yesterdayISO = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    return formatDateISO(d);
  }, [now]);

  const activeDateRange = useMemo(() => {
    if (datePreset === 'all') return { start: '', end: '' };
    if (datePreset === 'today') return { start: todayISO, end: todayISO };
    if (datePreset === 'yesterday') return { start: yesterdayISO, end: yesterdayISO };
    if (datePreset === 'week') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { start: formatDateISO(start), end: todayISO };
    }
    if (datePreset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: formatDateISO(start), end: todayISO };
    }
    if (datePreset === 'year') {
      const start = new Date(now.getFullYear(), 0, 1);
      return { start: formatDateISO(start), end: todayISO };
    }
    return { start: customStartDate, end: customEndDate };
  }, [datePreset, todayISO, yesterdayISO, now, customStartDate, customEndDate]);

  const isInActiveRange = (rawDate?: string) => {
    const { start, end } = activeDateRange;
    if (!start && !end) return true;
    const d = rawDate ? String(rawDate).split('T')[0] : '';
    if (!d) return false;
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  };

  const allProd = useMemo(() => {
    if (!activeDateRange.start && !activeDateRange.end) return liveProductionRecords;
    return liveProductionRecords.filter((r) => isInActiveRange(getRecordDateStr(r)));
  }, [liveProductionRecords, activeDateRange]);

  const filteredBuyerOrders = useMemo(() => {
    const { start, end } = activeDateRange;
    if (!start && !end) return liveBuyerOrders;
    return liveBuyerOrders.filter((o) => {
      const created = (o as any).createdAt ? String((o as any).createdAt).split('T')[0] : '';
      const ship = o.shipDate ? o.shipDate.split('T')[0] : '';
      const cut = o.cuttingStartDate ? o.cuttingStartDate.split('T')[0] : '';
      return isInActiveRange(created) || isInActiveRange(ship) || isInActiveRange(cut);
    });
  }, [liveBuyerOrders, activeDateRange]);

  const filteredInspections = useMemo(() => {
    if (!activeDateRange.start && !activeDateRange.end) return liveInspections;
    return liveInspections.filter((rec) =>
      isInActiveRange((rec as any).inspectionDate || rec.createdAt)
    );
  }, [liveInspections, activeDateRange]);

  const filteredAudits = useMemo(() => {
    if (!activeDateRange.start && !activeDateRange.end) return audits;
    return audits.filter((a) => isInActiveRange(a.auditDate));
  }, [audits, activeDateRange]);

  // Real-time Buyer & Order summary metrics (Total Order Qty, Total Styles, Total POs)
  const buyerOrderMetrics = useMemo(() => {
    const totalOrderQty = filteredBuyerOrders.reduce(
      (sum, o) => sum + Number(o.orderQuantity || 0),
      0
    );
    const uniqueStyles = new Set(
      filteredBuyerOrders
        .map((o) => (o.styleNumber || o.styleDescription || '').trim().toUpperCase())
        .filter(Boolean)
    );
    const uniquePos = new Set(
      filteredBuyerOrders
        .map((o) => (o.orderNumber || o.id || '').trim().toUpperCase())
        .filter(Boolean)
    );
    return {
      totalOrderQty,
      totalStyles: uniqueStyles.size,
      totalPos: uniquePos.size,
    };
  }, [filteredBuyerOrders]);

  const todayProdRecords = useMemo(
    () => allProd.filter((r) => getRecordDateStr(r) === todayISO),
    [allProd, todayISO]
  );

  const yesterdayProdRecords = useMemo(
    () => allProd.filter((r) => getRecordDateStr(r) === yesterdayISO),
    [allProd, yesterdayISO]
  );

  const latestProdDate = useMemo(() => {
    const dates = allProd
      .map(getRecordDateStr)
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));
    return dates[0] || todayISO;
  }, [allProd, todayISO]);

  const kpiProdRecords = todayProdRecords.length > 0 ? todayProdRecords : allProd;
  const isShowingTodayProd = todayProdRecords.length > 0;

  const currentQuality = useMemo(() => computeQualityStats(kpiProdRecords), [kpiProdRecords]);
  const prevQuality = useMemo(() => computeQualityStats(yesterdayProdRecords), [yesterdayProdRecords]);

  // Real-time Sewing & Finishing KPI summaries across all live production records
  const sewingSummary = useMemo(
    () => computeQualityStats(allProd.filter(isSewingSectionRecord)),
    [allProd]
  );
  const finishingSummary = useMemo(
    () => computeQualityStats(allProd.filter(isFinishingSectionRecord)),
    [allProd]
  );

  const prodTodayQty = currentQuality.totalOutput;
  const prodTodayTarget = currentQuality.totalTarget;
  const prodAchievementPct =
    prodTodayTarget > 0 ? Number(((prodTodayQty / prodTodayTarget) * 100).toFixed(1)) : 0;

  const currentDhu = currentQuality.dhu;
  const dhuDelta =
    currentDhu !== null && prevQuality.dhu !== null
      ? Number((currentDhu - prevQuality.dhu).toFixed(2))
      : null;

  const currentRft = currentQuality.rft;
  const rftDelta =
    currentRft !== null && prevQuality.rft !== null
      ? Number((currentRft - prevQuality.rft).toFixed(1))
      : null;

  // Real-time Final Inspection Quantities (Total, Pass, Recheck, Fail)
  const inspectionMetrics = useMemo(() => {
    const finalOnly = filteredInspections.filter((i) => {
      const t = String(i.inspectionType || '').toUpperCase();
      const s = String(i.stage || '').toUpperCase();
      return t === 'FINAL' || s.includes('FINAL');
    });

    let totalQty = 0;
    let passQty = 0;
    let recheckQty = 0;
    let failQty = 0;

    for (const rec of finalOnly) {
      const qty = Number(rec.lotQuantity || rec.orderQuantity || rec.sampleSize || 0);
      totalQty += qty;
      const st = String(rec.status || '').toUpperCase();
      if (st === 'PASSED' || st === 'PASS' || st === 'APPROVED') {
        passQty += qty;
      } else if (st === 'CONDITIONAL_PASS' || st === 'RECHECK' || st === 'HOLD') {
        recheckQty += qty;
      } else if (st === 'REJECTED' || st === 'FAILED' || st === 'FAIL') {
        failQty += qty;
      }
    }

    return {
      totalQty,
      passQty,
      recheckQty,
      failQty,
      totalRecords: finalOnly.length,
    };
  }, [filteredInspections]);

  const auditMetrics = useMemo(() => {
    const total = filteredAudits.length;
    if (total === 0) {
      return {
        passRate: null as number | null,
        total: 0,
        passed: 0,
        major: 0,
        minor: 0,
        pending: 0,
        sparkline: [0, 0],
      };
    }

    let passed = 0;
    let major = 0;
    let minor = 0;
    let pending = 0;

    for (const a of filteredAudits) {
      const isPass =
        a.isPassed === true ||
        a.verdict === 'PASSED_GRADE_A' ||
        a.verdict === 'PASSED_WITH_OBSERVATIONS' ||
        a.approvalStatus === 'APPROVED';
      if (isPass) passed += 1;
      if (a.approvalStatus === 'PENDING' || a.verdict === 'ACTION_PLAN_REQUIRED') {
        pending += 1;
      }
      major += Number(a.majorNCs || 0);
      minor += Number(a.minorNCs || 0);
    }

    const passRate = Number(((passed / total) * 100).toFixed(0));
    const ordered = [...filteredAudits]
      .sort((a, b) => (a.auditDate || '').localeCompare(b.auditDate || ''))
      .slice(-8);
    const sparkline = ordered.map((a) => Number(a.scorePercentage ?? (a.isPassed ? 100 : 75)));

    return { passRate, total, passed, major, minor, pending, sparkline };
  }, [filteredAudits]);

  const dailyProdSeries = useMemo(() => {
    const byDate = new Map<string, ProductionOrder[]>();
    for (const r of allProd) {
      const d = getRecordDateStr(r);
      if (!d) continue;
      const arr = byDate.get(d) || [];
      arr.push(r);
      byDate.set(d, arr);
    }
    const sortedDates = Array.from(byDate.keys()).sort();
    return sortedDates.map((date) => {
      const stats = computeQualityStats(byDate.get(date) || []);
      return { date, ...stats };
    });
  }, [allProd]);

  const dhuSparkline = useMemo(() => {
    const vals = dailyProdSeries.slice(-10).map((d) => d.dhu ?? 0);
    if (vals.length === 1) return [vals[0], vals[0]];
    return vals;
  }, [dailyProdSeries]);

  const rftSparkline = useMemo(() => {
    const vals = dailyProdSeries.slice(-10).map((d) => d.rft ?? 0);
    if (vals.length === 1) return [vals[0], vals[0]];
    return vals;
  }, [dailyProdSeries]);

  const overviewSeries = useMemo(() => {
    if (overviewRange === 'today') {
      const slots = [8, 10, 12, 14, 16, 18, 20];
      const labels = ['8AM', '10AM', '12PM', '2PM', '4PM', '6PM', '8PM'];
      const dayRecords = allProd.filter((r) => getRecordDateStr(r) === latestProdDate);
      const bucketOutput = new Array(slots.length).fill(0);
      const bucketTarget = new Array(slots.length).fill(0);
      let hasHourly = false;

      for (const rec of dayRecords) {
        if (rec.hourlyReports && rec.hourlyReports.length > 0) {
          hasHourly = true;
          for (const hr of rec.hourlyReports) {
            const h = parseHourNumber(hr.hourSlot || hr.timeSlot || hr.hour);
            const qty = Number(hr.passedQty ?? hr.actual ?? hr.checkedQty ?? 0);
            const tgt = Number(hr.targetQty ?? hr.target ?? 0);
            let idx = slots.length - 1;
            if (h !== null) {
              if (h <= 9) idx = 0;
              else if (h <= 11) idx = 1;
              else if (h <= 13) idx = 2;
              else if (h <= 15) idx = 3;
              else if (h <= 17) idx = 4;
              else if (h <= 19) idx = 5;
              else idx = 6;
            }
            bucketOutput[idx] += qty;
            bucketTarget[idx] += tgt;
          }
        }
      }

      if (hasHourly) {
        let cumOut = 0;
        let cumTgt = 0;
        const totalDayTarget =
          dayRecords.reduce((s, r) => s + calculateRecordTargetQty(r), 0) ||
          bucketTarget.reduce((s, v) => s + v, 0);
        return labels.map((label, i) => {
          cumOut += bucketOutput[i];
          cumTgt += bucketTarget[i];
          return {
            label,
            production: cumOut,
            target: totalDayTarget || cumTgt,
          };
        });
      }

      const totalOut = dayRecords.reduce((s, r) => s + Number(r.completedQuantity || 0), 0);
      const totalTgt = dayRecords.reduce((s, r) => s + calculateRecordTargetQty(r), 0);
      if (totalOut === 0 && totalTgt === 0) {
        return labels.map((label) => ({ label, production: 0, target: 0 }));
      }
      return labels.map((label, i) => ({
        label,
        production: Math.round((totalOut * (i + 1)) / labels.length),
        target: totalTgt,
      }));
    }

    if (overviewRange === 'week') {
      const points: { label: string; production: number; target: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const iso = formatDateISO(d);
        const recs = allProd.filter((r) => getRecordDateStr(r) === iso);
        points.push({
          label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          production: recs.reduce((s, r) => s + Number(r.completedQuantity || 0), 0),
          target: recs.reduce((s, r) => s + calculateRecordTargetQty(r), 0),
        });
      }
      return points;
    }

    if (overviewRange === 'month') {
      const year = now.getFullYear();
      const month = now.getMonth();
      const weeks = [
        { label: 'Wk 1', start: 1, end: 7 },
        { label: 'Wk 2', start: 8, end: 14 },
        { label: 'Wk 3', start: 15, end: 21 },
        { label: 'Wk 4', start: 22, end: 31 },
      ];
      return weeks.map((wk) => {
        const recs = allProd.filter((r) => {
          const ds = getRecordDateStr(r);
          if (!ds) return false;
          const dt = new Date(`${ds}T00:00:00`);
          return dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() >= wk.start && dt.getDate() <= wk.end;
        });
        return {
          label: wk.label,
          production: recs.reduce((s, r) => s + Number(r.completedQuantity || 0), 0),
          target: recs.reduce((s, r) => s + calculateRecordTargetQty(r), 0),
        };
      });
    }

    const year = now.getFullYear();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months.map((mLabel, mIdx) => {
      const recs = allProd.filter((r) => {
        const ds = getRecordDateStr(r);
        if (!ds) return false;
        const dt = new Date(`${ds}T00:00:00`);
        return dt.getFullYear() === year && dt.getMonth() === mIdx;
      });
      return {
        label: mLabel,
        production: recs.reduce((s, r) => s + Number(r.completedQuantity || 0), 0),
        target: recs.reduce((s, r) => s + calculateRecordTargetQty(r), 0),
      };
    });
  }, [overviewRange, allProd, latestProdDate, now]);

  const deptPerformance = useMemo(() => {
    const calcScore = (recs: ProductionOrder[]) => {
      if (recs.length === 0) return { score: 0, hasData: false };
      const st = computeQualityStats(recs);
      if (st.rft !== null) return { score: st.rft, hasData: true };
      if (st.totalTarget > 0) {
        return { score: Math.min(100, Number(((st.totalOutput / st.totalTarget) * 100).toFixed(1))), hasData: true };
      }
      if (st.efficiency !== null) return { score: Math.min(100, st.efficiency), hasData: true };
      return { score: 0, hasData: false };
    };

    const sewingRecs = allProd.filter(isSewingSectionRecord);
    const finishingRecs = allProd.filter(isFinishingSectionRecord);
    const packingRecs = allProd.filter(isPackingSectionRecord);

    return {
      sewing: calcScore(sewingRecs),
      finishing: calcScore(finishingRecs),
      packing: calcScore(packingRecs),
      overall: calcScore(allProd),
    };
  }, [allProd]);

  const liveAlerts = useMemo(() => {
    const items: Array<{
      id: string;
      severity: 'critical' | 'info' | 'success';
      title: string;
      subtitle: string;
      time: string;
      targetTab: string;
    }> = [];

    const highDhuRecs = [...allProd]
      .filter((r) => {
        const chk = calculateRecordCheckedQty(r);
        const dhu = chk > 0 ? ((r.totalDefects || 0) / chk) * 100 : r.dhuRate || 0;
        return dhu > 2.0;
      })
      .sort((a, b) => (b.dhuRate || 0) - (a.dhuRate || 0));

    if (highDhuRecs.length > 0) {
      const top = highDhuRecs[0];
      const chk = calculateRecordCheckedQty(top);
      const dhuVal = chk > 0 ? (((top.totalDefects || 0) / chk) * 100).toFixed(1) : (top.dhuRate || 0).toFixed(1);
      items.push({
        id: `dhu-${top.id}`,
        severity: 'critical',
        title: `Quality Alert: DHU reached ${dhuVal}%`,
        subtitle: `${top.sewingLine || top.section || 'Production Line'} • Keep monitoring`,
        time: formatRelativeTime(top.createdAt || top.recordDate),
        targetTab: 'production',
      });
    }

    const openCapas = capas.filter((c) => {
      const st = String(c.status || '').toUpperCase();
      return st !== 'CLOSED' && st !== 'VERIFIED';
    });
    if (openCapas.length > 0) {
      const topCapa = openCapas[0];
      items.push({
        id: `capa-${topCapa.id}`,
        severity: 'critical',
        title: `${openCapas.length} Open CAPA Action${openCapas.length > 1 ? 's' : ''}`,
        subtitle: topCapa.issueTitle || topCapa.capaNumber || 'Corrective action in progress',
        time: topCapa.targetCompletionDate || 'Active',
        targetTab: 'capa',
      });
    }

    if (audits.length > 0) {
      const upcoming = audits.find((a) => a.approvalStatus === 'PENDING' || a.nextAuditDate) || audits[0];
      items.push({
        id: `audit-${upcoming.id}`,
        severity: 'info',
        title: upcoming.approvalStatus === 'PENDING' ? 'Audit Pending Review' : 'Audit Scheduled',
        subtitle: `${upcoming.standard || 'QMS Audit'} (${upcoming.auditCode})`,
        time: upcoming.nextAuditDate || upcoming.auditDate || 'Scheduled',
        targetTab: 'audit',
      });
    }

    const lowStock = inventory.filter(
      (item) => Number(item.quantityMeters || 0) <= Number(item.reorderLevel || 0) && Number(item.reorderLevel || 0) > 0
    );
    if (lowStock.length > 0 && items.length < 3) {
      items.push({
        id: `inv-low-${lowStock[0].id}`,
        severity: 'info',
        title: `Low Stock: ${lowStock.length} Material${lowStock.length > 1 ? 's' : ''}`,
        subtitle: lowStock[0].fabricType || lowStock[0].sku || 'Reorder threshold reached',
        time: 'Inventory',
        targetTab: 'inventory',
      });
    }

    if (prodTodayTarget > 0 && prodAchievementPct >= 90) {
      items.push({
        id: 'prod-target-hit',
        severity: 'success',
        title: prodAchievementPct >= 100 ? 'Production Target Achieved' : `Production at ${prodAchievementPct}% Target`,
        subtitle: `${prodTodayQty.toLocaleString()} / ${prodTodayTarget.toLocaleString()} pcs completed`,
        time: isShowingTodayProd ? 'Today' : latestProdDate,
        targetTab: 'production',
      });
    }

    return items.slice(0, 4);
  }, [allProd, capas, audits, inventory, prodTodayTarget, prodAchievementPct, prodTodayQty, isShowingTodayProd, latestProdDate]);

  const hourlyComparison = useMemo(() => {
    const slots = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
    const xTicks = ['8AM', '10AM', '12PM', '2PM', '4PM', '6PM', '8PM'];
    const dayRecs = allProd.filter((r) => getRecordDateStr(r) === latestProdDate);
    const sewingRecs = dayRecs.filter(isSewingSectionRecord);
    const finishingRecs = dayRecs.filter(isFinishingSectionRecord);

    const buildCumulative = (recs: ProductionOrder[]) => {
      const hourlyBuckets = new Array(slots.length).fill(0);
      let foundHourly = false;
      for (const rec of recs) {
        if (rec.hourlyReports && rec.hourlyReports.length > 0) {
          foundHourly = true;
          for (const hr of rec.hourlyReports) {
            const h = parseHourNumber(hr.hourSlot || hr.timeSlot || hr.hour);
            const qty = Number(hr.passedQty ?? hr.actual ?? hr.checkedQty ?? 0);
            const idx = h !== null ? Math.max(0, Math.min(slots.length - 1, h - 8)) : slots.length - 1;
            hourlyBuckets[idx] += qty;
          }
        }
      }
      if (foundHourly) {
        let run = 0;
        return hourlyBuckets.map((v) => {
          run += v;
          return run;
        });
      }
      const total = recs.reduce((s, r) => s + Number(r.completedQuantity || 0), 0);
      if (total === 0) return new Array(slots.length).fill(0);
      return slots.map((_, i) => Math.round((total * (i + 1)) / slots.length));
    };

    const sewing = buildCumulative(sewingRecs);
    const finishing = buildCumulative(finishingRecs);
    return {
      xTicks,
      sewing,
      finishing,
      sewingTotal: sewing[sewing.length - 1] || 0,
      finishingTotal: finishing[finishing.length - 1] || 0,
      hasData: (sewing[sewing.length - 1] || 0) > 0 || (finishing[finishing.length - 1] || 0) > 0,
    };
  }, [allProd, latestProdDate]);

  // Top 5 Defects aggregated live from Production Records (respecting top Date Filter)
  const top5Defects = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();

    const addDefect = (rawName: string | undefined, qty: number) => {
      const cleaned = (rawName || '').trim();
      if (!cleaned || !Number.isFinite(qty) || qty <= 0) return;
      const key = cleaned.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += qty;
      } else {
        counts.set(key, { label: cleaned, count: qty });
      }
    };

    for (const rec of allProd) {
      let addedFromHourly = false;
      if (Array.isArray(rec.hourlyReports) && rec.hourlyReports.length > 0) {
        for (const hr of rec.hourlyReports) {
          if (Array.isArray(hr.defectBreakdown) && hr.defectBreakdown.length > 0) {
            for (const item of hr.defectBreakdown) {
              const q = Number(item.count) || 0;
              if (q > 0 && item.defectType) {
                addDefect(item.defectType, q);
                addedFromHourly = true;
              }
            }
          } else if (hr.topDefect && (Number(hr.defectQty) || 0) > 0) {
            addDefect(hr.topDefect, Number(hr.defectQty) || 0);
            addedFromHourly = true;
          }
        }
      }

      if (!addedFromHourly && Array.isArray(rec.top3Defects) && rec.top3Defects.length > 0) {
        for (const d of rec.top3Defects) {
          addDefect(d.defectType, Number(d.count) || 0);
        }
      }
    }

    const sorted = Array.from(counts.values()).sort((a, b) => b.count - a.count);
    const totalDefects = sorted.reduce((sum, item) => sum + item.count, 0);
    const top5 = sorted.slice(0, 5);
    const maxCount = top5[0]?.count || 1;

    return {
      items: top5.map((item, idx) => ({
        rank: idx + 1,
        name: item.label,
        count: item.count,
        sharePct: totalDefects > 0 ? (item.count / totalDefects) * 100 : 0,
        barPct: Math.max(8, (item.count / maxCount) * 100),
      })),
      totalDefects,
      uniqueTypes: sorted.length,
    };
  }, [allProd]);

  const qualityTrendSeries = useMemo(() => {
    const barsCount = qualityTrendDays === 7 ? 7 : qualityTrendDays === 14 ? 7 : 6;
    const stepDays = Math.max(1, Math.floor(qualityTrendDays / barsCount));
    const result: {
      label: string;
      value: number | null;
      dhu: number | null;
      rejects: number;
      hasData: boolean;
    }[] = [];

    for (let b = barsCount - 1; b >= 0; b--) {
      const endD = new Date(now);
      endD.setDate(endD.getDate() - b * stepDays);
      const startD = new Date(endD);
      startD.setDate(startD.getDate() - (stepDays - 1));
      const startIso = formatDateISO(startD);
      const endIso = formatDateISO(endD);

      const recs = allProd.filter((r) => {
        const d = getRecordDateStr(r);
        return d && d >= startIso && d <= endIso;
      });
      const st = computeQualityStats(recs);
      result.push({
        label: endD.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: st.rft,
        dhu: st.dhu,
        rejects: st.totalRejects,
        hasData: recs.length > 0 && (st.rft !== null || st.dhu !== null || st.totalRejects > 0),
      });
    }
    return result;
  }, [allProd, qualityTrendDays, now]);

  const qualityTrendSummary = useMemo(() => {
    const rftVals = qualityTrendSeries.map((d) => d.value).filter((v): v is number => v !== null);
    const dhuVals = qualityTrendSeries.map((d) => d.dhu).filter((v): v is number => v !== null);
    const totalRejects = qualityTrendSeries.reduce((sum, d) => sum + d.rejects, 0);
    const avgRft = rftVals.length > 0 ? Number((rftVals.reduce((a, b) => a + b, 0) / rftVals.length).toFixed(1)) : null;
    const avgDhu = dhuVals.length > 0 ? Number((dhuVals.reduce((a, b) => a + b, 0) / dhuVals.length).toFixed(1)) : null;
    const maxDhu = Math.max(5, ...dhuVals);
    const maxRejects = Math.max(5, ...qualityTrendSeries.map((d) => d.rejects));
    return { avgRft, avgDhu, totalRejects, maxDhu, maxRejects };
  }, [qualityTrendSeries]);

  const monthlyKpis = useMemo(() => {
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const monthRecs = allProd.filter((r) => {
      const ds = getRecordDateStr(r);
      if (!ds) return false;
      const dt = new Date(`${ds}T00:00:00`);
      return dt.getFullYear() === curYear && dt.getMonth() === curMonth;
    });
    const pool = monthRecs.length > 0 ? monthRecs : allProd;
    const st = computeQualityStats(pool);

    const byLine = new Map<string, number[]>();
    for (const r of pool) {
      const key = r.lineId || r.sewingLine || r.id;
      const tgt = calculateRecordTargetQty(r);
      const eff =
        typeof r.efficiencyPercent === 'number' && r.efficiencyPercent > 0
          ? r.efficiencyPercent
          : tgt > 0
            ? Math.min(120, ((r.completedQuantity || 0) / tgt) * 100)
            : 0;
      if (eff > 0) {
        const arr = byLine.get(key) || [];
        arr.push(eff);
        byLine.set(key, arr);
      }
    }
    let lineEffAvg: number | null = null;
    if (byLine.size > 0) {
      let sum = 0;
      byLine.forEach((vals) => {
        sum += vals.reduce((a, b) => a + b, 0) / vals.length;
      });
      lineEffAvg = Number((sum / byLine.size).toFixed(1));
    }

    let onTimeDelivery: number | null = null;
    if (liveBuyerOrders.length > 0) {
      const onSchedule = liveBuyerOrders.filter((o) => {
        if (o.status === 'SHIPPED') return true;
        if (!o.shipDate) return true;
        return o.shipDate.split('T')[0] >= todayISO;
      }).length;
      onTimeDelivery = Number(((onSchedule / liveBuyerOrders.length) * 100).toFixed(1));
    }

    return {
      overallEfficiency: st.efficiency,
      lineEfficiency: lineEffAvg,
      onTimeDelivery,
    };
  }, [allProd, liveBuyerOrders, now, todayISO]);

  const keyInsights = useMemo(() => {
    const bullets: Array<{ text: string; tone: 'emerald' | 'amber' | 'blue' }> = [];

    if (allProd.length === 0 && inspections.length === 0 && audits.length === 0) {
      return [
        { text: 'Welcome to your live ERP dashboard — start adding Production or Buyer Order records.', tone: 'blue' as const },
        { text: 'All KPIs, charts, and department rings sync automatically in real time.', tone: 'emerald' as const },
        { text: 'No active quality alerts or overdue CAPA items.', tone: 'emerald' as const },
      ];
    }

    if (prodTodayTarget > 0) {
      if (prodAchievementPct >= 90) {
        bullets.push({
          text: `Production is on track at ${prodAchievementPct}% of target (${prodTodayQty.toLocaleString()} pcs).`,
          tone: 'emerald',
        });
      } else {
        bullets.push({
          text: `Production currently at ${prodAchievementPct}% of target — ${(prodTodayTarget - prodTodayQty).toLocaleString()} pcs remaining.`,
          tone: 'amber',
        });
      }
    } else {
      bullets.push({
        text: `${allProd.length} production record${allProd.length === 1 ? '' : 's'} logged across active factory lines.`,
        tone: 'blue',
      });
    }

    if (currentDhu !== null && currentRft !== null) {
      if (currentDhu <= 3.0 && currentRft >= 95) {
        bullets.push({
          text: `Quality performance remains strong with ${currentRft}% RFT and ${currentDhu}% DHU.`,
          tone: 'emerald',
        });
      } else {
        bullets.push({
          text: `Quality watch: DHU is ${currentDhu}% with ${currentRft}% RFT — review line defect hotspots.`,
          tone: 'amber',
        });
      }
    } else {
      bullets.push({
        text: 'Log hourly QC defects in Production to monitor real-time DHU & RFT trends.',
        tone: 'blue',
      });
    }

    const criticalAlerts = liveAlerts.filter((a) => a.severity === 'critical').length;
    if (criticalAlerts === 0) {
      bullets.push({
        text: 'No critical quality alerts or overdue escalations right now.',
        tone: 'emerald',
      });
    } else {
      bullets.push({
        text: `${criticalAlerts} active alert${criticalAlerts > 1 ? 's' : ''} require supervisor review.`,
        tone: 'amber',
      });
    }

    return bullets;
  }, [allProd.length, inspections.length, audits.length, prodTodayTarget, prodAchievementPct, prodTodayQty, currentDhu, currentRft, liveAlerts]);

  const overviewChart = useMemo(() => {
    const w = 520;
    const h = 195;
    const padL = 42;
    const padR = 26;
    const padT = 24;
    const padB = 28;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const maxVal = Math.max(
      10,
      ...overviewSeries.map((p) => Math.max(p.production, p.target))
    );
    const yMax = Math.ceil((maxVal * 1.2) / 10) * 10;

    const pts = overviewSeries.map((p, idx) => {
      const x = padL + (idx / Math.max(overviewSeries.length - 1, 1)) * innerW;
      const yProd = padT + innerH - (p.production / yMax) * innerH;
      const yTgt = padT + innerH - (p.target / yMax) * innerH;
      return { ...p, x, yProd, yTgt };
    });

    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yProd.toFixed(1)}`)
      .join(' ');
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
        : '';
    const targetPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yTgt.toFixed(1)}`)
      .join(' ');

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
      val: Math.round(yMax * f),
      y: padT + innerH - f * innerH,
    }));

    return { w, h, padL, padR, padT, padB, innerW, innerH, pts, linePath, areaPath, targetPath, yTicks };
  }, [overviewSeries]);

  // Dynamic Section & Line filter options for Hourly Grouped Bar Chart (date controlled by top Dashboard filter)
  const hourlySectionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of allProd) {
      if (r.section && r.section.trim()) set.add(r.section.trim());
    }
    return Array.from(set).sort();
  }, [allProd]);

  const hourlyLineOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of allProd) {
      if (hourlySectionFilter !== 'ALL' && (r.section || '').trim() !== hourlySectionFilter) continue;
      const lbl = (r.sewingLine || r.lineId || '').trim();
      if (lbl) set.add(lbl);
    }
    return Array.from(set).sort();
  }, [allProd, hourlySectionFilter]);

  // Dynamic Hour-by-Hour Grouped Bar Chart Series synced directly from production hourlyReports
  // Respects top global Dashboard Date Filter (All | Today | Yesterday | This Week | This Month | This Year | Custom)
  // Automatically includes EVERY recorded hour (8AM, 9AM, 10AM, ... and >10h OT slots!)
  const hourlyGroupedBars = useMemo(() => {
    const isFiltered = hourlySectionFilter !== 'ALL' || hourlyLineFilter !== 'ALL';
    const pool = allProd;

    const primaryRecs = !isFiltered
      ? pool.filter(isSewingSectionRecord)
      : pool.filter((r) => {
        const matchSec =
          hourlySectionFilter === 'ALL' || (r.section || '').trim() === hourlySectionFilter;
        const lineName = (r.sewingLine || r.lineId || '').trim();
        const matchLine = hourlyLineFilter === 'ALL' || lineName === hourlyLineFilter;
        return matchSec && matchLine;
      });

    const secondaryRecs = !isFiltered ? pool.filter(isFinishingSectionRecord) : primaryRecs;
    const relevantRecs = !isFiltered ? [...primaryRecs, ...secondaryRecs] : primaryRecs;

    // 1. Discover EVERY hour slot present in the matching production records
    const slotMetaMap = new Map<
      string,
      { key: string; label: string; hourNum: number | null; isOt: boolean; firstSeen: number }
    >();
    let seenCounter = 0;

    for (const rec of relevantRecs) {
      if (rec.hourlyReports && rec.hourlyReports.length > 0) {
        rec.hourlyReports.forEach((hr, idx) => {
          const info = extractHourSlotInfo(hr, idx);
          if (!slotMetaMap.has(info.key)) {
            slotMetaMap.set(info.key, { ...info, firstSeen: seenCounter++ });
          }
        });
      }
    }

    // If no hourlyReports exist yet, fall back to standard 8-hour shift slots (8AM..4PM)
    const hasRecordedHourly = slotMetaMap.size > 0;
    let orderedSlots: Array<{ key: string; label: string; hourNum: number | null; isOt: boolean }>;

    if (hasRecordedHourly) {
      const rawSlots = Array.from(slotMetaMap.values());
      const hasEvening = rawSlots.some((s) => s.hourNum !== null && s.hourNum >= 18);
      orderedSlots = rawSlots
        .sort((a, b) => {
          if (a.hourNum !== null && b.hourNum !== null) {
            const aOrder = hasEvening && a.hourNum < 6 ? a.hourNum + 24 : a.hourNum;
            const bOrder = hasEvening && b.hourNum < 6 ? b.hourNum + 24 : b.hourNum;
            return aOrder - bOrder;
          }
          if (a.hourNum !== null) return -1;
          if (b.hourNum !== null) return 1;
          return a.firstSeen - b.firstSeen;
        })
        .map(({ key, label, hourNum, isOt }) => ({ key, label, hourNum, isOt }));
    } else {
      const defaultHours = [8, 9, 10, 11, 12, 14, 15, 16];
      orderedSlots = defaultHours.map((h) => ({
        key: `h:${h}`,
        label: formatHourLabel(h),
        hourNum: h,
        isOt: false,
      }));
    }

    // 2. Aggregate exact per-hour values for Primary & Secondary series
    const aggregateBySlot = (recs: ProductionOrder[], mode: 'actual' | 'target') => {
      const totals = new Map<string, number>();
      let usedHourly = false;
      for (const rec of recs) {
        if (rec.hourlyReports && rec.hourlyReports.length > 0) {
          usedHourly = true;
          rec.hourlyReports.forEach((hr, idx) => {
            const info = extractHourSlotInfo(hr, idx);
            const qty =
              mode === 'actual'
                ? Number(hr.passedQty ?? hr.actual ?? hr.checkedQty ?? 0)
                : Number(hr.targetQty ?? hr.target ?? 0);
            totals.set(info.key, (totals.get(info.key) || 0) + qty);
          });
        }
      }
      if (usedHourly) {
        return orderedSlots.map((slot) => totals.get(slot.key) || 0);
      }

      // If a record was saved with summary totals only (no hourly rows), distribute evenly across slots
      const total =
        mode === 'actual'
          ? recs.reduce((s, r) => s + Number(r.completedQuantity || 0), 0)
          : recs.reduce((s, r) => s + calculateRecordTargetQty(r), 0);
      if (total <= 0 || orderedSlots.length === 0) {
        return orderedSlots.map(() => 0);
      }
      const perSlot = Math.round(total / orderedSlots.length);
      return orderedSlots.map((_, idx) =>
        idx === orderedSlots.length - 1
          ? Math.max(0, total - perSlot * (orderedSlots.length - 1))
          : perSlot
      );
    };

    const primaryVals = aggregateBySlot(primaryRecs, 'actual');
    const secondaryVals = aggregateBySlot(secondaryRecs, isFiltered ? 'target' : 'actual');

    const maxVal = Math.max(10, ...primaryVals, ...secondaryVals);
    const step =
      maxVal <= 40
        ? 10
        : maxVal <= 200
          ? 50
          : maxVal <= 1000
            ? 250
            : Math.ceil((maxVal * 1.15) / 4 / 100) * 100;
    const yMax = Math.max(step * 4, 40);
    const yTicks = [0, 1, 2, 3, 4].map((i) => i * step);

    return {
      isFiltered,
      totalHours: orderedSlots.length,
      hasOvertime: orderedSlots.length > 10 || orderedSlots.some((s) => s.isOt),
      title:
        hourlyLineFilter !== 'ALL'
          ? `${hourlyLineFilter} Hourly Input`
          : hourlySectionFilter !== 'ALL'
            ? `${hourlySectionFilter} Hourly Input`
            : 'Sewing & Finishing Hourly Input',
      primaryLabel: isFiltered ? 'Output' : 'Sewing',
      secondaryLabel: isFiltered ? 'Target' : 'Finishing',
      yMax,
      yTicks,
      bars: orderedSlots.map((slot, i) => ({
        key: slot.key,
        label: slot.label,
        isOt: slot.isOt,
        primary: primaryVals[i] || 0,
        secondary: secondaryVals[i] || 0,
      })),
    };
  }, [allProd, hourlySectionFilter, hourlyLineFilter]);

  const hourlyChart = useMemo(() => {
    const w = 360;
    const h = 165;
    const padL = 36;
    const padR = 54;
    const padT = 16;
    const padB = 26;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const maxVal = Math.max(10, ...hourlyComparison.sewing, ...hourlyComparison.finishing);
    const yMax = Math.ceil((maxVal * 1.2) / 10) * 10;

    const mapSeries = (arr: number[]) =>
      arr.map((v, i) => ({
        v,
        x: padL + (i / Math.max(arr.length - 1, 1)) * innerW,
        y: padT + innerH - (v / yMax) * innerH,
      }));

    const sewingPts = mapSeries(hourlyComparison.sewing);
    const finishingPts = mapSeries(hourlyComparison.finishing);

    const toPath = (pts: { x: number; y: number }[]) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const yTicks = [0, 0.33, 0.66, 1].map((f) => ({
      val: Math.round(yMax * f),
      y: padT + innerH - f * innerH,
    }));

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      sewingPts,
      finishingPts,
      sewingPath: toPath(sewingPts),
      finishingPath: toPath(finishingPts),
      yTicks,
    };
  }, [hourlyComparison]);

  const auditDonut = useMemo(() => {
    const size = 104;
    const stroke = 13;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const total = auditMetrics.total;
    const passFrac = total > 0 ? auditMetrics.passed / total : 0;
    const failFrac = total > 0 ? Math.max(0, 1 - passFrac) : 0;
    return { size, stroke, r, circ, passFrac, failFrac };
  }, [auditMetrics]);

  // Live Key Insights & Factory KPIs pulled directly from KPI Management module (`kpi_metrics`)
  const kpiModuleSummary = useMemo(() => {
    const list = Array.isArray(kpis) ? kpis : [];
    const total = list.length;

    const formatKpiVal = (val: number, unit?: string) => {
      const numStr = Number.isInteger(val) ? val.toLocaleString() : Number(val.toFixed(1)).toLocaleString();
      const u = (unit || '').trim();
      if (!u) return numStr;
      return u === '%' ? `${numStr}%` : `${numStr} ${u}`;
    };

    const onTrack = list.filter((k) => k.status === 'ON_TRACK');
    const atRisk = list.filter((k) => k.status === 'AT_RISK');
    const critical = list.filter((k) => k.status === 'CRITICAL');

    const insights: { text: string; tone: 'emerald' | 'amber' | 'blue' }[] = [];

    if (total === 0) {
      insights.push({
        text: 'No KPI metrics logged yet — add metrics in KPI Management to track live targets.',
        tone: 'blue',
      });
    } else {
      const onTrackPct = Math.round((onTrack.length / total) * 100);
      insights.push({
        text: `${onTrack.length} of ${total} KPIs on track (${onTrackPct}%)${
          critical.length > 0
            ? ` • ${critical.length} critical`
            : atRisk.length > 0
              ? ` • ${atRisk.length} at risk`
              : ' — all targets healthy'
        }`,
        tone: critical.length > 0 ? 'amber' : onTrackPct >= 75 ? 'emerald' : 'blue',
      });

      const priorityAlert = critical[0] || atRisk[0];
      if (priorityAlert) {
        insights.push({
          text: `${priorityAlert.metricName} at ${formatKpiVal(priorityAlert.currentValue, priorityAlert.unit)} (target ${formatKpiVal(priorityAlert.targetValue, priorityAlert.unit)})`,
          tone: 'amber',
        });
      } else if (onTrack[0]) {
        const top = onTrack[0];
        insights.push({
          text: `${top.metricName} leading at ${formatKpiVal(top.currentValue, top.unit)} vs ${formatKpiVal(top.targetValue, top.unit)} target`,
          tone: 'emerald',
        });
      }
    }

    // Top 3 KPIs to showcase in Factory KPIs slot
    const featured = list.slice(0, 3).map((k) => ({
      id: k.id,
      name: k.metricName,
      displayValue: formatKpiVal(Number(k.currentValue) || 0, k.unit),
      targetDisplay: formatKpiVal(Number(k.targetValue) || 0, k.unit),
      status: k.status,
      category: k.category,
    }));

    return { total, insights, featured };
  }, [kpis]);

  return (
    <div
      className={`${appearance.pageBgColor ? 'bg-transparent' : 'bg-[#eff4fb] dark:bg-slate-950/70'
        } w-full max-w-[1600px] mx-auto lg:h-full lg:min-h-0 flex flex-col gap-2.5 rounded-xl animate-in fade-in duration-200`}
    >
      <DashboardOnboardingChecklist
        ordersCount={liveBuyerOrders.length}
        inventoryCount={inventory.length}
        inspectionsCount={inspections.length}
        onNavigateTab={onNavigateTab}
        can={can}
        isSuperAdmin={Boolean(user?.isSuperAdmin)}
      />

      {/* COMPACT SINGLE-LINE DATE FILTER BAR */}
      <div className="shrink-0 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs px-2.5 py-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <div className="inline-flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'year', label: 'This Year' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setDatePreset(opt.id);
                  if (opt.id !== 'all') {
                    setCustomStartDate('');
                    setCustomEndDate('');
                  }
                }}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${datePreset === opt.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase hidden sm:inline">From</span>
          <input
            type="date"
            aria-label="Filter start date"
            value={datePreset === 'custom' ? customStartDate : activeDateRange.start}
            onChange={(e) => {
              setCustomStartDate(e.target.value);
              setDatePreset('custom');
            }}
            className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-hidden focus:border-blue-500 cursor-pointer"
          />
          <span className="text-[10px] font-bold text-slate-400">to</span>
          <input
            type="date"
            aria-label="Filter end date"
            value={datePreset === 'custom' ? customEndDate : activeDateRange.end}
            onChange={(e) => {
              setCustomEndDate(e.target.value);
              setDatePreset('custom');
            }}
            className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-hidden focus:border-blue-500 cursor-pointer"
          />
          {datePreset !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setDatePreset('all');
                setCustomStartDate('');
                setCustomEndDate('');
              }}
              className="px-2 py-0.5 rounded-lg text-[10px] font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ROW 1: 5 PASTEL-TINTED EXECUTIVE KPI CARDS */}
      <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigateTab('buyer_order')}
          className="text-left rounded-xl p-2.5 lg:p-3 bg-gradient-to-br from-[#e7f1ff] via-[#eef6ff] to-[#f8fbff] dark:from-blue-950/50 dark:via-slate-900 dark:to-slate-900 border border-blue-200/70 dark:border-blue-900/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-sm shadow-blue-600/30 shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                Total Order Quantity
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                {buyerOrderMetrics.totalOrderQty.toLocaleString()}{' '}
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">pcs</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-blue-200/70 dark:border-blue-900/50 flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Styles</span>
              <span className="text-[11px] font-extrabold font-mono text-blue-700 dark:text-blue-300">
                {buyerOrderMetrics.totalStyles.toLocaleString()}
              </span>
            </div>
            <div className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-blue-200/70 dark:border-blue-900/50 flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Total PO</span>
              <span className="text-[11px] font-extrabold font-mono text-blue-700 dark:text-blue-300">
                {buyerOrderMetrics.totalPos.toLocaleString()}
              </span>
            </div>
          </div>
        </button>

        {/* Card 2: Total Sewing Quantity, Target, Efficiency, DHU & Reject (Emerald Pastel) */}
        <button
          type="button"
          onClick={() => onNavigateTab('production')}
          className="text-left rounded-xl p-2.5 lg:p-3 bg-gradient-to-br from-[#e3faee] via-[#eefcf4] to-[#f8fefb] dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 border border-emerald-200/70 dark:border-emerald-900/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/30 shrink-0">
              <Shirt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                Total Sewing Quantity
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                {sewingSummary.totalOutput.toLocaleString()}{' '}
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">pcs</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">Target</span>
              <span className="text-[10.5px] font-extrabold font-mono text-slate-800 dark:text-slate-100 truncate">
                {sewingSummary.totalTarget > 0 ? sewingSummary.totalTarget.toLocaleString() : '—'}
              </span>
            </div>
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">Eff</span>
              <span
                className={`text-[10.5px] font-extrabold font-mono ${
                  sewingSummary.efficiency === null
                    ? 'text-slate-500 dark:text-slate-400'
                    : sewingSummary.efficiency >= 80
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : sewingSummary.efficiency >= 60
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {sewingSummary.efficiency !== null ? `${sewingSummary.efficiency}%` : '—'}
              </span>
            </div>
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">DHU</span>
              <span
                className={`text-[10.5px] font-extrabold font-mono ${sewingSummary.dhu !== null && sewingSummary.dhu > 3.0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-300'
                  }`}
              >
                {sewingSummary.dhu !== null ? `${sewingSummary.dhu}%` : '—'}
              </span>
            </div>
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">Reject</span>
              <span
                className={`text-[10.5px] font-extrabold font-mono ${sewingSummary.totalRejects > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-200'
                  }`}
              >
                {sewingSummary.totalRejects.toLocaleString()}
              </span>
            </div>
          </div>
        </button>

        {/* Card 3: Total Finishing Quantity, Target, Efficiency, DHU & Reject (Purple Pastel) */}
        <button
          type="button"
          onClick={() => onNavigateTab('production')}
          className="text-left rounded-xl p-2.5 lg:p-3 bg-gradient-to-br from-[#f2ebff] via-[#f7f2ff] to-[#fcfaff] dark:from-purple-950/40 dark:via-slate-900 dark:to-slate-900 border border-purple-200/70 dark:border-purple-900/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-purple-600 text-white flex items-center justify-center shadow-sm shadow-purple-600/30 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                Total Finishing Quantity
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                {finishingSummary.totalOutput.toLocaleString()}{' '}
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">pcs</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-purple-200/70 dark:border-purple-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">Target</span>
              <span className="text-[10.5px] font-extrabold font-mono text-slate-800 dark:text-slate-100 truncate">
                {finishingSummary.totalTarget > 0 ? finishingSummary.totalTarget.toLocaleString() : '—'}
              </span>
            </div>
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-purple-200/70 dark:border-purple-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">Eff</span>
              <span
                className={`text-[10.5px] font-extrabold font-mono ${
                  finishingSummary.efficiency === null
                    ? 'text-slate-500 dark:text-slate-400'
                    : finishingSummary.efficiency >= 80
                      ? 'text-purple-700 dark:text-purple-300'
                      : finishingSummary.efficiency >= 60
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {finishingSummary.efficiency !== null ? `${finishingSummary.efficiency}%` : '—'}
              </span>
            </div>
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-purple-200/70 dark:border-purple-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">DHU</span>
              <span
                className={`text-[10.5px] font-extrabold font-mono ${finishingSummary.dhu !== null && finishingSummary.dhu > 3.0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-purple-700 dark:text-purple-300'
                  }`}
              >
                {finishingSummary.dhu !== null ? `${finishingSummary.dhu}%` : '—'}
              </span>
            </div>
            <div className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-purple-200/70 dark:border-purple-900/50 flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400">Reject</span>
              <span
                className={`text-[10.5px] font-extrabold font-mono ${finishingSummary.totalRejects > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-200'
                  }`}
              >
                {finishingSummary.totalRejects.toLocaleString()}
              </span>
            </div>
          </div>
        </button>

        {/* Card 4: Final Inspection Quantity, Pass, Recheck & Fail Quantity (Teal Pastel) */}
        <button
          type="button"
          onClick={() => onNavigateTab('inspections')}
          className="text-left rounded-xl p-2.5 lg:p-3 bg-gradient-to-br from-[#e2f8f5] via-[#eefcf9] to-[#f8fefd] dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 border border-teal-200/70 dark:border-teal-900/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shadow-sm shadow-teal-600/30 shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                Final Inspection Qty
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                {inspectionMetrics.totalQty.toLocaleString()}{' '}
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">pcs</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <div className="px-1.5 py-1 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-teal-200/70 dark:border-teal-900/50 text-center">
              <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase leading-tight">Pass</div>
              <div className="text-[11px] font-extrabold font-mono text-emerald-700 dark:text-emerald-300 truncate">
                {inspectionMetrics.passQty.toLocaleString()}
              </div>
            </div>
            <div className="px-1.5 py-1 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-teal-200/70 dark:border-teal-900/50 text-center">
              <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase leading-tight">Recheck</div>
              <div className="text-[11px] font-extrabold font-mono text-amber-600 dark:text-amber-300 truncate">
                {inspectionMetrics.recheckQty.toLocaleString()}
              </div>
            </div>
            <div className="px-1.5 py-1 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-teal-200/70 dark:border-teal-900/50 text-center">
              <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase leading-tight">Fail</div>
              <div className="text-[11px] font-extrabold font-mono text-rose-600 dark:text-rose-400 truncate">
                {inspectionMetrics.failQty.toLocaleString()}
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('audit')}
          className="text-left rounded-xl p-2.5 lg:p-3 pb-1.5 bg-gradient-to-br from-[#fff2e0] via-[#fff7eb] to-[#fffcf7] dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 border border-amber-200/70 dark:border-amber-900/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-1 cursor-pointer overflow-hidden"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/30 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">Audit Pass Rate</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                  {auditMetrics.passRate !== null ? `${auditMetrics.passRate}%` : '—'}
                </span>
                {auditMetrics.total > 0 && (
                  <span className="inline-flex items-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    <Minus className="w-2.5 h-2.5 mr-0.5" />
                    {auditMetrics.passed}/{auditMetrics.total}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="-mx-2">
            <MiniSparkline values={auditMetrics.sparkline} strokeColor="#f59e0b" fillId="spark-audit" />
          </div>
        </button>
      </div>

      {/* ROW 3: EXPANDED HOURLY GROUPED BAR CHART + ALERTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:flex-[1.25] lg:min-h-0">
        <div className="lg:col-span-9 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 flex flex-col lg:h-full lg:min-h-0">
          {/* Unified Single-Line Header + Inline Filters + Legend */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-blue-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {hourlyGroupedBars.title}
              </h2>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 text-[9.5px] font-extrabold tracking-wide text-emerald-700 dark:text-emerald-300 shrink-0">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                </span>
                LIVE
              </span>
            </div>

            {/* Compact Inline Section, Line & Date Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={hourlySectionFilter}
                onChange={(e) => {
                  setHourlySectionFilter(e.target.value);
                  setHourlyLineFilter('ALL');
                  setHoveredOverviewIdx(null);
                }}
                aria-label="Filter by Section"
                className="text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 outline-hidden focus:border-blue-500 cursor-pointer"
              >
                <option value="ALL">All Sections</option>
                {hourlySectionOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>

              <select
                value={hourlyLineFilter}
                onChange={(e) => {
                  setHourlyLineFilter(e.target.value);
                  setHoveredOverviewIdx(null);
                }}
                aria-label="Filter by Line"
                className="text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 outline-hidden focus:border-blue-500 cursor-pointer"
              >
                <option value="ALL">All Lines</option>
                {hourlyLineOptions.map((line) => (
                  <option key={line} value={line}>
                    {line}
                  </option>
                ))}
              </select>

              <span className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800 text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300 shrink-0">
                {hourlyGroupedBars.totalHours}h{hourlyGroupedBars.totalHours > 10 ? ' · OT' : ''}
              </span>

              {(hourlySectionFilter !== 'ALL' || hourlyLineFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setHourlySectionFilter('ALL');
                    setHourlyLineFilter('ALL');
                  }}
                  className="px-1.5 py-0.5 text-[10px] font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}

              <div className="hidden sm:flex items-center gap-3 pl-2 ml-1 border-l border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300 shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shadow-xs shadow-blue-500/40" />
                  {hourlyGroupedBars.primaryLabel}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs shadow-emerald-500/40" />
                  {hourlyGroupedBars.secondaryLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Full-Width Edge-to-Edge Live Animated Grouped Bar Chart (fills available card height cleanly) */}
          {(() => {
            const barCount = Math.max(hourlyGroupedBars.bars.length, 1);
            const yTicksDesc = [...hourlyGroupedBars.yTicks].reverse();
            const animKey = `${hourlySectionFilter}-${hourlyLineFilter}-${datePreset}-${customStartDate}-${customEndDate}-${barCount}`;
            const needsHorizontalScroll = barCount > 12;

            return (
              <div className="flex-1 min-h-[165px] lg:min-h-0 w-full overflow-x-auto flex flex-col">
                <div
                  key={animKey}
                  style={{ minWidth: needsHorizontalScroll ? `${barCount * 78 + 56}px` : '100%' }}
                  className="w-full flex-1 flex flex-col min-h-0 select-none"
                >
                  {/* Main Plot Row: Y-Axis + Full-Width Bar Canvas */}
                  <div className="flex w-full flex-1 min-h-0">
                    {/* Y-Axis Labels (hug left edge cleanly) */}
                    <div className="w-10 pr-2 flex flex-col justify-between h-full shrink-0 text-right">
                      {yTicksDesc.map((val, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-bold font-mono text-slate-500 dark:text-slate-400 leading-none -translate-y-0.5"
                        >
                          {formatCompactNumber(val)}
                        </span>
                      ))}
                    </div>

                    {/* Plot Area (stretches 100% edge-to-edge to right border) */}
                    <div className="relative flex-1 h-full border-l border-b border-slate-300/90 dark:border-slate-700">
                      {/* Horizontal Gridlines */}
                      <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                        {yTicksDesc.map((_, idx) => (
                          <div
                            key={idx}
                            className={`w-full border-t ${
                              idx === yTicksDesc.length - 1
                                ? 'border-transparent'
                                : 'border-slate-200/80 dark:border-slate-800/90 border-dashed'
                            }`}
                          />
                        ))}
                      </div>

                      {/* Evenly Distributed Hour Columns Across Full Width */}
                      <div className="relative z-10 flex items-end justify-between w-full h-full px-2 sm:px-3 gap-1.5 sm:gap-2.5">
                        {hourlyGroupedBars.bars.map((slot, i) => {
                          const pctPrimary =
                            slot.primary > 0
                              ? Math.max(6, Math.min(86, (slot.primary / hourlyGroupedBars.yMax) * 86))
                              : 0;
                          const pctSecondary =
                            slot.secondary > 0
                              ? Math.max(6, Math.min(86, (slot.secondary / hourlyGroupedBars.yMax) * 86))
                              : 0;
                          const isHovered = hoveredOverviewIdx === i;

                          return (
                            <div
                              key={slot.key}
                              onMouseEnter={() => setHoveredOverviewIdx(i)}
                              onMouseLeave={() => setHoveredOverviewIdx(null)}
                              className={`relative flex-1 h-full flex items-end justify-center gap-1 sm:gap-1.5 rounded-t-xl px-1 pt-5 transition-colors duration-200 cursor-pointer ${
                                isHovered
                                  ? 'bg-blue-50/75 dark:bg-blue-950/35'
                                  : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                              }`}
                            >
                              {/* Floating Live Hover Tooltip */}
                              {isHovered && (
                                <div className="absolute top-0.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none whitespace-nowrap px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white text-[10px] font-bold shadow-lg border border-slate-700/80 flex items-center gap-1.5">
                                  <span className="text-slate-300">{slot.label}</span>
                                  <span className="text-blue-400 font-mono">{slot.primary.toLocaleString()}</span>
                                  <span className="text-slate-500">/</span>
                                  <span className="text-emerald-400 font-mono">{slot.secondary.toLocaleString()}</span>
                                </div>
                              )}

                              {/* Primary Bar (Sewing) */}
                              <div className="flex-1 max-w-[38px] h-full flex flex-col justify-end items-center">
                                {slot.primary > 0 && (
                                  <span
                                    className={`mb-0.5 text-[10px] font-extrabold font-mono leading-none transition-transform duration-200 ${
                                      isHovered
                                        ? 'text-blue-700 dark:text-blue-300 -translate-y-0.5 scale-105'
                                        : 'text-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {formatCompactNumber(slot.primary)}
                                  </span>
                                )}
                                <div
                                  style={{
                                    height: `${pctPrimary}%`,
                                    animationDelay: `${i * 55}ms`,
                                  }}
                                  className={`relative w-full rounded-t-md overflow-hidden animate-hourly-bar-rise transition-[height,filter,box-shadow] duration-700 ease-out bg-gradient-to-b from-[#258eff] to-[#1565d8] ${
                                    isHovered
                                      ? 'brightness-110 shadow-md shadow-blue-500/35'
                                      : 'shadow-xs shadow-blue-600/15'
                                  }`}
                                >
                                  {slot.primary > 0 && (
                                    <div
                                      style={{ animationDelay: `${i * 220}ms` }}
                                      className="animate-hourly-bar-sheen absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-white/35 to-transparent pointer-events-none"
                                    />
                                  )}
                                </div>
                              </div>

                              {/* Secondary Bar (Finishing) */}
                              <div className="flex-1 max-w-[38px] h-full flex flex-col justify-end items-center">
                                {slot.secondary > 0 && (
                                  <span
                                    className={`mb-0.5 text-[10px] font-extrabold font-mono leading-none transition-transform duration-200 ${
                                      isHovered
                                        ? 'text-emerald-700 dark:text-emerald-300 -translate-y-0.5 scale-105'
                                        : 'text-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {formatCompactNumber(slot.secondary)}
                                  </span>
                                )}
                                <div
                                  style={{
                                    height: `${pctSecondary}%`,
                                    animationDelay: `${i * 55 + 90}ms`,
                                  }}
                                  className={`relative w-full rounded-t-md overflow-hidden animate-hourly-bar-rise transition-[height,filter,box-shadow] duration-700 ease-out bg-gradient-to-b from-[#2bd473] to-[#16a34a] ${
                                    isHovered
                                      ? 'brightness-110 shadow-md shadow-emerald-500/35'
                                      : 'shadow-xs shadow-emerald-600/15'
                                  }`}
                                >
                                  {slot.secondary > 0 && (
                                    <div
                                      style={{ animationDelay: `${i * 220 + 450}ms` }}
                                      className="animate-hourly-bar-sheen absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-white/35 to-transparent pointer-events-none"
                                    />
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* X-Axis Hour Labels Aligned 1:1 with Full-Width Columns */}
                  <div className="shrink-0 flex w-full mt-1.5">
                    <div className="w-10 shrink-0" />
                    <div className="flex-1 flex items-center justify-between px-2 sm:px-3 gap-1.5 sm:gap-2.5">
                      {hourlyGroupedBars.bars.map((slot, i) => {
                        const isHovered = hoveredOverviewIdx === i;
                        return (
                          <div
                            key={slot.key}
                            className={`flex-1 text-center text-[10.5px] font-bold leading-none transition-colors duration-200 ${
                              isHovered
                                ? 'text-blue-600 dark:text-blue-400'
                                : slot.isOt
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {slot.label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 flex flex-col lg:h-full lg:min-h-0">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-rose-500" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                Alerts &amp; Notifications
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('capa')}
              className="text-[11px] font-bold text-blue-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
            >
              View All
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
            {liveAlerts.length === 0 ? (
              <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center px-2 space-y-1">
                <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">All Clear</div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  No active DHU spikes, overdue CAPAs, or low-stock alerts.
                </p>
              </div>
            ) : (
              liveAlerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onNavigateTab(alert.targetTab)}
                  className="w-full py-2 first:pt-0.5 last:pb-0 flex items-start gap-2 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 rounded-lg px-1 -mx-1 transition-colors cursor-pointer"
                >
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${alert.severity === 'critical'
                        ? 'bg-rose-500 text-white'
                        : alert.severity === 'info'
                          ? 'bg-blue-500 text-white'
                          : 'bg-emerald-500 text-white'
                      }`}
                  >
                    {alert.severity === 'critical' ? (
                      <AlertCircle className="w-3 h-3" />
                    ) : alert.severity === 'info' ? (
                      <Info className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11.5px] font-bold text-slate-900 dark:text-white leading-snug line-clamp-1">
                        {alert.title}
                      </span>
                      <span className="text-[9.5px] text-slate-400 font-medium whitespace-nowrap shrink-0">
                        {alert.time}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {alert.subtitle}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ROW 4: TOP 5 DEFECTS + QUALITY TREND + AUDIT SUMMARY + QUICK ACTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 flex flex-col justify-between lg:h-full lg:min-h-0">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                Top 5 Defect Chart
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-800/70 text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300">
                {top5Defects.totalDefects.toLocaleString()} pcs
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('production')}
                className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Details →
              </button>
            </div>
          </div>

          {top5Defects.items.length === 0 ? (
            <div className="flex-1 min-h-[115px] flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-1">
              <CheckCircle2 className="w-6 h-6 text-emerald-400/80" />
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                No defects logged in selected range
              </span>
              <span className="text-[10.5px] text-slate-400">
                Defects from production records will rank here live
              </span>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center gap-1.5 min-h-0">
              {top5Defects.items.map((item, idx) => {
                const palette = [
                  {
                    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
                    bar: 'from-rose-500 to-red-600',
                    glow: 'shadow-rose-500/25',
                  },
                  {
                    badge: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
                    bar: 'from-orange-400 to-orange-600',
                    glow: 'shadow-orange-500/25',
                  },
                  {
                    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
                    bar: 'from-amber-400 to-amber-500',
                    glow: 'shadow-amber-500/25',
                  },
                  {
                    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
                    bar: 'from-blue-500 to-indigo-600',
                    glow: 'shadow-blue-500/25',
                  },
                  {
                    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
                    bar: 'from-violet-500 to-purple-600',
                    glow: 'shadow-violet-500/25',
                  },
                ][idx] || {
                  badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                  bar: 'from-slate-500 to-slate-600',
                  glow: 'shadow-slate-500/20',
                };

                return (
                  <div key={item.name} className="group">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 rounded text-[9.5px] font-extrabold font-mono shrink-0 ${palette.badge}`}
                        >
                          #{item.rank}
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono">
                        <span className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                          {item.count.toLocaleString()}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 w-9 text-right">
                          {item.sharePct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${item.barPct}%` }}
                        className={`h-full rounded-full bg-gradient-to-r ${palette.bar} shadow-xs ${palette.glow} transition-[width,filter] duration-700 ease-out group-hover:brightness-110`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="shrink-0 pt-1.5 mt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
            <span>Synced from {allProd.length} production record{allProd.length === 1 ? '' : 's'}</span>
            <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
              {top5Defects.uniqueTypes} defect type{top5Defects.uniqueTypes === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 flex flex-col justify-between lg:h-full lg:min-h-0">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                Quality Trend
              </h2>
            </div>

            <select
              value={qualityTrendDays}
              onChange={(e) => {
                setQualityTrendDays(Number(e.target.value) as 7 | 14 | 30);
                setHoveredQualityIdx(null);
              }}
              aria-label="Quality trend timeframe"
              className="text-[10px] font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 cursor-pointer outline-hidden shrink-0"
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>

          {/* Compact Legend + Period Summary Pills (RFT | DHU | Reject) */}
          <div className="shrink-0 flex items-center gap-1.5 flex-wrap mb-1.5 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-50/90 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-mono">
              <span className="w-2 h-2 rounded-xs bg-blue-600 shrink-0" />
              RFT {qualityTrendSummary.avgRft !== null ? `${qualityTrendSummary.avgRft}%` : '—'}
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50/90 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-mono">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              DHU {qualityTrendSummary.avgDhu !== null ? `${qualityTrendSummary.avgDhu}%` : '—'}
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50/90 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-mono">
              <span className="w-2 h-2 rounded-xs bg-rose-500 shrink-0" />
              Rej {qualityTrendSummary.totalRejects.toLocaleString()}
            </span>
          </div>

          <div className="relative w-full flex-1 min-h-0 flex items-center">
            {hoveredQualityIdx !== null && qualityTrendSeries[hoveredQualityIdx]?.hasData && (
              <div className="absolute -top-1 left-1/2 -translate-x-1/2 z-20 pointer-events-none whitespace-nowrap px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white text-[9.5px] font-bold shadow-md border border-slate-700/80 flex items-center gap-2 font-mono">
                <span className="text-slate-300 font-sans">{qualityTrendSeries[hoveredQualityIdx].label}</span>
                <span className="text-blue-400">
                  RFT {qualityTrendSeries[hoveredQualityIdx].value !== null ? `${qualityTrendSeries[hoveredQualityIdx].value?.toFixed(1)}%` : '—'}
                </span>
                <span className="text-amber-400">
                  DHU {qualityTrendSeries[hoveredQualityIdx].dhu !== null ? `${qualityTrendSeries[hoveredQualityIdx].dhu?.toFixed(1)}%` : '—'}
                </span>
                <span className="text-rose-400">
                  Rej {qualityTrendSeries[hoveredQualityIdx].rejects}
                </span>
              </div>
            )}

            {qualityTrendSeries.every((d) => !d.hasData) ? (
              <div className="w-full h-[110px] flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-1">
                <BarChart3 className="w-5 h-5 text-slate-300" />
                <span>No daily quality trend logged yet</span>
              </div>
            ) : (
              <svg viewBox="0 0 280 144" className="w-full max-w-[360px] mx-auto h-[125px] lg:h-full lg:max-h-[145px] overflow-visible">
                <defs>
                  <linearGradient id="quality-bar-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#1d4ed8" />
                  </linearGradient>
                  <linearGradient id="quality-rej-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="100%" stopColor="#e11d48" />
                  </linearGradient>
                </defs>

                {qualityTrendSeries.map((pt, i) => {
                  const colW = 280 / qualityTrendSeries.length;
                  const rftBarW = Math.min(18, colW * 0.42);
                  const rejBarW = Math.min(8, colW * 0.2);
                  const cx = colW * i + colW / 2;
                  const val = pt.value ?? 0;
                  const rftBarH = pt.value !== null ? Math.max(12, (val / 100) * 92) : 4;
                  const rftY = 120 - rftBarH;
                  const rejBarH =
                    pt.rejects > 0
                      ? Math.max(8, (pt.rejects / qualityTrendSummary.maxRejects) * 70)
                      : 0;
                  const rejY = 120 - rejBarH;
                  const isHovered = hoveredQualityIdx === i;

                  return (
                    <g
                      key={pt.label + i}
                      onMouseEnter={() => setHoveredQualityIdx(i)}
                      onMouseLeave={() => setHoveredQualityIdx(null)}
                      className="cursor-pointer"
                    >
                      {isHovered && (
                        <rect
                          x={colW * i + 2}
                          y={14}
                          width={colW - 4}
                          height={108}
                          rx="6"
                          fill="#eff6ff"
                          fillOpacity="0.65"
                        />
                      )}

                      {/* RFT Bar (Blue) */}
                      <rect
                        x={cx - (rftBarW + rejBarW + 2) / 2}
                        y={rftY}
                        width={rftBarW}
                        height={rftBarH}
                        rx="4"
                        fill={pt.value !== null ? 'url(#quality-bar-grad)' : '#e2e8f0'}
                      />

                      {/* Reject Bar (Rose) */}
                      {rejBarH > 0 && (
                        <rect
                          x={cx - (rftBarW + rejBarW + 2) / 2 + rftBarW + 2}
                          y={rejY}
                          width={rejBarW}
                          height={rejBarH}
                          rx="3"
                          fill="url(#quality-rej-grad)"
                        />
                      )}

                      {pt.value !== null && (
                        <text
                          x={cx - rejBarW / 2}
                          y={rftY - 5}
                          textAnchor="middle"
                          className="fill-slate-700 dark:fill-slate-300 text-[8.5px] font-extrabold font-mono"
                        >
                          {val.toFixed(0)}%
                        </text>
                      )}

                      <text
                        x={cx}
                        y={137}
                        textAnchor="middle"
                        className={`text-[8.5px] font-semibold ${
                          isHovered ? 'fill-blue-600 dark:fill-blue-400 font-bold' : 'fill-slate-500'
                        }`}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}

                {/* DHU Trend Line Overlay (Amber) */}
                {(() => {
                  const colW = 280 / qualityTrendSeries.length;
                  const dhuPts = qualityTrendSeries
                    .map((pt, i) => {
                      if (pt.dhu === null) return null;
                      const h = Math.max(8, (pt.dhu / qualityTrendSummary.maxDhu) * 82);
                      return { x: colW * i + colW / 2, y: 120 - h, val: pt.dhu };
                    })
                    .filter((p): p is { x: number; y: number; val: number } => p !== null);

                  if (dhuPts.length === 0) return null;
                  const pathD = dhuPts
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                    .join(' ');
                  return (
                    <g className="pointer-events-none">
                      {dhuPts.length >= 2 && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {dhuPts.map((p, idx) => (
                        <circle
                          key={idx}
                          cx={p.x}
                          cy={p.y}
                          r="3.2"
                          fill="#f59e0b"
                          stroke="#ffffff"
                          strokeWidth="1.3"
                        />
                      ))}
                    </g>
                  );
                })()}
              </svg>
            )}
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('audit')}
          className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 flex flex-col justify-between lg:h-full lg:min-h-0 hover:border-blue-300 dark:hover:border-blue-800 transition-colors cursor-pointer"
        >
          <div className="shrink-0 flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                Audit Summary
              </h2>
            </div>
            <span className="text-[10.5px] font-mono font-bold text-slate-400">
              {auditMetrics.total} total
            </span>
          </div>

          <div className="flex items-center justify-center gap-5 my-auto">
            <div
              className="relative flex items-center justify-center shrink-0"
              style={{ width: auditDonut.size, height: auditDonut.size }}
            >
              <svg width={auditDonut.size} height={auditDonut.size} className="-rotate-90">
                <circle
                  cx={auditDonut.size / 2}
                  cy={auditDonut.size / 2}
                  r={auditDonut.r}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth={auditDonut.stroke}
                />
                {auditMetrics.total > 0 && auditDonut.failFrac > 0 && (
                  <circle
                    cx={auditDonut.size / 2}
                    cy={auditDonut.size / 2}
                    r={auditDonut.r}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={auditDonut.stroke}
                    strokeDasharray={`${auditDonut.circ * auditDonut.failFrac} ${auditDonut.circ}`}
                    strokeDashoffset={-auditDonut.circ * auditDonut.passFrac}
                  />
                )}
                {auditMetrics.total > 0 && (
                  <circle
                    cx={auditDonut.size / 2}
                    cy={auditDonut.size / 2}
                    r={auditDonut.r}
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth={auditDonut.stroke}
                    strokeDasharray={`${auditDonut.circ * auditDonut.passFrac} ${auditDonut.circ}`}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-base font-extrabold text-slate-900 dark:text-white leading-none">
                  {auditMetrics.passRate !== null ? `${auditMetrics.passRate}%` : '—'}
                </span>
                <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  Pass Rate
                </span>
              </div>
            </div>

            <div className="flex-1 max-w-[165px] space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  Passed
                </span>
                <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                  {auditMetrics.passed}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  Major
                </span>
                <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                  {auditMetrics.major}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                  Minor
                </span>
                <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                  {auditMetrics.minor}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
                  Pending
                </span>
                <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                  {auditMetrics.pending}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 flex flex-col justify-between lg:h-full lg:min-h-0">
          <div className="shrink-0 flex items-center gap-1.5 mb-2">
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">Quick Actions</h2>
          </div>

          <div className="flex-1 flex flex-col justify-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigateTab('report_analysis')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white text-[11px] font-bold shadow-xs shadow-blue-600/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">View Detailed Report</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('audit')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white text-[11px] font-bold shadow-xs shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Start Audit</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('capa')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-500 hover:from-purple-700 hover:to-indigo-600 text-white text-[11px] font-bold shadow-xs shadow-purple-600/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Manage CAPA</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-[11px] font-bold shadow-xs shadow-orange-500/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <Package className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Check Inventory</span>
            </button>
          </div>
        </div>
      </div>

      {/* ROW 5: KEY INSIGHTS + FACTORY KPIS (FROM KPI MODULE) + TOGETHER FOR EXCELLENCE BANNER */}
      <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <div
          onClick={() => onNavigateTab('kpi_management')}
          className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800 shadow-xs px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center transition-colors cursor-pointer"
        >
          <div className="md:col-span-6 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500 fill-amber-300" />
                <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">Key Insights</h2>
              </div>
              <span className="text-[9.5px] font-mono font-bold text-slate-400">
                {kpiModuleSummary.total} KPI{kpiModuleSummary.total === 1 ? '' : 's'}
              </span>
            </div>

            <ul className="space-y-1">
              {kpiModuleSummary.insights.slice(0, 2).map((insight, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-tight">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${insight.tone === 'emerald'
                        ? 'text-emerald-500'
                        : insight.tone === 'amber'
                          ? 'text-amber-500'
                          : 'text-blue-500'
                      }`}
                  />
                  <span className="line-clamp-1" title={insight.text}>{insight.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-6 md:border-l md:border-slate-100 md:dark:border-slate-800 md:pl-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">
                Factory KPIs (KPI Module)
              </h2>
              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                View →
              </span>
            </div>

            {kpiModuleSummary.featured.length === 0 ? (
              <div className="text-[11px] text-slate-400 font-medium py-1">
                No KPIs configured yet — click to add in KPI Management
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {kpiModuleSummary.featured.map((kpi, idx) => {
                  const IconComp = idx === 0 ? BarChart3 : idx === 1 ? Settings : Clock;
                  const iconStyle =
                    kpi.status === 'CRITICAL'
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                      : kpi.status === 'AT_RISK'
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                        : idx === 0
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                          : idx === 1
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                            : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400';

                  return (
                    <div
                      key={kpi.id}
                      title={`${kpi.name}: ${kpi.displayValue} (Target: ${kpi.targetDisplay})`}
                      className="flex items-center gap-1.5 min-w-0"
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle}`}>
                        <IconComp className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                          {kpi.displayValue}
                        </div>
                        <div className="text-[9.5px] text-slate-500 dark:text-slate-400 font-medium truncate">
                          {kpi.name}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-xl bg-gradient-to-r from-[#0b1f5c] via-[#173996] to-[#2563eb] text-white shadow-sm min-h-[68px] flex items-center">
          <div className="relative z-10 flex items-center gap-3 px-4 py-2 max-w-[72%]">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shrink-0 shadow-inner">
              <Trophy className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-amber-300 tracking-tight leading-tight">
                Together for Excellence
              </h3>
              <p className="text-[10.5px] text-blue-100/90 font-medium mt-0.5 leading-tight truncate">
                Drive Quality • Improve Productivity • Build a Better Future
              </p>
            </div>
          </div>

          <div
            className="hidden sm:block absolute right-0 top-0 bottom-0 w-[36%] overflow-hidden"
            style={{ clipPath: 'polygon(22% 0, 100% 0, 100% 100%, 0% 100%)' }}
          >
            <FactorySkylineArt variant="banner" />
          </div>
        </div>
      </div>
    </div>
  );
}
