import { ProductionOrder } from '@/lib/types/erp';
import { RejectSeverityStatus, RejectStatusReportRecord } from './reject-status-report-types';
import {
  loadLiveProductionReportInputs,
  fetchLatestProductionRecordsFromServer,
  enrichProductionRecordBase,
} from './production-report-shared';

const REJECT_REPORT_STORAGE_KEY = 'erp_reject_status_reports_v1';

function resolveRejectSeverity(rejectQty: number, rejectPercent: number): RejectSeverityStatus {
  if (rejectQty <= 0) return 'ZERO_REJECT';
  if (rejectPercent >= 2) return 'CRITICAL';
  if (rejectPercent >= 1) return 'WARNING';
  return 'NORMAL';
}

/**
 * Synchronize Reject Status Report directly from live Production & Quality records.
 */
export function syncRejectStatusReports(sourceRecords?: ProductionOrder[]): RejectStatusReportRecord[] {
  if (typeof window === 'undefined') return [];

  try {
    const { isZeroState, productionOrders, managedLines, inspections } =
      loadLiveProductionReportInputs(sourceRecords);

    if (isZeroState) {
      localStorage.setItem(REJECT_REPORT_STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    const reportRows: RejectStatusReportRecord[] = productionOrders.map((po, idx) => {
      const base = enrichProductionRecordBase(po, managedLines, inspections);
      const h = base.hourlyRejects;
      return {
        id: `rsr-${po.id || idx + 1}`,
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
        rejectQty: base.rejectQty,
        totalDefects: base.totalDefects,
        repairedQty: base.repairedQty,
        unrecoveredDefects: base.unrecoveredDefects,
        rejectPercent: base.rejectPercent,
        dhuRate: base.dhuRate,
        rftRate: base.rftRate,
        rejectStatus: resolveRejectSeverity(base.rejectQty, base.rejectPercent),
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

    localStorage.setItem(REJECT_REPORT_STORAGE_KEY, JSON.stringify(reportRows));
    return reportRows;
  } catch (err) {
    console.error('Failed to sync Reject Status Report:', err);
    return [];
  }
}

export async function fetchAndSyncRejectStatusReports(): Promise<RejectStatusReportRecord[]> {
  const fresh = await fetchLatestProductionRecordsFromServer();
  return syncRejectStatusReports(fresh);
}
