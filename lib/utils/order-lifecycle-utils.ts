import { InspectionRecord } from '@/lib/types/erp';
import { BuyerOrder, PpmMeetingItem, ProductionStageDetail } from '@/lib/types/modules';

/**
 * Collect all normalized PO numbers linked to an InspectionRecord (single or combined).
 */
export function collectPoNumbersFromInspection(
  record?: Partial<InspectionRecord> | null
): string[] {
  if (!record) return [];
  const set = new Set<string>();
  const add = (raw?: string | null) => {
    if (!raw) return;
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((p) => set.add(p));
  };
  add(record.orderNumber);
  if (Array.isArray(record.poNumbers)) {
    record.poNumbers.forEach((p) => add(p));
  }
  if (Array.isArray(record.combinedOrders)) {
    record.combinedOrders.forEach((co) => add(co.poNumber));
  }
  return Array.from(set);
}

/**
 * Returns true if the inspection is a Final Inspection (FRI / Pre-Shipment Final Audit).
 */
export function isFinalInspectionRecord(
  insp?: Partial<InspectionRecord> | null
): boolean {
  if (!insp) return false;
  if (insp.inspectionType) {
    return insp.inspectionType === 'FINAL';
  }
  return insp.stage === 'FINISHING_PACKING';
}

/**
 * Returns true if the BuyerOrder matches an InspectionRecord (single PO or any PO inside a combined inspection).
 */
export function orderMatchesInspectionRecord(
  order: BuyerOrder,
  record?: Partial<InspectionRecord> | null
): boolean {
  if (!order || !record) return false;
  if (record.buyerOrderId && record.buyerOrderId === order.id) return true;
  const ordPo = (order.orderNumber || '').trim().toLowerCase();
  if (!ordPo) return false;
  const inspPos = collectPoNumbersFromInspection(record).map((p) => p.toLowerCase());
  return inspPos.includes(ordPo);
}

/**
 * Read cached inspections from localStorage safely on the client.
 */
export function getCachedInspectionsSafe(): InspectionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') return [];
    const raw = localStorage.getItem('erp_inspections_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * Returns true if a BuyerOrder has passed Final Inspection (or is already marked FINAL_AUDIT_PASS / SHIPPED).
 * Such POs are locked out of new Inventory Entry, Production Entry, and new Inspection Entry dropdowns.
 */
export function isOrderFinalAuditPassedOrShipped(
  order: BuyerOrder,
  inspections?: InspectionRecord[],
  excludeInspectionId?: string
): boolean {
  if (!order) return false;
  if (order.status === 'FINAL_AUDIT_PASS' || order.status === 'SHIPPED') {
    return true;
  }
  const curStage = order.productionTracking?.currentStage;
  if (curStage === 'FINAL_AUDIT_PASS' || curStage === 'SHIPPED') {
    return true;
  }

  const list = Array.isArray(inspections) ? inspections : getCachedInspectionsSafe();
  return list.some((insp) => {
    if (!insp) return false;
    if (excludeInspectionId && insp.id === excludeInspectionId) return false;
    if (insp.status !== 'PASSED') return false;
    if (!isFinalInspectionRecord(insp)) return false;
    return orderMatchesInspectionRecord(order, insp);
  });
}

/**
 * Filter BuyerOrders for entry select menus (Inventory Entry, Production Entry, etc.):
 * excludes any PO whose Final Inspection has PASSED or whose status is FINAL_AUDIT_PASS / SHIPPED,
 * while preserving the currently linked PO when editing an existing record.
 */
export function filterActiveOrdersForEntry(
  orders: BuyerOrder[] = [],
  options?: {
    inspections?: InspectionRecord[];
    keepOrderId?: string;
    keepPoNumber?: string;
    excludeInspectionId?: string;
  }
): BuyerOrder[] {
  const keepId = (options?.keepOrderId || '').trim();
  const keepPo = (options?.keepPoNumber || '').trim().toLowerCase();
  const inspectionsList = options?.inspections ?? getCachedInspectionsSafe();

  return (orders || []).filter((ord) => {
    if (!ord) return false;
    if (keepId && ord.id === keepId) return true;
    if (keepPo && (ord.orderNumber || '').trim().toLowerCase() === keepPo) return true;
    return !isOrderFinalAuditPassedOrShipped(ord, inspectionsList, options?.excludeInspectionId);
  });
}

/**
 * Build updated BuyerOrder with Production Stage Status automatically advanced to FINAL_AUDIT_PASS
 * (preserving SHIPPED if already shipped) and synced productionTracking + wipRecord metadata.
 */
export function applyFinalAuditPassToOrder(
  order: BuyerOrder,
  inspection: InspectionRecord,
  updatedBy?: string
): BuyerOrder {
  const nowIso = new Date().toISOString();
  const inspDate =
    inspection.inspectionDate ||
    (inspection.createdAt ? inspection.createdAt.split('T')[0] : nowIso.split('T')[0]);
  const nextStatus: BuyerOrder['status'] =
    order.status === 'SHIPPED' ? 'SHIPPED' : 'FINAL_AUDIT_PASS';
  const passedQty = Number(order.orderQuantity) || Number(inspection.lotQuantity) || 0;
  const auditNote = `Final Audit Passed via ${inspection.inspectionCode} on ${inspDate} (Inspector: ${
    inspection.inspectorName || updatedBy || 'QA Auditor'
  })`;

  // Build or update productionTracking stages so READY_AUDIT & FINAL_AUDIT_PASS are COMPLETED
  const existingStages: ProductionStageDetail[] =
    order.productionTracking?.stages && order.productionTracking.stages.length > 0
      ? [...order.productionTracking.stages]
      : [
          { stage: 'PLANNED', plannedPcs: order.orderQuantity, actualPcs: order.orderQuantity, status: 'COMPLETED' },
          { stage: 'CUTTING', plannedPcs: order.orderQuantity, actualPcs: order.orderQuantity, status: 'COMPLETED' },
          { stage: 'SEWING', plannedPcs: order.orderQuantity, actualPcs: order.orderQuantity, status: 'COMPLETED' },
          { stage: 'PACKING', plannedPcs: order.orderQuantity, actualPcs: order.orderQuantity, status: 'COMPLETED' },
          { stage: 'READY_AUDIT', plannedPcs: order.orderQuantity, actualPcs: passedQty, status: 'COMPLETED' },
          { stage: 'FINAL_AUDIT_PASS', plannedPcs: order.orderQuantity, actualPcs: passedQty, status: 'COMPLETED' },
          { stage: 'SHIPPED', plannedPcs: order.orderQuantity, status: nextStatus === 'SHIPPED' ? 'COMPLETED' : 'PENDING' },
        ];

  let hasFinalAuditPassStage = false;
  const updatedStages: ProductionStageDetail[] = existingStages.map((st) => {
    if (st.stage === 'READY_AUDIT') {
      return {
        ...st,
        actualEndDate: st.actualEndDate || inspDate,
        actualPcs: Math.max(Number(st.actualPcs) || 0, passedQty),
        status: 'COMPLETED',
        inspector: inspection.inspectorName || st.inspector,
        notes: auditNote,
      };
    }
    if (st.stage === 'FINAL_AUDIT_PASS') {
      hasFinalAuditPassStage = true;
      return {
        ...st,
        startDate: st.startDate || inspDate,
        actualEndDate: inspDate,
        plannedPcs: st.plannedPcs || order.orderQuantity,
        actualPcs: Math.max(Number(st.actualPcs) || 0, passedQty),
        status: 'COMPLETED',
        inspector: inspection.inspectorName || st.inspector,
        notes: auditNote,
      };
    }
    return st;
  });

  if (!hasFinalAuditPassStage) {
    const shippedIdx = updatedStages.findIndex((s) => s.stage === 'SHIPPED');
    const newStage: ProductionStageDetail = {
      stage: 'FINAL_AUDIT_PASS',
      startDate: inspDate,
      actualEndDate: inspDate,
      plannedPcs: order.orderQuantity,
      actualPcs: passedQty,
      status: 'COMPLETED',
      inspector: inspection.inspectorName || updatedBy || 'QA Auditor',
      notes: auditNote,
    };
    if (shippedIdx >= 0) {
      updatedStages.splice(shippedIdx, 0, newStage);
    } else {
      updatedStages.push(newStage);
    }
  }

  return {
    ...order,
    status: nextStatus,
    productionTracking: {
      currentStage: nextStatus,
      stages: updatedStages,
      overallProgressPercent: nextStatus === 'SHIPPED' ? 100 : 95,
    },
    wipRecord: order.wipRecord
      ? {
          ...order.wipRecord,
          inspectionCompletedQuantity: Math.max(
            Number(order.wipRecord.inspectionCompletedQuantity) || 0,
            passedQty
          ),
          syncSources: {
            ...order.wipRecord.syncSources,
            inspection: `Auto-synced: ${inspection.inspectionCode} (PASSED)`,
          },
          stageNotes: {
            ...order.wipRecord.stageNotes,
            inspection: auditNote,
          },
          lastSyncedAt: nowIso,
        }
      : order.wipRecord,
    lastUpdatedBy: updatedBy || inspection.inspectorName || 'QA Auditor',
    lastUpdatedAt: nowIso,
  };
}

// =========================================================================
// PPM MEETING MULTI-PO & PPM GATE STATUS LIFECYCLE HELPERS
// =========================================================================

/**
 * Collect all normalized PO numbers linked to a PpmMeetingItem (single or combined).
 */
export function collectPoNumbersFromPpm(
  meeting?: Partial<PpmMeetingItem> | null
): string[] {
  if (!meeting) return [];
  const set = new Set<string>();
  const add = (raw?: string | null) => {
    if (!raw) return;
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((p) => set.add(p));
  };
  add(meeting.poNumber);
  if (Array.isArray(meeting.poNumbers)) {
    meeting.poNumbers.forEach((p) => add(p));
  }
  if (Array.isArray(meeting.combinedOrders)) {
    meeting.combinedOrders.forEach((co) => add(co.poNumber));
  }
  return Array.from(set);
}

/**
 * Collect all BuyerOrder IDs linked to a PpmMeetingItem (single or combined).
 */
export function collectOrderIdsFromPpm(
  meeting?: Partial<PpmMeetingItem> | null
): string[] {
  if (!meeting) return [];
  const set = new Set<string>();
  if (meeting.orderId && meeting.orderId.trim()) {
    set.add(meeting.orderId.trim());
  }
  if (Array.isArray(meeting.combinedOrders)) {
    meeting.combinedOrders.forEach((co) => {
      if (co.orderId && co.orderId.trim()) {
        set.add(co.orderId.trim());
      }
    });
  }
  return Array.from(set);
}

/**
 * Returns true if the BuyerOrder matches a PpmMeetingItem (single PO or any PO inside combinedOrders).
 */
export function orderMatchesPpmMeeting(
  order: BuyerOrder,
  meeting?: Partial<PpmMeetingItem> | null
): boolean {
  if (!order || !meeting) return false;
  const meetingIds = collectOrderIdsFromPpm(meeting);
  if (order.id && meetingIds.includes(order.id)) return true;
  const ordPo = (order.orderNumber || '').trim().toLowerCase();
  if (!ordPo) return false;
  const meetingPos = collectPoNumbersFromPpm(meeting).map((p) => p.toLowerCase());
  return meetingPos.includes(ordPo);
}

/**
 * Read cached PPM meetings from localStorage safely on the client.
 */
export function getCachedPpmMeetingsSafe(): PpmMeetingItem[] {
  if (typeof window === 'undefined') return [];
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') return [];
    const raw = localStorage.getItem('erp_ppm_meetings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * Returns true if a BuyerOrder has PASSED PPM Gate Status in any PPM meeting
 * (optionally excluding the currently edited meeting ID).
 */
export function isOrderPpmGatePassed(
  order: BuyerOrder,
  meetings?: PpmMeetingItem[],
  excludeMeetingId?: string
): boolean {
  if (!order) return false;
  const list = Array.isArray(meetings) ? meetings : getCachedPpmMeetingsSafe();
  return list.some((m) => {
    if (!m) return false;
    if (excludeMeetingId && m.id === excludeMeetingId) return false;
    if (m.status !== 'PASSED') return false;
    return orderMatchesPpmMeeting(order, m);
  });
}

/**
 * Returns true if a raw PO number string has PASSED PPM Gate Status in any PPM meeting
 * (used for manual PO entry validation on save).
 */
export function findPpmPassedMeetingForPo(
  poNumber: string,
  meetings?: PpmMeetingItem[],
  excludeMeetingId?: string
): PpmMeetingItem | undefined {
  const normalized = (poNumber || '').trim().toLowerCase();
  if (!normalized) return undefined;
  const list = Array.isArray(meetings) ? meetings : getCachedPpmMeetingsSafe();
  return list.find((m) => {
    if (!m) return false;
    if (excludeMeetingId && m.id === excludeMeetingId) return false;
    if (m.status !== 'PASSED') return false;
    const pos = collectPoNumbersFromPpm(m).map((p) => p.toLowerCase());
    return pos.includes(normalized);
  });
}

/**
 * Filter BuyerOrders eligible for PPM Entry selection:
 * - Excludes any PO whose PPM Gate Status is PASSED in another PPM meeting
 * - Excludes orders already FINAL_AUDIT_PASS / SHIPPED
 * - Preserves orders currently linked to the meeting being edited
 */
export function filterEligibleOrdersForPpm(
  orders: BuyerOrder[] = [],
  options?: {
    meetings?: PpmMeetingItem[];
    excludeMeetingId?: string;
    keepOrderIds?: string[];
    keepPoNumbers?: string[];
    inspections?: InspectionRecord[];
  }
): BuyerOrder[] {
  const keepIds = new Set((options?.keepOrderIds || []).map((id) => id.trim()).filter(Boolean));
  const keepPos = new Set(
    (options?.keepPoNumbers || []).map((p) => p.trim().toLowerCase()).filter(Boolean)
  );
  const meetingsList = options?.meetings ?? getCachedPpmMeetingsSafe();
  const inspectionsList = options?.inspections ?? getCachedInspectionsSafe();

  return (orders || []).filter((ord) => {
    if (!ord) return false;
    if (ord.id && keepIds.has(ord.id)) return true;
    const ordPo = (ord.orderNumber || '').trim().toLowerCase();
    if (ordPo && keepPos.has(ordPo)) return true;
    if (isOrderPpmGatePassed(ord, meetingsList, options?.excludeMeetingId)) return false;
    if (isOrderFinalAuditPassedOrShipped(ord, inspectionsList)) return false;
    return true;
  });
}
