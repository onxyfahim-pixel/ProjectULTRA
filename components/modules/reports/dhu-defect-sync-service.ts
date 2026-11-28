import { ProductionOrder } from '@/lib/types/erp';
import { DhuDefectReportRecord, DhuSeverityStatus } from './dhu-defect-report-types';
import {
  loadLiveProductionReportInputs,
  fetchLatestProductionRecordsFromServer,
  enrichProductionRecordBase,
} from './production-report-shared';

const DHU_REPORT_STORAGE_KEY = 'erp_dhu_defect_reports_v1';

function resolveDhuSeverity(dhuRate: number): DhuSeverityStatus {
  if (dhuRate > 4) return 'CRITICAL';
  if (dhuRate > 2.5) return 'WARNING';
  if (dhuRate > 1) return 'NORMAL';
  return 'EXCELLENT';
}

/**
 * Synchronize DHU & Defect Status Report directly from live Production & Quality records.
 */
export function syncDhuDefectReports(sourceRecords?: ProductionOrder[]): DhuDefectReportRecord[] {
  if (typeof window === 'undefined') return [];

  try {
    const { isZeroState, productionOrders, managedLines, inspections } =
      loadLiveProductionReportInputs(sourceRecords);

    if (isZeroState) {
      localStorage.setItem(DHU_REPORT_STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    const reportRows: DhuDefectReportRecord[] = productionOrders.map((po, idx) => {
      const base = enrichProductionRecordBase(po, managedLines, inspections);
      const h = base.hourlyDefects;
      return {
        id: `dhu-${po.id || idx + 1}`,
        date: base.date,
        poNumber: base.poNumber,
        unit: base.unit,
        floor: base.floor,
        section: base.section,
        line: base.line,
        buyer: base.buyer,
        style: base.style,
        styleNumber: base.styleNumber,
        shift: base.shift,
        checkedQty: base.checkedQty,
        passedQty: base.passedQty,
        totalDefects: base.totalDefects,
        repairedQty: base.repairedQty,
        unrecoveredDefects: base.unrecoveredDefects,
        rejectQty: base.rejectQty,
        dhuRate: base.dhuRate,
        rftRate: base.rftRate,
        dhuStatus: resolveDhuSeverity(base.dhuRate),
        topDefectReason: base.topDefectReason,
        hour1: h[0] || 0,
        hour2: h[1] || 0,
        hour3: h[2] || 0,
        hour4: h[3] || 0,
        hour5: h[4] || 0,
        hour6: h[5] || 0,
        hour7: h[6] || 0,
        hour8: h[7] || 0,
        hour9: h[8] || 0,
        hour10: h[9] || 0,
        hour11: h[10] || 0,
        hour12: h[11] || 0,
        hour13: h[12] || 0,
        hour14: h[13] || 0,
        hour15: h[14] || 0,
        workingHour: base.workingHour,
        qualityStatus: base.qualityStatus,
        reviewStatus: base.reviewStatus,
        qualityInspector: base.qualityInspector,
        supervisorName: base.supervisorName,
        remarks: base.remarks,
        sourceOrderId: base.sourceOrderId,
        lastSyncedAt: base.lastSyncedAt,
        defectBreakdownMap: base.defectBreakdownMap,
      };
    });

    localStorage.setItem(DHU_REPORT_STORAGE_KEY, JSON.stringify(reportRows));
    return reportRows;
  } catch (err) {
    console.error('Failed to sync DHU & Defect Status Report:', err);
    return [];
  }
}

export async function fetchAndSyncDhuDefectReports(): Promise<DhuDefectReportRecord[]> {
  const fresh = await fetchLatestProductionRecordsFromServer();
  return syncDhuDefectReports(fresh);
}
