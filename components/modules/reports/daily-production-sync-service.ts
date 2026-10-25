import { ProductionOrder, InspectionRecord } from '@/lib/types/erp';
import { ProductionLine } from '@/lib/types/production-management';
import {
  getProductionLines,
  getProductionSections,
  getProductionUnits,
} from '@/lib/db/production-management-store';
import { getProductionRecords } from '@/lib/db/production-records-store';
import { getStoredInspections } from '@/lib/db/wip-record-store';
import { DailyProductionReportRecord } from './daily-production-report-types';

const DAILY_REPORT_STORAGE_KEY = 'erp_daily_production_reports_v1';

/**
 * Synchronize Daily Production Report logically from:
 * 1. Active Managed Lines from Production & Quality Management Store (getProductionLines)
 * 2. Real Production Records & Hourly Logs (getProductionRecords)
 * 3. Floor Quality Audit & Inspection Logs (getStoredInspections)
 */
export function syncDailyProductionReports(): DailyProductionReportRecord[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    // 1. Get managed lines from management store (e.g. 8 sewing lines or all active lines)
    const managedLines: ProductionLine[] = getProductionLines().filter(
      (line) => line.status !== 'INACTIVE'
    );
    const productionOrders: ProductionOrder[] = getProductionRecords();
    const inspections: InspectionRecord[] = getStoredInspections();

    const reportRows: DailyProductionReportRecord[] = managedLines.map((line, index) => {
      // Find matching production order for this line
      const lineCodeLower = (line.lineCode || '').toLowerCase().trim();
      const lineNameLower = (line.name || '').toLowerCase().trim();
      const lineIdLower = (line.id || '').toLowerCase().trim();

      const matchingOrder = productionOrders.find((po) => {
        const poLineId = (po.lineId || '').toLowerCase().trim();
        const poLineName = (po.sewingLine || '').toLowerCase().trim();

        if (poLineId && (poLineId === lineCodeLower || poLineId === lineIdLower)) return true;
        if (poLineName && (poLineName === lineNameLower || poLineName.includes(lineNameLower) || lineNameLower.includes(poLineName))) return true;
        if (lineCodeLower && poLineId && (poLineId.includes(lineCodeLower) || lineCodeLower.includes(poLineId))) return true;
        return false;
      });

      // Find matching quality audit / inspection record from Quality module
      const matchingInspection = inspections.find((insp) => {
        if (matchingOrder && insp.orderNumber && matchingOrder.orderNumber && insp.orderNumber === matchingOrder.orderNumber) {
          return true;
        }
        if (matchingOrder && insp.styleNumber && matchingOrder.styleNumber && insp.styleNumber === matchingOrder.styleNumber) {
          return true;
        }
        const inspLine = (insp.sewingLine || insp.lineId || '').toLowerCase().trim();
        if (inspLine && (inspLine === lineNameLower || inspLine === lineCodeLower || inspLine.includes(lineCodeLower))) {
          return true;
        }
        return false;
      });

      // Line attributes from Management Tab
      const unit = line.unitName || matchingOrder?.unit || 'Unit 01 (Dhaka Complex)';
      const section = line.sectionName || matchingOrder?.section || 'Sewing Floor';
      const lineTitle = line.name;

      // Real hourly values for 15 hours
      const hours: number[] = new Array(15).fill(0);
      let workingHour = 8;
      let target = (line.targetCapacityPerHour || 140) * 8;
      let production = 0;
      let buyer = 'Scheduled';
      let style = 'Line Standby / Setup';
      let styleNumber: string | undefined = undefined;
      let totalManpower = line.operatorCount || 48;
      let qualityStatus: DailyProductionReportRecord['qualityStatus'] = 'IN_PROGRESS';
      let qualityInspector = line.qualityController || 'Floor QC Auditor';
      let supervisorName = line.lineChief || 'Line Supervisor';
      let totalDefects = 0;
      let dhuRate = 0;
      let dateStr = new Date().toISOString().split('T')[0];

      if (matchingOrder) {
        dateStr = matchingOrder.recordDate || (matchingOrder.createdAt ? matchingOrder.createdAt.split('T')[0] : dateStr);
        buyer = matchingOrder.buyer || buyer;
        style = matchingOrder.styleName || style;
        styleNumber = matchingOrder.styleNumber;
        totalManpower = matchingOrder.operatorCount || line.operatorCount || 48;
        supervisorName = matchingOrder.supervisorName || line.lineChief || supervisorName;
        qualityInspector = matchingOrder.qualityInspector || line.qualityController || qualityInspector;
        totalDefects = matchingOrder.totalDefects || 0;
        dhuRate = matchingOrder.dhuRate ?? matchingOrder.defectRate ?? 0;

        if (matchingOrder.hourlyReports && matchingOrder.hourlyReports.length > 0) {
          workingHour = matchingOrder.hourlyReports.length;
          let sumTgt = 0;
          let sumAct = 0;

          matchingOrder.hourlyReports.forEach((hr, idx) => {
            if (idx < 15) {
              const out = Number(hr.passedQty ?? (Number(hr.checkedQty || 0) - Number(hr.rejectQty || 0))) || 0;
              hours[idx] = out;
              sumAct += out;
              sumTgt += Number(hr.targetQty) || 0;
            }
          });

          target = sumTgt > 0 ? sumTgt : (matchingOrder.shiftTarget || target);
          production = sumAct > 0 ? sumAct : (matchingOrder.completedQuantity || 0);
        } else {
          production = matchingOrder.completedQuantity || 0;
          target = matchingOrder.shiftTarget || (matchingOrder.hourlyTarget ? matchingOrder.hourlyTarget * 8 : target);
          // Distribute real completed quantity evenly across 8 hours if no hourly report array
          const perHr = Math.round(production / 8);
          for (let i = 0; i < 8; i++) {
            hours[i] = perHr;
          }
        }
      }

      // Quality Module cross-reference
      if (matchingInspection) {
        if (matchingInspection.status === 'REJECTED') qualityStatus = 'REJECTED';
        else if (matchingInspection.status === 'CONDITIONAL_PASS') qualityStatus = 'PENDING';
        else qualityStatus = 'PASSED';

        if (matchingInspection.inspectorName) {
          qualityInspector = matchingInspection.inspectorName;
        }
        if (matchingInspection.defectCount && totalDefects === 0) {
          totalDefects = matchingInspection.defectCount;
        }
      } else if (matchingOrder) {
        qualityStatus = matchingOrder.status === 'COMPLETED' ? 'PASSED' : 'IN_PROGRESS';
      }

      const shortExcess = production - target;
      const achievePercent = target > 0 ? Number(((production / target) * 100).toFixed(1)) : 0;

      return {
        id: `dpr-line-${line.id || index + 1}`,
        date: dateStr,
        unit,
        section,
        line: lineTitle,
        buyer,
        style,
        styleNumber,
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
        qualityStatus,
        qualityInspector,
        supervisorName,
        totalDefects,
        dhuRate,
        sourceOrderId: matchingOrder?.id,
        sourceOrderNumber: matchingOrder?.orderNumber,
        lastSyncedAt: new Date().toISOString(),
      };
    });

    localStorage.setItem(DAILY_REPORT_STORAGE_KEY, JSON.stringify(reportRows));
    return reportRows;
  } catch (err) {
    console.error('Failed to sync Daily Production Report:', err);
    return [];
  }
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
