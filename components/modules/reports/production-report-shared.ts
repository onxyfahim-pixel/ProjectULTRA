import { ProductionOrder, InspectionRecord } from '@/lib/types/erp';
import { ProductionLine } from '@/lib/types/production-management';
import { getProductionLines } from '@/lib/db/production-management-store';
import { getProductionRecords, calculateRecordCheckedQty } from '@/lib/db/production-records-store';
import { getStoredInspections } from '@/lib/db/wip-record-store';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';

export const REPORT_HOUR_KEYS = [
  'hour1',
  'hour2',
  'hour3',
  'hour4',
  'hour5',
  'hour6',
  'hour7',
  'hour8',
  'hour9',
  'hour10',
  'hour11',
  'hour12',
  'hour13',
  'hour14',
  'hour15',
] as const;

export interface EnrichedProductionReportBase {
  date: string;
  poNumber: string;
  unit: string;
  floor: string;
  section: string;
  line: string;
  buyer: string;
  style: string;
  styleNumber?: string;
  shift: string;
  checkedQty: number;
  passedQty: number;
  rejectQty: number;
  totalDefects: number;
  repairedQty: number;
  unrecoveredDefects: number;
  rejectPercent: number;
  dhuRate: number;
  rftRate: number;
  topDefectReason: string;
  hourlyDefects: number[];
  hourlyRejects: number[];
  workingHour: number;
  qualityStatus: 'PASSED' | 'PENDING' | 'REJECTED' | 'IN_PROGRESS';
  reviewStatus: 'REVIEWED' | 'PENDING';
  qualityInspector: string;
  supervisorName: string;
  remarks?: string;
  sourceOrderId?: string;
  lastSyncedAt: string;
  defectBreakdownMap: Record<string, number>;
}

export function findMatchingLine(po: ProductionOrder, managedLines: ProductionLine[]): ProductionLine | undefined {
  const poLineId = (po.lineId || '').toLowerCase().trim();
  const poLineName = (po.sewingLine || '').toLowerCase().trim();
  return managedLines.find((line) => {
    const code = (line.lineCode || '').toLowerCase().trim();
    const name = (line.name || '').toLowerCase().trim();
    const id = (line.id || '').toLowerCase().trim();
    if (poLineId && (poLineId === code || poLineId === id)) return true;
    if (poLineName && (poLineName === name || poLineName.includes(name) || name.includes(poLineName))) return true;
    if (code && poLineId && (poLineId.includes(code) || code.includes(poLineId))) return true;
    return false;
  });
}

function collectDefectCounts(po: ProductionOrder): Record<string, number> {
  const counts: Record<string, number> = {};
  if (Array.isArray(po.hourlyReports)) {
    for (const hr of po.hourlyReports) {
      if (Array.isArray(hr.defectBreakdown) && hr.defectBreakdown.length > 0) {
        for (const item of hr.defectBreakdown) {
          const name = (item.defectType || '').trim();
          if (name && (Number(item.count) || 0) > 0) {
            counts[name] = (counts[name] || 0) + (Number(item.count) || 0);
          }
        }
      } else if (hr.topDefect && (Number(hr.defectQty) || 0) > 0) {
        const name = hr.topDefect.trim();
        counts[name] = (counts[name] || 0) + (Number(hr.defectQty) || 0);
      }
    }
  }
  if (Object.keys(counts).length === 0 && Array.isArray(po.top3Defects)) {
    for (const td of po.top3Defects) {
      const name = (td.defectType || '').trim();
      if (name && (Number(td.count) || 0) > 0) {
        counts[name] = (counts[name] || 0) + (Number(td.count) || 0);
      }
    }
  }
  return counts;
}

export function loadLiveProductionReportInputs(sourceRecords?: ProductionOrder[]) {
  if (typeof window === 'undefined' || localStorage.getItem('erp_zero_state') === 'true') {
    return {
      isZeroState: true,
      productionOrders: [] as ProductionOrder[],
      managedLines: [] as ProductionLine[],
      inspections: [] as InspectionRecord[],
    };
  }

  const managedLines = getProductionLines();
  const inspections = getStoredInspections();
  const rawRecords = Array.isArray(sourceRecords) ? sourceRecords : getProductionRecords();
  const productionOrders = rawRecords.filter((r) => r && r.id && !String(r.id).startsWith('po-rec-'));

  return { isZeroState: false, productionOrders, managedLines, inspections };
}

export async function fetchLatestProductionRecordsFromServer(): Promise<ProductionOrder[] | undefined> {
  if (typeof window === 'undefined') return undefined;
  try {
    const res = await fetch('/api/production-records', {
      headers: getClientAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.records)) {
        const clean = data.records.filter(
          (r: ProductionOrder) => r && r.id && !String(r.id).startsWith('po-rec-')
        );
        localStorage.setItem('erp_production_orders_v1', JSON.stringify(clean));
        return clean;
      }
    }
  } catch {
    // Fallback cleanly to local synced store
  }
  return undefined;
}

export function enrichProductionRecordBase(
  po: ProductionOrder,
  managedLines: ProductionLine[],
  inspections: InspectionRecord[]
): EnrichedProductionReportBase {
  const matchedLine = findMatchingLine(po, managedLines);
  const poNumLower = (po.orderNumber || '').toLowerCase().trim();
  const styleNumLower = (po.styleNumber || '').toLowerCase().trim();
  const lineLower = (po.sewingLine || po.lineId || '').toLowerCase().trim();

  const matchingInspection = inspections.find((insp) => {
    if (poNumLower && (insp.orderNumber || '').toLowerCase().trim() === poNumLower) return true;
    if (styleNumLower && (insp.styleNumber || '').toLowerCase().trim() === styleNumLower) return true;
    const inspLine = (insp.sewingLine || insp.lineId || '').toLowerCase().trim();
    return Boolean(lineLower && inspLine && (inspLine === lineLower || inspLine.includes(lineLower)));
  });

  const hourlyReports = Array.isArray(po.hourlyReports) ? po.hourlyReports : [];
  const hourlyDefects = new Array(15).fill(0);
  const hourlyRejects = new Array(15).fill(0);

  let hourlyRejectSum = 0;
  let hourlyDefectSum = 0;
  let hourlyRepairedSum = 0;
  let hourlyPassedSum = 0;

  hourlyReports.forEach((hr, hIdx) => {
    const slotReject = Number(hr.rejectQty) || 0;
    const slotDefect = Number(hr.defectQty) || 0;
    const slotRepaired = Number(hr.repairedQty) || 0;
    const slotChecked = Number(hr.checkedQty) || 0;
    const slotPassed = Number(hr.passedQty ?? Math.max(0, slotChecked - slotReject)) || 0;

    hourlyRejectSum += slotReject;
    hourlyDefectSum += slotDefect;
    hourlyRepairedSum += slotRepaired;
    hourlyPassedSum += slotPassed;

    if (hIdx < 15) {
      hourlyDefects[hIdx] = slotDefect;
      hourlyRejects[hIdx] = slotReject;
    }
  });

  const checkedQty = calculateRecordCheckedQty(po);
  const rejectQty = hourlyRejectSum > 0 ? hourlyRejectSum : Number(po.rejectQuantity) || 0;
  const totalDefects = hourlyDefectSum > 0 ? hourlyDefectSum : Number(po.totalDefects) || 0;
  const repairedQty = hourlyRepairedSum;
  const passedQty =
    hourlyPassedSum > 0 ? hourlyPassedSum : Math.max(0, checkedQty - rejectQty);
  const unrecoveredDefects = Math.max(0, totalDefects - repairedQty);

  const rejectPercent =
    checkedQty > 0 ? Number(((rejectQty / checkedQty) * 100).toFixed(2)) : 0;

  const dhuRate =
    checkedQty > 0 && totalDefects > 0
      ? Number(((totalDefects / checkedQty) * 100).toFixed(2))
      : Number(po.dhuRate ?? po.defectRate ?? 0);

  const rftRate =
    checkedQty > 0
      ? Number((Math.max(0, (checkedQty - totalDefects - rejectQty) / checkedQty) * 100).toFixed(1))
      : Number(po.rftRate ?? 100);

  const defectBreakdownMap = collectDefectCounts(po);
  const topReasons = Object.entries(defectBreakdownMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => `${name} (${count})`);
  const topDefectReason = topReasons.length > 0 ? topReasons.join(', ') : '-';

  let qualityStatus: EnrichedProductionReportBase['qualityStatus'] =
    po.status === 'COMPLETED' ? 'PASSED' : 'IN_PROGRESS';
  if (matchingInspection) {
    if (matchingInspection.status === 'REJECTED') qualityStatus = 'REJECTED';
    else if (matchingInspection.status === 'CONDITIONAL_PASS') qualityStatus = 'PENDING';
    else qualityStatus = 'PASSED';
  }

  const dateStr =
    po.recordDate ||
    (po.createdAt ? po.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]);

  return {
    date: dateStr,
    poNumber: po.orderNumber || '-',
    unit: po.unit || matchedLine?.unitName || 'Unit 01 (Dhaka Complex)',
    floor: po.floor || matchedLine?.floor || '-',
    section: po.section || matchedLine?.sectionName || 'Sewing Floor',
    line: po.sewingLine || matchedLine?.name || po.lineId || '-',
    buyer: po.buyer || '-',
    style: po.styleName || '-',
    styleNumber: po.styleNumber,
    shift: po.shift || 'General',
    checkedQty,
    passedQty,
    rejectQty,
    totalDefects,
    repairedQty,
    unrecoveredDefects,
    rejectPercent,
    dhuRate,
    rftRate,
    topDefectReason,
    hourlyDefects,
    hourlyRejects,
    workingHour: hourlyReports.length > 0 ? hourlyReports.length : 8,
    qualityStatus,
    reviewStatus: po.isReviewed || po.reviewStatus === 'REVIEWED' ? 'REVIEWED' : 'PENDING',
    qualityInspector:
      po.qualityInspector ||
      matchingInspection?.inspectorName ||
      matchedLine?.qualityController ||
      'Floor QC',
    supervisorName: po.supervisorName || matchedLine?.lineChief || '-',
    remarks: po.remarks,
    sourceOrderId: po.id,
    lastSyncedAt: new Date().toISOString(),
    defectBreakdownMap,
  };
}

export function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  return `"${String(val).replace(/"/g, '""')}"`;
}

export function triggerReportFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
