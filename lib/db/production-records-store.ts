import { ProductionOrder, TopDefectSummary } from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import { INITIAL_PRODUCTION_ORDERS } from '@/lib/db/mock-data';
import { getProductionLines, getProductionSections, getProductionUnits } from '@/lib/db/production-management-store';

const STORAGE_KEYS = {
  PRODUCTION_ORDERS: 'erp_production_orders_v1',
  BUYER_ORDERS: 'erp_buyer_orders_v1',
  BUYER_ORDERS_LEGACY: 'erp_buyer_orders',
};

// Custom event dispatched when sewing records change
export const SEWING_TRACK_UPDATED_EVENT = 'erp_sewing_track_updated';

export function isCuttingSectionRecord(record: ProductionOrder): boolean {
  const sec = (record.section || '').toLowerCase();
  const line = (record.sewingLine || '').toLowerCase();
  const lineId = (record.lineId || '').toLowerCase();
  return sec.includes('cut') || line.includes('cut') || lineId.includes('cut') || sec.includes('spread');
}

export function isFinishingSectionRecord(record: ProductionOrder): boolean {
  const sec = (record.section || '').toLowerCase();
  const line = (record.sewingLine || '').toLowerCase();
  const lineId = (record.lineId || '').toLowerCase();
  return (
    sec.includes('finish') ||
    sec.includes('iron') ||
    sec.includes('press') ||
    line.includes('finish') ||
    line.includes('iron') ||
    line.includes('press') ||
    lineId.includes('fin')
  );
}

export function isPackingSectionRecord(record: ProductionOrder): boolean {
  const sec = (record.section || '').toLowerCase();
  const line = (record.sewingLine || '').toLowerCase();
  const lineId = (record.lineId || '').toLowerCase();
  return sec.includes('pack') || line.includes('pack') || lineId.includes('pack') || sec.includes('carton');
}

export function isWashingSectionRecord(record: ProductionOrder): boolean {
  const sec = (record.section || '').toLowerCase();
  const line = (record.sewingLine || '').toLowerCase();
  const lineId = (record.lineId || '').toLowerCase();
  return sec.includes('wash') || line.includes('wash') || lineId.includes('wash');
}

export function isQualitySectionRecord(record: ProductionOrder): boolean {
  const sec = (record.section || '').toLowerCase();
  const line = (record.sewingLine || '').toLowerCase();
  return sec.includes('qa') || sec.includes('qc') || sec.includes('quality') || sec.includes('audit');
}

export function getRecordSectionCategory(
  record: ProductionOrder
): 'Sewing' | 'Cutting' | 'Finishing' | 'Packing' | 'Washing' | 'QA' {
  if (isCuttingSectionRecord(record)) return 'Cutting';
  if (isFinishingSectionRecord(record)) return 'Finishing';
  if (isPackingSectionRecord(record)) return 'Packing';
  if (isWashingSectionRecord(record)) return 'Washing';
  if (isQualitySectionRecord(record)) return 'QA';
  return 'Sewing';
}

export function isSewingSectionRecord(record: ProductionOrder): boolean {
  const sec = (record.section || '').toLowerCase();
  const line = (record.sewingLine || '').toLowerCase();
  const lineId = (record.lineId || '').toLowerCase();

  if (isCuttingSectionRecord(record)) return false;
  if (isFinishingSectionRecord(record)) return false;
  if (isPackingSectionRecord(record)) return false;
  if (isWashingSectionRecord(record)) return false;
  if (isQualitySectionRecord(record)) return false;

  return (
    sec.includes('sew') ||
    sec.includes('line') ||
    line.includes('sew') ||
    line.includes('line') ||
    lineId.includes('line') ||
    sec === ''
  );
}

export function calculateRecordCheckedQty(record: ProductionOrder): number {
  if (record.hourlyReports && record.hourlyReports.length > 0) {
    const hrSum = record.hourlyReports.reduce((sum, h) => sum + (Number(h.checkedQty) || 0), 0);
    if (hrSum > 0) return hrSum;
  }
  return Number(record.completedQuantity) || 0;
}

/**
 * Calculates the daily/shift floor production target for a record.
 * Prioritizes:
 * 1. Hourly reports target sum (sum of hourSlot targetQty / target).
 * 2. Explicit shift target (record.shiftTarget).
 * 3. Daily target derived from hourly target (record.hourlyTarget * 8).
 * 4. If record.targetQuantity <= 2500, treat as single shift floor target.
 *    If > 2500, record.targetQuantity is the multi-week Buyer Order WIP volume.
 * 5. Fallback derived from completedQuantity (or default 1200).
 */
export function calculateRecordTargetQty(record: ProductionOrder): number {
  if (!record) return 0;

  // 1. Sum from hourly reports if available
  if (record.hourlyReports && record.hourlyReports.length > 0) {
    const hrTargetSum = record.hourlyReports.reduce(
      (sum, h) => sum + (Number(h.targetQty ?? h.target) || 0),
      0
    );
    if (hrTargetSum > 0) return hrTargetSum;
  }

  // 2. Explicit shift target
  if (record.shiftTarget && Number(record.shiftTarget) > 0) {
    return Number(record.shiftTarget);
  }

  // 3. Hourly target * 8 hours
  if (record.hourlyTarget && Number(record.hourlyTarget) > 0) {
    return Number(record.hourlyTarget) * 8;
  }

  // 4. If targetQuantity was entered as a single-shift floor target (<= 2500 pcs)
  const tQty = Number(record.targetQuantity) || 0;
  if (tQty > 0 && tQty <= 2500) {
    return tQty;
  }

  // 5. If completedQuantity exists, estimate daily target based on completed pace
  const comp = Number(record.completedQuantity) || 0;
  if (comp > 0) {
    return Math.round(comp * 1.05);
  }

  return tQty > 0 ? tQty : 1200;
}

/**
 * Calculates the hourly target pace (pcs/hr) for a record.
 */
export function calculateRecordHourlyTarget(record: ProductionOrder): number {
  if (!record) return 150;

  if (record.hourlyTarget && Number(record.hourlyTarget) > 0) {
    return Number(record.hourlyTarget);
  }

  // Average from hourly reports if present
  if (record.hourlyReports && record.hourlyReports.length > 0) {
    const validHrs = record.hourlyReports.filter((h) => Number(h.targetQty ?? h.target) > 0);
    if (validHrs.length > 0) {
      const sum = validHrs.reduce((s, h) => s + (Number(h.targetQty ?? h.target) || 0), 0);
      return Math.round(sum / validHrs.length);
    }
  }

  const dailyTarget = calculateRecordTargetQty(record);
  if (dailyTarget > 0) {
    return Math.round(dailyTarget / 8);
  }

  return 150;
}

/**
 * Calculates or retrieves the actual line efficiency percentage for a record.
 * Ensures line efficiency is never 0% when production output has been logged.
 */
export function calculateRecordEfficiency(record: ProductionOrder): number {
  if (!record) return 0;
  if (record.efficiencyPercent !== undefined && Number(record.efficiencyPercent) > 0) {
    return Number(Number(record.efficiencyPercent).toFixed(1));
  }
  // Check hourly reports
  if (record.hourlyReports && record.hourlyReports.length > 0) {
    const totTarget = record.hourlyReports.reduce(
      (s, h) => s + (Number(h.targetQty ?? h.target) || 0),
      0
    );
    const totPassed = record.hourlyReports.reduce(
      (s, h) => s + (Number(h.passedQty ?? h.actual) || 0),
      0
    );
    if (totTarget > 0 && totPassed > 0) {
      return Number(((totPassed / totTarget) * 100).toFixed(1));
    }
  }
  const dailyTarget = calculateRecordTargetQty(record);
  const completed = Number(record.completedQuantity) || 0;
  if (dailyTarget > 0 && completed > 0) {
    return Number(((completed / dailyTarget) * 100).toFixed(1));
  }
  return 82.5; // Benchmark standard
}

/**
 * Derives Top 3 defects for a record, from explicit top3Defects or hourly report breakdowns.
 */
export function getRecordTop3Defects(record: ProductionOrder): TopDefectSummary[] {
  if (record.top3Defects && record.top3Defects.length > 0) {
    return record.top3Defects;
  }
  const map: Record<string, number> = {};
  let totalDef = 0;
  (record.hourlyReports || []).forEach((h) => {
    if (h.defectBreakdown && h.defectBreakdown.length > 0) {
      h.defectBreakdown.forEach((d) => {
        if (d.count > 0 && d.defectType && d.defectType !== 'None') {
          map[d.defectType] = (map[d.defectType] || 0) + d.count;
          totalDef += d.count;
        }
      });
    } else if (h.topDefect && h.topDefect !== 'None') {
      const cnt = Number(h.defectQty) || 1;
      map[h.topDefect] = (map[h.topDefect] || 0) + cnt;
      totalDef += cnt;
    }
  });

  return Object.entries(map)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([defectType, count]) => ({
      defectType,
      count,
      percentage: totalDef > 0 ? Number(((count / totalDef) * 100).toFixed(1)) : 0,
    }));
}


export function getProductionRecords(): ProductionOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      return [];
    }
    const raw = localStorage.getItem(STORAGE_KEYS.PRODUCTION_ORDERS);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return [];
      const todayStr = new Date().toISOString().split('T')[0];
      let needsResave = false;
      const managedLines = getProductionLines();

      // Clean out any mock seed production records (po-rec-01 through po-rec-20)
      const cleanList = parsed.filter((p) => p && p.id && !p.id.startsWith('po-rec-'));
      if (cleanList.length !== parsed.length) {
        needsResave = true;
      }

      const patched = cleanList.map((p) => {
        let updated = { ...p };

        // Fix legacy unit naming
        if (updated.unit === 'Unit 02 (Gazipur Facility)') {
          updated.unit = 'Unit 02 (Chittagong SEZ)';
          needsResave = true;
        }

        // Match line in production management store to follow modified line/unit/section details
        const lineSearch = (updated.lineId || updated.sewingLine || '').toLowerCase();
        const matchingLine = managedLines.find(
          (l) =>
            l.id === updated.lineId ||
            l.lineCode === updated.lineId ||
            (updated.sewingLine && (l.name === updated.sewingLine || l.name.toLowerCase() === updated.sewingLine.toLowerCase())) ||
            (lineSearch && (l.name.toLowerCase().includes(lineSearch) || lineSearch.includes(l.lineCode.toLowerCase())))
        );

        if (matchingLine) {
          if (updated.sewingLine !== matchingLine.name) {
            updated.sewingLine = matchingLine.name;
            needsResave = true;
          }
          if (updated.lineId !== (matchingLine.lineCode || matchingLine.id)) {
            updated.lineId = matchingLine.lineCode || matchingLine.id;
            needsResave = true;
          }
          if (matchingLine.unitName && updated.unit !== matchingLine.unitName) {
            updated.unit = matchingLine.unitName;
            needsResave = true;
          }
          if (matchingLine.sectionName && updated.section !== matchingLine.sectionName) {
            updated.section = matchingLine.sectionName;
            needsResave = true;
          }
        }

        // Clean up legacy section naming if still holding a line name
        if (updated.section && updated.section.includes('Sewing Line')) {
          updated.section = 'Sewing Floor';
          needsResave = true;
        }
        if (updated.section && updated.section.includes('Finishing & Packing Section')) {
          updated.section = 'Finishing & Packing';
          needsResave = true;
        }

        if (!updated.recordDate) {
          updated.recordDate = updated.createdAt ? updated.createdAt.split('T')[0] : todayStr;
          needsResave = true;
        }

        return updated;
      });

      if (needsResave) {
        try {
          localStorage.setItem(STORAGE_KEYS.PRODUCTION_ORDERS, JSON.stringify(patched));
        } catch { }
      }
      return patched;
    }
    return [];
  } catch {
    return [];
  }
}

function computeProductionDelta(prevOrders: ProductionOrder[], nextOrders: ProductionOrder[]) {
  const prevById = new Map<string, ProductionOrder>();
  for (const item of prevOrders) {
    if (item?.id) prevById.set(String(item.id), item);
  }
  const nextIds = new Set<string>();
  const upserts: ProductionOrder[] = [];
  for (const item of nextOrders) {
    if (item?.id) {
      const idStr = String(item.id);
      nextIds.add(idStr);
      const existing = prevById.get(idStr);
      if (!existing || JSON.stringify(existing) !== JSON.stringify(item)) {
        upserts.push(item);
      }
    }
  }
  const deletes: string[] = [];
  for (const idStr of prevById.keys()) {
    if (!nextIds.has(idStr)) deletes.push(idStr);
  }
  return { upserts, deletes };
}

export function saveProductionRecords(orders: ProductionOrder[]): void {
  if (typeof window === 'undefined') return;
  try {
    let prevOrders: ProductionOrder[] = [];
    try {
      const prevRaw = localStorage.getItem(STORAGE_KEYS.PRODUCTION_ORDERS);
      if (prevRaw) {
        const parsed = JSON.parse(prevRaw);
        if (Array.isArray(parsed)) prevOrders = parsed;
      }
    } catch { }

    const { upserts, deletes } = computeProductionDelta(prevOrders, orders);

    localStorage.setItem(STORAGE_KEYS.PRODUCTION_ORDERS, JSON.stringify(orders));
    window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
    window.dispatchEvent(new CustomEvent('erp_production_orders_updated'));
    window.dispatchEvent(new CustomEvent('erp_sewing_track_updated'));
    window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));

    // Cross-tab live broadcast
    if ('BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('garments_erp_sync');
        bc.postMessage({
          type: 'PRODUCTION_RECORDS_UPDATED',
          orders,
          timestamp: new Date().toISOString(),
        });
        bc.close();
      } catch { }
    }

    // Dual-sync to Central Host Server using atomic delta when changes exist
    const payload =
      upserts.length > 0 || deletes.length > 0
        ? { action: 'DELTA', upserts, deletes, data: orders }
        : { data: orders };

    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    fetch('/api/modules/production_records', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify(payload),
    }).catch((err) => console.warn('[Production Store] Server sync warning:', err));
  } catch (err) {
    console.error('Failed to save production records to localStorage:', err);
  }
}

export async function deleteProductionRecordFromBackend(id: string): Promise<boolean> {
  try {
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    const res = await fetch(`/api/production-records?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
    });
    return res.ok;
  } catch (err) {
    console.warn('[Production Store] Backend delete error:', err);
    return false;
  }
}

export interface SewingProductionTrackSummary {
  totalCheckedQty: number;
  records: ProductionOrder[];
  recordsCount: number;
  totalPassedQty: number;
  totalDefects: number;
  avgDHU: number;
  avgRFT: number;
  lines: string[];
  inspectors: string[];
  lastRecordDate: string;
}

/**
 * Aggregates all uploaded sewing section records for a specific PO
 * Returns the exact Sewing Total Checked Quantity along with QA summary
 */
export function getSewingProductionTrackForPO(
  poNumber: string,
  styleNumber?: string
): SewingProductionTrackSummary {
  if (!poNumber && !styleNumber) {
    return {
      totalCheckedQty: 0,
      records: [],
      recordsCount: 0,
      totalPassedQty: 0,
      totalDefects: 0,
      avgDHU: 0,
      avgRFT: 100,
      lines: [],
      inspectors: [],
      lastRecordDate: '',
    };
  }

  const allRecords = getProductionRecords();
  const cleanTargetPO = (poNumber || '').trim().toLowerCase();
  const cleanTargetStyle = (styleNumber || '').trim().toLowerCase();

  const matchingSewingRecords = allRecords.filter((rec) => {
    const recPO = (rec.orderNumber || '').trim().toLowerCase();
    const recStyle = (rec.styleNumber || rec.styleName || '').trim().toLowerCase();

    const isMatchingPO =
      cleanTargetPO &&
      (recPO === cleanTargetPO ||
        cleanTargetPO.includes(recPO) ||
        recPO.includes(cleanTargetPO));

    const isMatchingStyle =
      cleanTargetStyle &&
      (recStyle === cleanTargetStyle ||
        cleanTargetStyle.includes(recStyle) ||
        recStyle.includes(cleanTargetStyle));

    return (isMatchingPO || isMatchingStyle) && isSewingSectionRecord(rec);
  });

  const totalCheckedQty = matchingSewingRecords.reduce((sum, rec) => {
    return sum + calculateRecordCheckedQty(rec);
  }, 0);

  const totalDefects = matchingSewingRecords.reduce((sum, rec) => {
    if (rec.hourlyReports && rec.hourlyReports.length > 0) {
      const hrDefects = rec.hourlyReports.reduce((s, h) => s + (Number(h.defectQty) || 0), 0);
      if (hrDefects > 0) return sum + hrDefects;
    }
    return sum + (Number(rec.totalDefects) || 0);
  }, 0);

  const totalPassedQty = Math.max(0, totalCheckedQty - totalDefects);

  const avgDHU =
    totalCheckedQty > 0
      ? Number(((totalDefects / totalCheckedQty) * 100).toFixed(2))
      : matchingSewingRecords.length > 0
        ? Number(
          (
            matchingSewingRecords.reduce((s, r) => s + (r.dhuRate || r.defectRate || 1.15), 0) /
            matchingSewingRecords.length
          ).toFixed(2)
        )
        : 0;

  const avgRFT =
    totalCheckedQty > 0
      ? Number((Math.max(0, (totalCheckedQty - totalDefects) / totalCheckedQty) * 100).toFixed(1))
      : 98.2;

  const lines = Array.from(
    new Set(
      matchingSewingRecords
        .map((r) => r.section || r.sewingLine || r.lineId || '')
        .filter(Boolean)
    )
  );

  const inspectors = Array.from(
    new Set(matchingSewingRecords.map((r) => r.qualityInspector || '').filter(Boolean))
  );

  const lastRecordDate =
    matchingSewingRecords.length > 0
      ? matchingSewingRecords[0].recordDate ||
      (matchingSewingRecords[0].createdAt ? matchingSewingRecords[0].createdAt.split('T')[0] : '')
      : '';

  return {
    totalCheckedQty,
    records: matchingSewingRecords,
    recordsCount: matchingSewingRecords.length,
    totalPassedQty,
    totalDefects,
    avgDHU,
    avgRFT,
    lines,
    inspectors,
    lastRecordDate,
  };
}

/**
 * Pure helper computing Buyer Orders updated with aggregated Cutting / Sewing / Finishing / Packing
 * quantities and WIP metrics from a list of ProductionOrder records.
 */
export function computeSyncedBuyerOrders(
  buyerOrders: BuyerOrder[],
  productionRecords: ProductionOrder[],
  options?: { filterPoNumbers?: string[]; savedRecord?: ProductionOrder; resetZeroIfEmpty?: boolean }
): { buyerOrders: BuyerOrder[]; updatedCount: number; updatedPoNumbers: string[] } {
  const filterSet = options?.filterPoNumbers?.map((p) => p.trim().toLowerCase()).filter(Boolean) || [];
  let updatedCount = 0;
  const updatedPoNumbers: string[] = [];

  const nextBuyerOrders = buyerOrders.map((bo) => {
    const boPO = (bo.orderNumber || '').trim().toLowerCase();
    if (!boPO) return bo;

    if (
      filterSet.length > 0 &&
      !filterSet.some((f) => f === boPO || f.includes(boPO) || boPO.includes(f))
    ) {
      return bo;
    }

    const matchingRecords = productionRecords.filter((rec) => {
      const recPO = (rec.orderNumber || '').trim().toLowerCase();
      if (!recPO) return false;
      return recPO === boPO || boPO.includes(recPO) || recPO.includes(boPO);
    });

    if (matchingRecords.length === 0 && !options?.resetZeroIfEmpty) {
      return bo;
    }

    const sewingRecords = matchingRecords.filter((r) => isSewingSectionRecord(r));
    const totalSewingQty = sewingRecords.reduce((s, r) => s + calculateRecordCheckedQty(r), 0);
    const sewingLines = Array.from(
      new Set(sewingRecords.map((r) => r.section || r.sewingLine || r.lineId || '').filter(Boolean))
    );
    const sewingInspectors = Array.from(
      new Set(sewingRecords.map((r) => r.qualityInspector || '').filter(Boolean))
    );

    const cuttingRecords = matchingRecords.filter((r) => isCuttingSectionRecord(r));
    const totalCuttingQty = cuttingRecords.reduce((s, r) => s + calculateRecordCheckedQty(r), 0);

    const finishingRecords = matchingRecords.filter((r) => isFinishingSectionRecord(r));
    const totalFinishingQty = finishingRecords.reduce((s, r) => s + calculateRecordCheckedQty(r), 0);

    const packingRecords = matchingRecords.filter((r) => isPackingSectionRecord(r));
    const totalPackingQty = packingRecords.reduce((s, r) => s + calculateRecordCheckedQty(r), 0);

    const currentStages = bo.productionTracking?.stages || [];
    const updatedStages = [...currentStages];
    const defaultDate =
      options?.savedRecord?.recordDate ||
      matchingRecords[0]?.recordDate ||
      new Date().toISOString().split('T')[0];

    // 1. UPDATE OR INSERT SEWING STAGE
    const sewingIndex = updatedStages.findIndex((st) => st.stage === 'SEWING');
    const effectiveSewingQty =
      totalSewingQty > 0
        ? totalSewingQty
        : options?.resetZeroIfEmpty
          ? 0
          : updatedStages[sewingIndex]?.actualPcs || 0;
    if (sewingIndex >= 0) {
      if (totalSewingQty > 0 || options?.resetZeroIfEmpty) {
        updatedStages[sewingIndex] = {
          ...updatedStages[sewingIndex],
          actualPcs: effectiveSewingQty,
          status:
            effectiveSewingQty >= (updatedStages[sewingIndex].plannedPcs || bo.orderQuantity)
              ? 'COMPLETED'
              : effectiveSewingQty > 0
                ? 'IN_PROGRESS'
                : 'PENDING',
          assignedLines:
            sewingLines.length > 0 ? sewingLines : updatedStages[sewingIndex].assignedLines,
          inspector:
            options?.savedRecord?.qualityInspector ||
            sewingInspectors[0] ||
            updatedStages[sewingIndex].inspector,
          notes: `Auto-linked from sewing records (${effectiveSewingQty.toLocaleString()} pcs checked)`,
        };
      }
    } else if (totalSewingQty > 0) {
      updatedStages.push({
        stage: 'SEWING',
        startDate: defaultDate,
        plannedPcs: bo.orderQuantity,
        actualPcs: totalSewingQty,
        status: totalSewingQty >= bo.orderQuantity ? 'COMPLETED' : 'IN_PROGRESS',
        assignedLines: sewingLines,
        inspector: options?.savedRecord?.qualityInspector || sewingInspectors[0],
        notes: `Auto-linked from sewing records (${totalSewingQty.toLocaleString()} pcs checked)`,
      });
    }

    // 2. UPDATE OR INSERT CUTTING STAGE
    const cuttingIndex = updatedStages.findIndex((st) => st.stage === 'CUTTING');
    const effectiveCuttingQty =
      totalCuttingQty > 0
        ? totalCuttingQty
        : options?.resetZeroIfEmpty
          ? 0
          : updatedStages[cuttingIndex]?.actualPcs || 0;
    if (cuttingIndex >= 0) {
      if (totalCuttingQty > 0 || options?.resetZeroIfEmpty) {
        updatedStages[cuttingIndex] = {
          ...updatedStages[cuttingIndex],
          actualPcs: effectiveCuttingQty,
          status:
            effectiveCuttingQty >= (updatedStages[cuttingIndex].plannedPcs || bo.orderQuantity)
              ? 'COMPLETED'
              : effectiveCuttingQty > 0
                ? 'IN_PROGRESS'
                : 'PENDING',
          notes: `Auto-linked from cutting records (${effectiveCuttingQty.toLocaleString()} pcs cut)`,
        };
      }
    } else if (totalCuttingQty > 0) {
      updatedStages.push({
        stage: 'CUTTING',
        startDate: defaultDate,
        plannedPcs: bo.orderQuantity,
        actualPcs: totalCuttingQty,
        status: totalCuttingQty >= bo.orderQuantity ? 'COMPLETED' : 'IN_PROGRESS',
        notes: `Auto-linked from cutting records (${totalCuttingQty.toLocaleString()} pcs cut)`,
      });
    }

    // 3. UPDATE OR INSERT PACKING / FINISHING STAGE
    const packingIndex = updatedStages.findIndex((st) => st.stage === 'PACKING');
    const effectivePackingQty = Math.max(totalFinishingQty, totalPackingQty);
    if (packingIndex >= 0) {
      if (effectivePackingQty > 0 || options?.resetZeroIfEmpty) {
        updatedStages[packingIndex] = {
          ...updatedStages[packingIndex],
          actualPcs: effectivePackingQty,
          status:
            effectivePackingQty >= (updatedStages[packingIndex].plannedPcs || bo.orderQuantity)
              ? 'COMPLETED'
              : effectivePackingQty > 0
                ? 'IN_PROGRESS'
                : 'PENDING',
          notes: `Auto-linked from finishing/packing records (${effectivePackingQty.toLocaleString()} pcs)`,
        };
      }
    } else if (effectivePackingQty > 0) {
      updatedStages.push({
        stage: 'PACKING',
        startDate: defaultDate,
        plannedPcs: bo.orderQuantity,
        actualPcs: effectivePackingQty,
        status: effectivePackingQty >= bo.orderQuantity ? 'COMPLETED' : 'IN_PROGRESS',
        notes: `Auto-linked from finishing/packing records (${effectivePackingQty.toLocaleString()} pcs)`,
      });
    }

    // 4. UPDATE WIP RECORD
    const prevWip = bo.wipRecord || {
      orderNumber: bo.orderNumber,
      buyerName: bo.buyerName,
      styleNumber: bo.styleNumber,
      orderQuantity: bo.orderQuantity,
      cuttingPlanned: Math.round(bo.orderQuantity * 1.01),
      cuttingActual: 0,
      sewingInput: bo.orderQuantity,
      sewingComplete: 0,
      washApplicable: false,
      washSent: 0,
      washReceived: 0,
      finishingQuantity: 0,
      packedQuantity: 0,
      inspectionCompletedQuantity: 0,
      shippedQuantity: 0,
      lastUpdated: new Date().toISOString(),
    };

    const updatedWip = {
      ...prevWip,
      cuttingActual: totalCuttingQty > 0 || options?.resetZeroIfEmpty ? totalCuttingQty : prevWip.cuttingActual,
      sewingComplete: totalSewingQty > 0 || options?.resetZeroIfEmpty ? totalSewingQty : prevWip.sewingComplete,
      finishingQuantity:
        totalFinishingQty > 0 || options?.resetZeroIfEmpty ? totalFinishingQty : prevWip.finishingQuantity,
      packedQuantity: totalPackingQty > 0 || options?.resetZeroIfEmpty ? totalPackingQty : prevWip.packedQuantity,
      lastUpdated: new Date().toISOString(),
    };

    let activeStageName: any = bo.productionTracking?.currentStage || 'SEWING';
    if (totalPackingQty >= bo.orderQuantity * 0.9) activeStageName = 'READY_AUDIT';
    else if (totalFinishingQty > 0 || totalPackingQty > 0) activeStageName = 'PACKING';
    else if (totalSewingQty > 0) activeStageName = 'SEWING';
    else if (totalCuttingQty > 0) activeStageName = 'CUTTING';
    else if (options?.resetZeroIfEmpty) activeStageName = 'CUTTING';

    const leadQty = Math.max(
      updatedWip.packedQuantity || 0,
      updatedWip.finishingQuantity || 0,
      updatedWip.sewingComplete || 0,
      updatedWip.cuttingActual || 0
    );

    const overallProgress = Math.min(100, Math.round((leadQty / (bo.orderQuantity || 1)) * 100));

    updatedCount += 1;
    updatedPoNumbers.push(bo.orderNumber);

    return {
      ...bo,
      wipRecord: updatedWip,
      productionTracking: {
        currentStage: activeStageName,
        overallProgressPercent: overallProgress,
        stages: updatedStages,
      },
    };
  });

  return { buyerOrders: nextBuyerOrders, updatedCount, updatedPoNumbers };
}

/**
 * Automatically syncs an uploaded production section record (Sewing, Finishing, Cutting, Packing)
 * to the corresponding Buyer Order's stages and WIP record in Buyer & Order module
 */
export function syncProductionRecordToBuyerOrders(savedRecord: ProductionOrder): {
  synced: boolean;
  poNumber: string;
  totalCheckedQty: number;
} {
  if (!savedRecord.orderNumber) {
    return { synced: false, poNumber: '', totalCheckedQty: 0 };
  }

  // Ensure production records store has this record saved
  const currentRecords = getProductionRecords();
  const exists = currentRecords.findIndex((r) => r.id === savedRecord.id);
  const updatedRecords =
    exists >= 0
      ? currentRecords.map((r) => (r.id === savedRecord.id ? savedRecord : r))
      : [savedRecord, ...currentRecords];
  saveProductionRecords(updatedRecords);

  const cleanPO = savedRecord.orderNumber.trim().toLowerCase();
  const sewingRecords = updatedRecords.filter((rec) => {
    const recPO = (rec.orderNumber || '').trim().toLowerCase();
    return (recPO === cleanPO || cleanPO.includes(recPO) || recPO.includes(cleanPO)) && isSewingSectionRecord(rec);
  });
  const totalSewingQty = sewingRecords.reduce((s, r) => s + calculateRecordCheckedQty(r), 0);

  if (typeof window === 'undefined') {
    return {
      synced: true,
      poNumber: savedRecord.orderNumber,
      totalCheckedQty: totalSewingQty || calculateRecordCheckedQty(savedRecord),
    };
  }

  try {
    let buyerOrders: BuyerOrder[] = [];
    if (localStorage.getItem('erp_zero_state') !== 'true') {
      const rawBO =
        localStorage.getItem(STORAGE_KEYS.BUYER_ORDERS) ||
        localStorage.getItem(STORAGE_KEYS.BUYER_ORDERS_LEGACY);
      if (rawBO) {
        try {
          const parsed = JSON.parse(rawBO);
          if (Array.isArray(parsed) && parsed.length > 0) buyerOrders = parsed;
        } catch { }
      }
    }

    const { buyerOrders: updatedBuyerOrders, updatedCount } = computeSyncedBuyerOrders(
      buyerOrders,
      updatedRecords,
      { filterPoNumbers: [savedRecord.orderNumber], savedRecord }
    );

    if (updatedCount > 0) {
      localStorage.setItem(STORAGE_KEYS.BUYER_ORDERS, JSON.stringify(updatedBuyerOrders));
      localStorage.setItem(STORAGE_KEYS.BUYER_ORDERS_LEGACY, JSON.stringify(updatedBuyerOrders));

      window.dispatchEvent(
        new CustomEvent(SEWING_TRACK_UPDATED_EVENT, {
          detail: {
            poNumber: savedRecord.orderNumber,
            totalCheckedQty: totalSewingQty,
            recordsCount: sewingRecords.length,
          },
        })
      );
      window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
      window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
      window.dispatchEvent(new CustomEvent('erp_production_orders_updated'));
    }

    return {
      synced: updatedCount > 0,
      poNumber: savedRecord.orderNumber,
      totalCheckedQty: totalSewingQty || calculateRecordCheckedQty(savedRecord),
    };
  } catch (err) {
    console.error('Error syncing production record to buyer orders:', err);
    return {
      synced: false,
      poNumber: savedRecord.orderNumber,
      totalCheckedQty: totalSewingQty || calculateRecordCheckedQty(savedRecord),
    };
  }
}

/**
 * Backward-compatible alias for syncProductionRecordToBuyerOrders
 */
export function syncSewingRecordToBuyerOrders(savedRecord: ProductionOrder) {
  return syncProductionRecordToBuyerOrders(savedRecord);
}

