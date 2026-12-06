'use client';

import { useState, useEffect, useCallback } from 'react';
import { ProductionOrder, InspectionRecord } from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import { ProductionLine } from '@/lib/types/production-management';
import { getProductionLines } from '@/lib/db/production-management-store';
import {
  getProductionRecords,
  calculateRecordCheckedQty,
  calculateRecordTargetQty,
} from '@/lib/db/production-records-store';
import { getStoredInspections } from '@/lib/db/wip-record-store';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import {
  loadPdfHeaderSettings,
  renderPdfHeaderHtml,
  renderPdfFooterSignaturesHtml,
} from '@/lib/pdf/pdf-header-store';
import {
  exportRecordsToFastCsv,
  MAX_SAFE_PDF_ROWS,
  MAX_SAFE_HTML_EXCEL_ROWS,
} from '@/lib/utils/large-export-guard';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import {
  collectPoNumbersFromInspection,
  isFinalInspectionRecord,
} from '@/lib/utils/order-lifecycle-utils';
import { findMatchingLine } from './production-report-shared';

// =========================================================================
// LIVE SHARED DATASET LOADER (PRODUCTION + ORDERS + INSPECTIONS + LINES)
// =========================================================================

export interface LiveReportDatasets {
  productionOrders: ProductionOrder[];
  buyerOrders: BuyerOrder[];
  inspections: InspectionRecord[];
  managedLines: ProductionLine[];
  isZeroState: boolean;
}

function readLocalArray<T>(keys: string[]): T[] {
  if (typeof window === 'undefined') return [];
  if (localStorage.getItem('erp_zero_state') === 'true') return [];
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore parse errors
    }
  }
  return [];
}

export function loadLocalReportDatasets(): LiveReportDatasets {
  if (typeof window === 'undefined' || localStorage.getItem('erp_zero_state') === 'true') {
    return {
      productionOrders: [],
      buyerOrders: [],
      inspections: [],
      managedLines: [],
      isZeroState: true,
    };
  }

  const productionOrders = getProductionRecords().filter(
    (r) => r && r.id && !String(r.id).startsWith('po-rec-')
  );
  const buyerOrders = readLocalArray<BuyerOrder>(['erp_buyer_orders_v1', 'erp_buyer_orders']);
  const inspections = getStoredInspections().filter((i) => Boolean(i && i.id));
  const managedLines = getProductionLines();

  return {
    productionOrders,
    buyerOrders,
    inspections,
    managedLines,
    isZeroState: false,
  };
}

export async function fetchLiveReportDatasetsFromServer(): Promise<LiveReportDatasets> {
  const local = loadLocalReportDatasets();
  if (typeof window === 'undefined') return local;

  const headers = getClientAuthHeaders();
  let productionOrders = local.productionOrders;
  let buyerOrders = local.buyerOrders;
  let inspections = local.inspections;

  try {
    const [prodRes, ordersRes, inspRes] = await Promise.all([
      fetch('/api/production-records', { cache: 'no-store', headers }),
      fetch('/api/buyer-orders', { cache: 'no-store', headers }),
      fetch('/api/qms/inspections', { cache: 'no-store', headers }),
    ]);

    if (prodRes.ok) {
      const json = await prodRes.json().catch(() => null);
      if (Array.isArray(json?.records)) {
        productionOrders = json.records.filter(
          (r: ProductionOrder) => r && r.id && !String(r.id).startsWith('po-rec-')
        );
        try {
          localStorage.setItem('erp_production_orders_v1', JSON.stringify(productionOrders));
        } catch {}
      }
    }

    if (ordersRes.ok) {
      const json = await ordersRes.json().catch(() => null);
      const list = Array.isArray(json?.orders)
        ? json.orders
        : Array.isArray(json?.data)
        ? json.data
        : null;
      if (list) {
        buyerOrders = list;
        try {
          localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(buyerOrders));
        } catch {}
      }
    }

    if (inspRes.ok) {
      const json = await inspRes.json().catch(() => null);
      const list = Array.isArray(json?.inspections)
        ? json.inspections
        : Array.isArray(json?.records)
        ? json.records
        : Array.isArray(json?.data)
        ? json.data
        : null;
      if (list) {
        inspections = list.filter((i: InspectionRecord) => Boolean(i && i.id));
        try {
          localStorage.setItem('erp_inspections_v1', JSON.stringify(inspections));
        } catch {}
      }
    }
  } catch {
    // fallback cleanly to local synced caches
  }

  return {
    productionOrders,
    buyerOrders,
    inspections,
    managedLines: getProductionLines(),
    isZeroState: localStorage.getItem('erp_zero_state') === 'true',
  };
}

export function useLiveReportDatasets(onEscapeBack?: () => void) {
  const [datasets, setDatasets] = useState<LiveReportDatasets>(() => loadLocalReportDatasets());
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('');

  const stampNow = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const syncLocalImmediate = useCallback(() => {
    setDatasets(loadLocalReportDatasets());
    setLastSyncTime(stampNow());
  }, []);

  const refreshFromServer = useCallback(async () => {
    setIsSyncing(true);
    try {
      const fresh = await fetchLiveReportDatasetsFromServer();
      setDatasets(fresh);
      setLastSyncTime(stampNow());
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    refreshFromServer();

    const events = [
      'erp_production_records_updated',
      'erp_production_orders_updated',
      'erp_production_management_updated',
      'erp_buyer_orders_updated',
      'erp_module_buyer_orders_updated',
      'erp_wip_records_updated',
      'erp_sewing_track_updated',
      'erp_inspection_records_updated',
      'erp_inspections_updated',
      'erp_module_qms_inspections_updated',
      'erp_system_reset_blank',
    ];

    events.forEach((evt) => window.addEventListener(evt, syncLocalImmediate));
    window.addEventListener('erp_live_reconnected', refreshFromServer);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onEscapeBack) onEscapeBack();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, syncLocalImmediate));
      window.removeEventListener('erp_live_reconnected', refreshFromServer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onEscapeBack, refreshFromServer, syncLocalImmediate]);

  return {
    datasets,
    isSyncing,
    lastSyncTime,
    refreshFromServer,
  };
}

// =========================================================================
// 1. EFFICIENCY REPORT ENGINE
// =========================================================================

export interface EfficiencyReportRow {
  id: string;
  date: string;
  unit: string;
  floor: string;
  section: string;
  line: string;
  buyer: string;
  poNumber: string;
  style: string;
  shift: string;
  workingHours: number;
  manpower: number;
  targetQty: number;
  actualQty: number;
  varianceQty: number;
  efficiencyPercent: number;
  outputPerHour: number;
  dhuRate: number;
  tier: 'EXCEEDING' | 'ON_TARGET' | 'BELOW_TARGET' | 'CRITICAL';
}

export function buildEfficiencyReportRows(
  productionOrders: ProductionOrder[],
  managedLines: ProductionLine[]
): EfficiencyReportRow[] {
  return productionOrders.map((po) => {
    const matchedLine = findMatchingLine(po, managedLines);
    const hourlyReports = Array.isArray(po.hourlyReports) ? po.hourlyReports : [];
    const targetQty = calculateRecordTargetQty(po);
    const actualQty = Number(po.completedQuantity || 0);
    const varianceQty = actualQty - targetQty;
    const workingHours = hourlyReports.length > 0 ? hourlyReports.length : 8;
    const manpower =
      (Number(po.operatorCount || 0) + Number((po as any).helperCount || 0)) ||
      Number(matchedLine?.operatorCount || 0) ||
      0;

    const computedEff =
      typeof po.efficiencyPercent === 'number' && po.efficiencyPercent > 0
        ? Number(po.efficiencyPercent.toFixed(1))
        : targetQty > 0
        ? Number(((actualQty / targetQty) * 100).toFixed(1))
        : 0;

    const checked = calculateRecordCheckedQty(po);
    const dhuRate =
      checked > 0 && Number(po.totalDefects || 0) > 0
        ? Number(((Number(po.totalDefects || 0) / checked) * 100).toFixed(2))
        : Number(po.dhuRate ?? po.defectRate ?? 0);

    const tier: EfficiencyReportRow['tier'] =
      computedEff >= 90
        ? 'EXCEEDING'
        : computedEff >= 80
        ? 'ON_TARGET'
        : computedEff >= 65
        ? 'BELOW_TARGET'
        : 'CRITICAL';

    const date =
      po.recordDate ||
      (po.createdAt ? po.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]);

    return {
      id: po.id,
      date,
      unit: po.unit || matchedLine?.unitName || 'Unit 01',
      floor: po.floor || matchedLine?.floor || '-',
      section: po.section || matchedLine?.sectionName || 'Sewing Floor',
      line: po.sewingLine || matchedLine?.name || po.lineId || '-',
      buyer: po.buyer || '-',
      poNumber: po.orderNumber || '-',
      style: po.styleNumber || po.styleName || '-',
      shift: po.shift || 'General',
      workingHours,
      manpower,
      targetQty,
      actualQty,
      varianceQty,
      efficiencyPercent: computedEff,
      outputPerHour: workingHours > 0 ? Math.round(actualQty / workingHours) : actualQty,
      dhuRate,
      tier,
    };
  });
}

// =========================================================================
// 2. PRODUCTION LOSS ANALYSIS REPORT ENGINE
// =========================================================================

export interface ProductionLossRow {
  id: string;
  date: string;
  unit: string;
  section: string;
  line: string;
  buyer: string;
  poNumber: string;
  style: string;
  targetQty: number;
  actualQty: number;
  targetShortfallQty: number;
  rejectLossQty: number;
  unrecoveredDefectQty: number;
  totalLossQty: number;
  lossPercent: number;
  fobPrice: number;
  estimatedLossUsd: number;
  peakLossHour: string;
  primaryCause: string;
  severity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
}

export function buildProductionLossRows(
  productionOrders: ProductionOrder[],
  buyerOrders: BuyerOrder[],
  managedLines: ProductionLine[]
): ProductionLossRow[] {
  const orderByPo = new Map<string, BuyerOrder>();
  buyerOrders.forEach((bo) => {
    if (bo.orderNumber) orderByPo.set(bo.orderNumber.trim().toLowerCase(), bo);
  });

  return productionOrders.map((po) => {
    const matchedLine = findMatchingLine(po, managedLines);
    const matchedOrder = po.orderNumber
      ? orderByPo.get(po.orderNumber.trim().toLowerCase())
      : undefined;

    const targetQty = calculateRecordTargetQty(po);
    const actualQty = Number(po.completedQuantity || 0);
    const targetShortfallQty = Math.max(0, targetQty - actualQty);

    const hourlyReports = Array.isArray(po.hourlyReports) ? po.hourlyReports : [];
    let hourlyRejectSum = 0;
    let hourlyDefectSum = 0;
    let hourlyRepairedSum = 0;
    let peakLossHour = '-';
    let peakShortfall = 0;
    const defectMap: Record<string, number> = {};

    hourlyReports.forEach((hr, idx) => {
      const hrTarget = Number(hr.targetQty ?? hr.target ?? 0);
      const hrActual = Number(hr.passedQty ?? hr.actual ?? hr.checkedQty ?? 0);
      const hrShort = Math.max(0, hrTarget - hrActual);
      if (hrShort > peakShortfall) {
        peakShortfall = hrShort;
        peakLossHour = hr.hourSlot || hr.timeSlot || `Hour ${idx + 1}`;
      }
      hourlyRejectSum += Number(hr.rejectQty || 0);
      hourlyDefectSum += Number(hr.defectQty || 0);
      hourlyRepairedSum += Number(hr.repairedQty || 0);

      if (Array.isArray(hr.defectBreakdown)) {
        hr.defectBreakdown.forEach((d) => {
          const name = (d.defectType || '').trim();
          if (name && (Number(d.count) || 0) > 0) {
            defectMap[name] = (defectMap[name] || 0) + Number(d.count);
          }
        });
      } else if (hr.topDefect && (Number(hr.defectQty) || 0) > 0) {
        const name = hr.topDefect.trim();
        defectMap[name] = (defectMap[name] || 0) + Number(hr.defectQty);
      }
    });

    if (Object.keys(defectMap).length === 0 && Array.isArray(po.top3Defects)) {
      po.top3Defects.forEach((d) => {
        const name = (d.defectType || '').trim();
        if (name && (Number(d.count) || 0) > 0) {
          defectMap[name] = (defectMap[name] || 0) + Number(d.count);
        }
      });
    }

    const rejectLossQty = hourlyRejectSum > 0 ? hourlyRejectSum : Number(po.rejectQuantity || 0);
    const totalDefects = hourlyDefectSum > 0 ? hourlyDefectSum : Number(po.totalDefects || 0);
    const unrecoveredDefectQty = Math.max(0, totalDefects - hourlyRepairedSum);
    const totalLossQty = targetShortfallQty + rejectLossQty;
    const denominator = Math.max(targetQty, actualQty + rejectLossQty, 1);
    const lossPercent = Number(((totalLossQty / denominator) * 100).toFixed(1));

    const fobPrice = Number(matchedOrder?.fobPrice || 0);
    const estimatedLossUsd = Number((totalLossQty * fobPrice).toFixed(2));

    const topDefect = Object.entries(defectMap).sort((a, b) => b[1] - a[1])[0];
    const primaryCause = topDefect
      ? `${topDefect[0]} (${topDefect[1]} pcs)`
      : targetShortfallQty > 0
      ? 'Line Target Shortfall / Pacing Loss'
      : 'On Target — Minimal Loss';

    const severity: ProductionLossRow['severity'] =
      lossPercent >= 25
        ? 'CRITICAL'
        : lossPercent >= 15
        ? 'HIGH'
        : lossPercent >= 5
        ? 'MODERATE'
        : 'LOW';

    const date =
      po.recordDate ||
      (po.createdAt ? po.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]);

    return {
      id: po.id,
      date,
      unit: po.unit || matchedLine?.unitName || 'Unit 01',
      section: po.section || matchedLine?.sectionName || 'Sewing Floor',
      line: po.sewingLine || matchedLine?.name || po.lineId || '-',
      buyer: po.buyer || matchedOrder?.buyerName || '-',
      poNumber: po.orderNumber || '-',
      style: po.styleNumber || po.styleName || '-',
      targetQty,
      actualQty,
      targetShortfallQty,
      rejectLossQty,
      unrecoveredDefectQty,
      totalLossQty,
      lossPercent,
      fobPrice,
      estimatedLossUsd,
      peakLossHour,
      primaryCause,
      severity,
    };
  });
}

// =========================================================================
// 3. ORDER COMPLETION FORECAST REPORT ENGINE
// =========================================================================

export interface OrderCompletionForecastRow {
  id: string;
  poNumber: string;
  buyerName: string;
  styleNumber: string;
  styleDescription: string;
  unit: string;
  currentStage: string;
  orderQuantity: number;
  completedQty: number;
  remainingQty: number;
  completionPercent: number;
  dailyRunRate: number;
  daysNeeded: number | null;
  projectedCompletionDate: string;
  shipDate: string;
  daysUntilShip: number | null;
  scheduleVarianceDays: number | null; // positive = days ahead, negative = days late
  forecastStatus: 'COMPLETED' | 'ON_TRACK' | 'AT_RISK' | 'DELAYED' | 'NO_OUTPUT';
  fobValue: number;
}

function addDaysISO(baseDate: Date, days: number): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function diffDays(targetIso: string, baseDate: Date): number | null {
  if (!targetIso) return null;
  const parsed = new Date(`${targetIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const baseMidnight = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  return Math.round((parsed.getTime() - baseMidnight.getTime()) / 86400000);
}

export function buildOrderCompletionForecastRows(
  buyerOrders: BuyerOrder[],
  productionOrders: ProductionOrder[],
  inspections: InspectionRecord[]
): OrderCompletionForecastRow[] {
  const today = new Date();
  const todayIso = today.toISOString().split('T')[0];

  return buyerOrders.map((order) => {
    const poLower = (order.orderNumber || '').trim().toLowerCase();
    const styleLower = (order.styleNumber || '').trim().toLowerCase();

    // Match production records linked to this PO (or style if PO matches)
    const linkedProd = productionOrders.filter((p) => {
      const pPo = (p.orderNumber || '').trim().toLowerCase();
      if (poLower && pPo && pPo === poLower) return true;
      const pStyle = (p.styleNumber || '').trim().toLowerCase();
      return !pPo && Boolean(styleLower && pStyle && pStyle === styleLower);
    });

    // Unique production dates & total produced
    const dateSet = new Set<string>();
    let prodSum = 0;
    linkedProd.forEach((p) => {
      const d = p.recordDate || (p.createdAt ? p.createdAt.split('T')[0] : '');
      if (d) dateSet.add(d);
      prodSum += Number(p.completedQuantity || 0);
    });

    const trackingMaxPcs = (order.productionTracking?.stages || []).reduce(
      (max, st) => Math.max(max, Number(st.actualPcs || 0)),
      0
    );
    const wipCompleted = Math.max(
      trackingMaxPcs,
      Number(order.wipRecord?.inspectionCompletedQuantity || 0),
      Number((order.wipRecord as any)?.sewingCompletedQuantity || 0),
      Number((order.wipRecord as any)?.packingCompletedQuantity || 0)
    );

    const hasPassedFinal = inspections.some(
      (i) =>
        i.status === 'PASSED' &&
        isFinalInspectionRecord(i) &&
        collectPoNumbersFromInspection(i)
          .map((x) => x.toLowerCase())
          .includes(poLower)
    );

    const orderQty = Number(order.orderQuantity || 0);
    const isAlreadyComplete =
      order.status === 'SHIPPED' ||
      order.status === 'FINAL_AUDIT_PASS' ||
      hasPassedFinal;

    const completedQty = isAlreadyComplete
      ? orderQty
      : Math.min(orderQty, Math.max(prodSum, wipCompleted));
    const remainingQty = Math.max(0, orderQty - completedQty);
    const completionPercent =
      orderQty > 0 ? Number(((completedQty / orderQty) * 100).toFixed(1)) : 0;

    const activeDays = Math.max(dateSet.size, 1);
    const dailyRunRate = prodSum > 0 ? Math.round(prodSum / activeDays) : 0;

    let daysNeeded: number | null = null;
    let projectedCompletionDate = '-';
    if (remainingQty === 0) {
      daysNeeded = 0;
      projectedCompletionDate = todayIso;
    } else if (dailyRunRate > 0) {
      daysNeeded = Math.ceil(remainingQty / dailyRunRate);
      projectedCompletionDate = addDaysISO(today, daysNeeded);
    }

    const shipDate = order.shipDate || '';
    const daysUntilShip = diffDays(shipDate, today);
    const scheduleVarianceDays =
      daysUntilShip !== null && daysNeeded !== null ? daysUntilShip - daysNeeded : null;

    let forecastStatus: OrderCompletionForecastRow['forecastStatus'] = 'ON_TRACK';
    if (isAlreadyComplete || remainingQty === 0) {
      forecastStatus = 'COMPLETED';
    } else if (dailyRunRate === 0) {
      forecastStatus =
        daysUntilShip !== null && daysUntilShip < 0 ? 'DELAYED' : 'NO_OUTPUT';
    } else if (scheduleVarianceDays !== null && scheduleVarianceDays < 0) {
      forecastStatus = 'DELAYED';
    } else if (scheduleVarianceDays !== null && scheduleVarianceDays <= 3) {
      forecastStatus = 'AT_RISK';
    } else {
      forecastStatus = 'ON_TRACK';
    }

    return {
      id: order.id,
      poNumber: order.orderNumber || '-',
      buyerName: order.buyerName || '-',
      styleNumber: order.styleNumber || '-',
      styleDescription: order.styleDescription || '-',
      unit: order.factoryUnit || 'Unit 01',
      currentStage: order.status || order.productionTracking?.currentStage || 'PLANNED',
      orderQuantity: orderQty,
      completedQty,
      remainingQty,
      completionPercent,
      dailyRunRate,
      daysNeeded,
      projectedCompletionDate,
      shipDate: shipDate || '-',
      daysUntilShip,
      scheduleVarianceDays,
      forecastStatus,
      fobValue: Number((orderQty * Number(order.fobPrice || 0)).toFixed(2)),
    };
  });
}

// =========================================================================
// 4. FINAL INSPECTION REPORT ENGINE
// =========================================================================

export interface FinalInspectionReportRow {
  id: string;
  inspectionCode: string;
  date: string;
  inspectionType: string;
  stage: string;
  isFinal: boolean;
  poNumbers: string[];
  poDisplay: string;
  isCombined: boolean;
  buyer: string;
  styleNumber: string;
  inspectionBy: 'SELF' | 'THIRD_PARTY';
  inspectionByLabel: string;
  inspectorName: string;
  factoryUnit: string;
  orderQuantity: number;
  lotQuantity: number;
  sampleSize: number;
  criticalDefects: number;
  majorDefects: number;
  minorDefects: number;
  totalDefects: number;
  maxAllowedMajor: number;
  maxAllowedMinor: number;
  defectRatePercent: number;
  status: string;
  remarks: string;
}

export function buildFinalInspectionReportRows(
  inspections: InspectionRecord[]
): FinalInspectionReportRow[] {
  return inspections.map((rec) => {
    const pos = collectPoNumbersFromInspection(rec);
    const poDisplay = pos.length > 0 ? pos.join(', ') : rec.orderNumber || '-';
    const sampleSize = Number(rec.sampleSize || 0);
    const criticalDefects = Number(rec.criticalDefects || 0);
    const majorDefects = Number(rec.majorDefects || 0);
    const minorDefects = Number(rec.minorDefects || 0);
    const totalDefects =
      Number(rec.defectCount || 0) || criticalDefects + majorDefects + minorDefects;
    const defectRatePercent =
      sampleSize > 0 ? Number(((totalDefects / sampleSize) * 100).toFixed(2)) : 0;

    const mode: 'SELF' | 'THIRD_PARTY' =
      rec.inspectionBy === 'THIRD_PARTY' ? 'THIRD_PARTY' : 'SELF';

    return {
      id: rec.id,
      inspectionCode: rec.inspectionCode || rec.id,
      date:
        rec.inspectionDate ||
        (rec.createdAt ? rec.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
      inspectionType: rec.inspectionType || 'FINAL',
      stage: rec.stage || 'FINISHING_PACKING',
      isFinal: isFinalInspectionRecord(rec),
      poNumbers: pos,
      poDisplay,
      isCombined: Boolean(rec.isCombinedInspection || pos.length > 1),
      buyer: rec.buyer || '-',
      styleNumber: rec.styleNumber || '-',
      inspectionBy: mode,
      inspectionByLabel: mode === 'THIRD_PARTY' ? 'Third Party Inspection' : 'Self Inspection',
      inspectorName: rec.inspectorName || 'Not Specified',
      factoryUnit: rec.factoryUnit || 'Unit 01',
      orderQuantity: Number(rec.orderQuantity || 0),
      lotQuantity: Number(rec.lotQuantity || rec.orderQuantity || 0),
      sampleSize,
      criticalDefects,
      majorDefects,
      minorDefects,
      totalDefects,
      maxAllowedMajor: Number(rec.maxAllowedMajor ?? 0),
      maxAllowedMinor: Number(rec.maxAllowedMinor ?? 0),
      defectRatePercent,
      status: rec.status || 'PASSED',
      remarks: rec.remarks || '-',
    };
  });
}

// =========================================================================
// 5. BUYER-WISE QUALITY SCORECARD ENGINE
// =========================================================================

export interface BuyerQualityScorecardRow {
  buyer: string;
  totalOrders: number;
  totalOrderQty: number;
  totalProducedQty: number;
  totalCheckedQty: number;
  totalDefects: number;
  totalRejects: number;
  avgDhu: number;
  avgRft: number;
  rejectPercent: number;
  avgEfficiency: number;
  totalFinalAudits: number;
  passedFinalAudits: number;
  failedFinalAudits: number;
  finalPassRate: number | null;
  topDefect: string;
  compositeScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
}

export function buildBuyerQualityScorecardRows(
  buyerOrders: BuyerOrder[],
  productionOrders: ProductionOrder[],
  inspections: InspectionRecord[],
  dateFrom?: string,
  dateTo?: string
): BuyerQualityScorecardRow[] {
  const inRange = (dateStr?: string) => {
    if (!dateFrom && !dateTo) return true;
    const d = (dateStr || '').slice(0, 10);
    if (!d) return true;
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const buyerMap = new Map<
    string,
    {
      displayName: string;
      orders: BuyerOrder[];
      prods: ProductionOrder[];
      finalInspections: InspectionRecord[];
    }
  >();

  const ensureBuyer = (rawName?: string) => {
    const clean = (rawName || '').trim();
    if (!clean) return null;
    const key = clean.toLowerCase();
    let entry = buyerMap.get(key);
    if (!entry) {
      entry = { displayName: clean, orders: [], prods: [], finalInspections: [] };
      buyerMap.set(key, entry);
    }
    return entry;
  };

  buyerOrders.forEach((o) => {
    if (!inRange(o.cuttingStartDate || o.createdAt || o.shipDate)) return;
    const b = ensureBuyer(o.buyerName);
    if (b) b.orders.push(o);
  });

  productionOrders.forEach((p) => {
    if (!inRange(p.recordDate || p.createdAt)) return;
    const b = ensureBuyer(p.buyer);
    if (b) b.prods.push(p);
  });

  inspections.forEach((i) => {
    if (!inRange(i.inspectionDate || i.createdAt)) return;
    const b = ensureBuyer(i.buyer);
    if (b && isFinalInspectionRecord(i)) b.finalInspections.push(i);
  });

  const rows: BuyerQualityScorecardRow[] = [];

  buyerMap.forEach((entry) => {
    const totalOrders = entry.orders.length;
    const totalOrderQty = entry.orders.reduce((s, o) => s + Number(o.orderQuantity || 0), 0);

    let totalProducedQty = 0;
    let totalTargetQty = 0;
    let totalCheckedQty = 0;
    let totalDefects = 0;
    let totalRejects = 0;
    let effSum = 0;
    let effCount = 0;
    const defectCounts: Record<string, number> = {};

    entry.prods.forEach((p) => {
      const out = Number(p.completedQuantity || 0);
      const tgt = calculateRecordTargetQty(p);
      const chk = calculateRecordCheckedQty(p);
      totalProducedQty += out;
      totalTargetQty += tgt;
      totalCheckedQty += chk;
      totalDefects += Number(p.totalDefects || 0);
      totalRejects += Number(p.rejectQuantity || 0);

      if (typeof p.efficiencyPercent === 'number' && p.efficiencyPercent > 0) {
        effSum += p.efficiencyPercent;
        effCount += 1;
      } else if (tgt > 0 && out > 0) {
        effSum += Math.min(120, (out / tgt) * 100);
        effCount += 1;
      }

      if (Array.isArray(p.hourlyReports)) {
        p.hourlyReports.forEach((hr) => {
          if (Array.isArray(hr.defectBreakdown)) {
            hr.defectBreakdown.forEach((d) => {
              const nm = (d.defectType || '').trim();
              if (nm && (Number(d.count) || 0) > 0) {
                defectCounts[nm] = (defectCounts[nm] || 0) + Number(d.count);
              }
            });
          } else if (hr.topDefect && (Number(hr.defectQty) || 0) > 0) {
            const nm = hr.topDefect.trim();
            defectCounts[nm] = (defectCounts[nm] || 0) + Number(hr.defectQty);
          }
        });
      }
      if (Array.isArray(p.top3Defects)) {
        p.top3Defects.forEach((d) => {
          const nm = (d.defectType || '').trim();
          if (nm && (Number(d.count) || 0) > 0 && !defectCounts[nm]) {
            defectCounts[nm] = Number(d.count);
          }
        });
      }
    });

    const avgDhu =
      totalCheckedQty > 0 ? Number(((totalDefects / totalCheckedQty) * 100).toFixed(2)) : 0;
    const rejectPercent =
      totalCheckedQty > 0 ? Number(((totalRejects / totalCheckedQty) * 100).toFixed(2)) : 0;
    const avgRft =
      totalCheckedQty > 0
        ? Number(
            Math.max(
              0,
              Math.min(100, ((totalCheckedQty - totalDefects - totalRejects) / totalCheckedQty) * 100)
            ).toFixed(1)
          )
        : 100;
    const avgEfficiency =
      effCount > 0
        ? Number((effSum / effCount).toFixed(1))
        : totalTargetQty > 0
        ? Number(((totalProducedQty / totalTargetQty) * 100).toFixed(1))
        : 0;

    const totalFinalAudits = entry.finalInspections.length;
    const passedFinalAudits = entry.finalInspections.filter((i) => i.status === 'PASSED').length;
    const failedFinalAudits = entry.finalInspections.filter(
      (i) => i.status === 'REJECTED' || (i.status as string) === 'FAILED'
    ).length;
    const finalPassRate =
      totalFinalAudits > 0 ? Number(((passedFinalAudits / totalFinalAudits) * 100).toFixed(1)) : null;

    // Composite Quality Score (0–100):
    // - 35% Final Inspection Pass Rate (or RFT if no audits yet)
    // - 30% RFT %
    // - 20% DHU Performance (0% DHU = 100, 10%+ DHU = 0)
    // - 15% Efficiency Performance (capped at 100)
    const dhuScore = Math.max(0, Math.min(100, 100 - avgDhu * 10));
    const effScore = avgEfficiency > 0 ? Math.min(100, avgEfficiency) : 85;
    const inspScore = finalPassRate !== null ? finalPassRate : avgRft;
    const compositeScore = Number(
      (inspScore * 0.35 + avgRft * 0.3 + dhuScore * 0.2 + effScore * 0.15).toFixed(1)
    );

    const grade: BuyerQualityScorecardRow['grade'] =
      compositeScore >= 95
        ? 'A+'
        : compositeScore >= 88
        ? 'A'
        : compositeScore >= 78
        ? 'B'
        : compositeScore >= 65
        ? 'C'
        : 'D';

    const topDefEntry = Object.entries(defectCounts).sort((a, b) => b[1] - a[1])[0];
    const topDefect = topDefEntry ? `${topDefEntry[0]} (${topDefEntry[1]})` : 'None Recorded';

    rows.push({
      buyer: entry.displayName,
      totalOrders,
      totalOrderQty,
      totalProducedQty,
      totalCheckedQty,
      totalDefects,
      totalRejects,
      avgDhu,
      avgRft,
      rejectPercent,
      avgEfficiency,
      totalFinalAudits,
      passedFinalAudits,
      failedFinalAudits,
      finalPassRate,
      topDefect,
      compositeScore,
      grade,
    });
  });

  return rows.sort((a, b) => b.compositeScore - a.compositeScore);
}

// =========================================================================
// UNIFIED PDF & EXCEL/CSV EXPORT HELPERS FOR ALL 5 NEW REPORTS
// =========================================================================

export interface ReportExportColumn {
  label: string;
  align?: 'left' | 'right' | 'center';
}

export function exportGenericReportPdf(params: {
  title: string;
  docCode: string;
  department: string;
  scopeLabel: string;
  kpis: { label: string; value: string; color?: string }[];
  columns: ReportExportColumn[];
  rows: (string | number)[][];
}): void {
  if (typeof window === 'undefined') return;
  let safeRows = params.rows;
  if (params.rows.length > MAX_SAFE_PDF_ROWS) {
    const csvCols = params.columns.map((c, idx) => ({
      header: c.label,
      getValue: (r: (string | number)[]) => r[idx] ?? '',
    }));
    exportRecordsToFastCsv(params.rows as unknown as Record<string, any>[], `${params.docCode}_Full_Report`, csvCols);
    erpToast(
      `${params.rows.length.toLocaleString()} report rows detected. Downloaded ALL rows as Fast CSV and rendering first ${MAX_SAFE_PDF_ROWS} rows in PDF.`,
      'warning',
      'Large Report Export Guard'
    );
    safeRows = params.rows.slice(0, MAX_SAFE_PDF_ROWS);
  }
  const pdfSettings = loadPdfHeaderSettings();
  const dateStr = new Date().toISOString().split('T')[0];
  const headerHtml = renderPdfHeaderHtml(
    pdfSettings,
    params.title,
    params.docCode,
    dateStr,
    params.department
  );
  const sigHtml = renderPdfFooterSignaturesHtml(pdfSettings, {
    moduleKey: 'report_analysis',
    dateStr,
  });

  const kpiCardsHtml = params.kpis
    .map(
      (k) => `
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid ${k.color || '#2563eb'};border-radius:6px;padding:7px 10px;">
        <div style="font-size:7pt;font-weight:700;color:#64748b;text-transform:uppercase;">${k.label}</div>
        <div style="font-size:12pt;font-weight:800;font-family:monospace;color:${k.color || '#0f172a'};margin-top:2px;">${k.value}</div>
      </div>
    `
    )
    .join('');

  const headCells = params.columns
    .map(
      (c) =>
        `<th style="text-align:${c.align || 'left'};">${c.label}</th>`
    )
    .join('');

  const bodyRows = safeRows
    .map(
      (row, rIdx) => `
      <tr style="${rIdx % 2 === 1 ? 'background:#f8fafc;' : ''}">
        ${row
          .map(
            (cell, cIdx) =>
              `<td style="text-align:${params.columns[cIdx]?.align || 'left'};">${cell}</td>`
          )
          .join('')}
      </tr>
    `
    )
    .join('');

  const html = `<!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${params.title} - ${dateStr}</title>
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color:#0f172a; margin:0; padding:12px; font-size:8.5pt; }
        .kpi-grid { display:grid; grid-template-columns:repeat(${Math.min(params.kpis.length, 5)}, 1fr); gap:8px; margin:10px 0 12px 0; }
        table { width:100%; border-collapse:collapse; font-size:7.8pt; }
        th { background:#0f172a; color:#ffffff; padding:5px 6px; border:1px solid #0f172a; font-size:7.2pt; text-transform:uppercase; }
        td { padding:4px 6px; border:1px solid #cbd5e1; }
        .meta { display:flex; justify-content:space-between; font-size:8pt; color:#475569; margin:8px 0; }
        @media print { .no-print { display:none; } body { padding:0; } }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom:10px;display:flex;gap:8px;">
        <button onclick="window.print()" style="padding:6px 14px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save PDF</button>
        <button onclick="window.close()" style="padding:6px 14px;background:#64748b;color:#fff;border:none;border-radius:6px;cursor:pointer;">Close</button>
      </div>
      ${headerHtml}
      <div class="meta">
        <span><strong>Scope:</strong> ${params.scopeLabel}</span>
        <span><strong>Records:</strong> ${params.rows.length} | <strong>Generated:</strong> ${dateStr}</span>
      </div>
      <div class="kpi-grid">${kpiCardsHtml}</div>
      <table>
        <thead><tr>${headCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
      <div style="margin-top:16px;">${sigHtml}</div>
    </body>
  </html>`;

  const w = window.open('', '_blank');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}

export function exportGenericReportExcel(params: {
  fileName: string;
  sheetTitle: string;
  scopeLabel: string;
  columns: string[];
  rows: (string | number)[][];
}): void {
  if (typeof window === 'undefined') return;
  if (params.rows.length > MAX_SAFE_HTML_EXCEL_ROWS) {
    const csvCols = params.columns.map((label, idx) => ({
      header: label,
      getValue: (r: (string | number)[]) => r[idx] ?? '',
    }));
    exportRecordsToFastCsv(params.rows as unknown as Record<string, any>[], `${params.fileName}_Fast`, csvCols);
    erpToast(
      `Exported all ${params.rows.length.toLocaleString()} report rows as Fast Excel CSV (.csv).`,
      'success',
      'Fast Large-Dataset Export'
    );
    return;
  }
  const dateStr = new Date().toISOString().split('T')[0];
  const headHtml = params.columns.map((c) => `<th>${c}</th>`).join('');
  const bodyHtml = params.rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${cell ?? ''}</td>`).join('')}</tr>`
    )
    .join('');

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8" />
      <style>
        th { background:#1e3a8a; color:#ffffff; font-weight:bold; border:1px solid #cbd5e1; }
        td { border:1px solid #cbd5e1; font-size:10pt; }
      </style>
    </head>
    <body>
      <h2>${params.sheetTitle}</h2>
      <p><strong>Scope:</strong> ${params.scopeLabel} | <strong>Date:</strong> ${dateStr} | <strong>Total Rows:</strong> ${params.rows.length}</p>
      <table>
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </body>
  </html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${params.fileName}_${dateStr}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
