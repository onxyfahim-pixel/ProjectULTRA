import { ProductionOrder } from '@/lib/types/erp';
import { calculateRecordTargetQty } from '@/lib/db/production-records-store';
import { DailyProductionReportRecord } from './daily-production-report-types';
import {
  loadLiveProductionReportInputs,
  fetchLatestProductionRecordsFromServer,
  enrichProductionRecordBase,
  findMatchingLine,
} from './production-report-shared';

const DAILY_REPORT_STORAGE_KEY = 'erp_daily_production_reports_v1';

/**
 * Synchronize Daily Production Report directly from all live Production & Quality records,
 * enriched with managed line metadata and floor quality inspection audits.
 */
export function syncDailyProductionReports(
  sourceRecords?: ProductionOrder[]
): DailyProductionReportRecord[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const { isZeroState, productionOrders, managedLines, inspections } =
      loadLiveProductionReportInputs(sourceRecords);

    if (isZeroState) {
      localStorage.setItem(DAILY_REPORT_STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    const reportRows: DailyProductionReportRecord[] = productionOrders.map((po, index) => {
      const base = enrichProductionRecordBase(po, managedLines, inspections);
      const matchedLine = findMatchingLine(po, managedLines);

      const hourlyReports = Array.isArray(po.hourlyReports) ? po.hourlyReports : [];
      const hours: number[] = new Array(15).fill(0);
      const workingHour = base.workingHour;

      let sumTgt = 0;
      let sumAct = 0;

      if (hourlyReports.length > 0) {
        hourlyReports.forEach((hr, hIdx) => {
          const slotChecked = Number(hr.checkedQty) || 0;
          const slotReject = Number(hr.rejectQty) || 0;
          const slotOut =
            hr.passedQty !== undefined && hr.passedQty !== null
              ? Number(hr.passedQty) || 0
              : hr.actual !== undefined && hr.actual !== null
                ? Number(hr.actual) || 0
                : Math.max(0, slotChecked - slotReject);
          const slotTgt = Number(hr.targetQty ?? hr.target) || 0;

          sumAct += slotOut;
          sumTgt += slotTgt;
          if (hIdx < 15) {
            hours[hIdx] = slotOut;
          }
        });
      }

      const production =
        sumAct > 0 ? sumAct : Number(po.completedQuantity) || base.passedQty || 0;

      if (hourlyReports.length === 0 && production > 0) {
        const slots = Math.min(Math.max(workingHour, 1), 15);
        const perHr = Math.floor(production / slots);
        const rem = production % slots;
        for (let i = 0; i < slots; i++) {
          hours[i] = perHr + (i < rem ? 1 : 0);
        }
      }

      let target = 0;
      if (sumTgt > 0) {
        target = sumTgt;
      } else if (po.shiftTarget && Number(po.shiftTarget) > 0) {
        target = Number(po.shiftTarget);
      } else if (po.hourlyTarget && Number(po.hourlyTarget) > 0) {
        target = Number(po.hourlyTarget) * workingHour;
      } else if (matchedLine?.targetCapacityPerHour && matchedLine.targetCapacityPerHour > 0) {
        target = matchedLine.targetCapacityPerHour * workingHour;
      } else {
        target = calculateRecordTargetQty(po);
      }

      const totalManpower = Number(po.operatorCount) || matchedLine?.operatorCount || 0;
      const shortExcess = production - target;
      const achievePercent =
        target > 0 ? Number(((production / target) * 100).toFixed(1)) : 0;

      return {
        id: `dpr-${po.id || index + 1}`,
        date: base.date,
        unit: base.unit,
        section: base.section,
        line: base.line,
        buyer: base.buyer,
        style: base.style,
        styleNumber: base.styleNumber,
        totalManpower,
        workingHour,
        target,
        production,
        shortExcess,
        achievePercent,
        hour1: hours[0] || 0,
        hour2: hours[1] || 0,
        hour3: hours[2] || 0,
        hour4: hours[3] || 0,
        hour5: hours[4] || 0,
        hour6: hours[5] || 0,
        hour7: hours[6] || 0,
        hour8: hours[7] || 0,
        hour9: hours[8] || 0,
        hour10: hours[9] || 0,
        hour11: hours[10] || 0,
        hour12: hours[11] || 0,
        hour13: hours[12] || 0,
        hour14: hours[13] || 0,
        hour15: hours[14] || 0,
        qualityStatus: base.qualityStatus,
        qualityInspector: base.qualityInspector,
        supervisorName: base.supervisorName,
        totalDefects: base.totalDefects,
        dhuRate: base.dhuRate,
        sourceOrderId: base.sourceOrderId,
        sourceOrderNumber: po.orderNumber || undefined,
        lastSyncedAt: base.lastSyncedAt,
      };
    });

    localStorage.setItem(DAILY_REPORT_STORAGE_KEY, JSON.stringify(reportRows));
    return reportRows;
  } catch (err) {
    console.error('Failed to sync Daily Production Report:', err);
    return [];
  }
}

export async function fetchAndSyncDailyProductionReports(): Promise<DailyProductionReportRecord[]> {
  const fresh = await fetchLatestProductionRecordsFromServer();
  return syncDailyProductionReports(fresh);
}

/**
 * Get cached or freshly synced daily production report records
 */
export function getDailyProductionReports(): DailyProductionReportRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const cached = localStorage.getItem(DAILY_REPORT_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    return syncDailyProductionReports();
  } catch {
    return syncDailyProductionReports();
  }
}
