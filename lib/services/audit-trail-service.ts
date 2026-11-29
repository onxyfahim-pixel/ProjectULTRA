/**
 * Universal Audit Trail & Record View Tracking Service
 * Enterprise-grade audit system for Garments QMS ERP.
 * Tracks record creators, editors, timestamps, field-level change diffs,
 * view counts, and synchronizes seamlessly across all modules and the Settings audit trail.
 */

import { AuditLog, RecordChangeDiff, RecordViewEntry, RecordViewStats } from '@/lib/types/erp';
import { INITIAL_AUDIT_LOGS } from '@/lib/db/mock-data';
import {
  normalizeEntityName,
  diffRecordFields,
  getModuleMeta,
  getRecordCode,
} from './audit-diff-utils';

export { normalizeEntityName, diffRecordFields, getModuleMeta, getRecordCode };

const STORAGE_KEYS = {
  AUDIT_LOGS: 'erp_universal_audit_logs_v1',
  RECORD_VIEWS: 'erp_record_views_v1',
  LEGACY_AUDIT_LOGS: 'erp_audit_logs',
};

export const AUDIT_LOGS_UPDATED_EVENT = 'erp_audit_logs_updated';
export const RECORD_VIEWS_UPDATED_EVENT = 'erp_record_views_updated';

function resolveClientUserFallback(): { id?: string; name?: string; role?: string; avatarUrl?: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('erp_user_profile');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.name) {
      return {
        id: parsed.id,
        name: parsed.name,
        role: parsed.role,
        avatarUrl: parsed.avatarUrl,
      };
    }
  } catch {}
  return null;
}

// Initial realistic audit seeds for standard ERP entities across modules
const SEED_AUDIT_LOGS: AuditLog[] = [
  ...INITIAL_AUDIT_LOGS.map((log) => ({
    ...log,
    entityCode: log.entityId,
    moduleName: log.entity === 'InventoryItem' ? 'Raw Material Inventory' : 'Quality Inspections',
  })),
  {
    id: 'seed-ord-101-create',
    action: 'CREATE',
    entity: 'BuyerOrder',
    entityId: 'ord-101',
    entityCode: 'PO-HM-99201',
    moduleName: 'Buyer Order Management',
    performedBy: 'Sultana Razia',
    userRole: 'MERCHANDISER',
    userId: 'usr_merch_01',
    timestamp: '2026-09-01T09:30:00.000Z',
    details: 'Initial Purchase Order created for H&M Global (25,000 pcs Organic Crew T-Shirt at $4.85 FOB)',
    changes: [
      { field: 'orderQuantity', fieldLabel: 'Order Quantity (pcs)', oldValue: null, newValue: 25000 },
      { field: 'fobPrice', fieldLabel: 'FOB Price (USD)', oldValue: null, newValue: 4.85 },
      { field: 'status', fieldLabel: 'Status', oldValue: null, newValue: 'PLANNED' },
      { field: 'shipDate', fieldLabel: 'Ship Date / CRD', oldValue: null, newValue: '2026-10-25' },
    ],
  },
  {
    id: 'seed-ord-101-stage',
    action: 'STAGE_PROGRESS',
    entity: 'BuyerOrder',
    entityId: 'ord-101',
    entityCode: 'PO-HM-99201',
    moduleName: 'Buyer Order Management',
    performedBy: 'Jashim Uddin',
    userRole: 'PRODUCTION_MANAGER',
    userId: 'usr_prod_head',
    timestamp: '2026-09-15T14:15:00.000Z',
    details: 'Sewing floor input confirmed. 22,500 pcs progressed into active sewing assembly.',
    changes: [
      { field: 'status', fieldLabel: 'Status', oldValue: 'CUTTING', newValue: 'SEWING' },
    ],
  },
  {
    id: 'seed-po-206-create',
    action: 'CREATE',
    entity: 'ProductionOrder',
    entityId: 'po-206',
    entityCode: 'PO-GAP-2026-19',
    moduleName: 'Production & Quality',
    performedBy: 'Jashim Uddin',
    userRole: 'PRODUCTION_MANAGER',
    userId: 'usr_prod_head',
    timestamp: '2026-10-06T08:00:00.000Z',
    details: 'Scheduled Finishing Line 01 (Steam Tunnel Pressing) run for Gap Cargo Jogger batch (Target: 18,000 pcs).',
    changes: [
      { field: 'targetQuantity', fieldLabel: 'Target Quantity (pcs)', oldValue: null, newValue: 18000 },
      { field: 'sewingLine', fieldLabel: 'Sewing / Floor Line', oldValue: null, newValue: 'Finishing Line 01 (Steam Tunnel Pressing)' },
      { field: 'lineId', fieldLabel: 'Line ID', oldValue: null, newValue: 'FIN-01' },
    ],
  },
  {
    id: 'seed-po-206-update',
    action: 'OUTPUT_LOGGED',
    entity: 'ProductionOrder',
    entityId: 'po-206',
    entityCode: 'PO-GAP-2026-19',
    moduleName: 'Production & Quality',
    performedBy: 'Zahirul Islam',
    userRole: 'QC_AUDITOR',
    userId: 'usr_inspector_fin',
    timestamp: '2026-10-11T16:00:00.000Z',
    details: 'Logged 8 hourly inspection reports (1,017 checked pcs, 1.57% DHU, 0 rejects) on Steam Pressing Line.',
    changes: [
      { field: 'completedQuantity', fieldLabel: 'Completed Output (pcs)', oldValue: 8183, newValue: 9200 },
      { field: 'dhuRate', fieldLabel: 'DHU Rate (%)', oldValue: 1.62, newValue: 1.25 },
    ],
  },
  {
    id: 'seed-insp-001-create',
    action: 'CREATE',
    entity: 'InspectionRecord',
    entityId: 'insp-001',
    entityCode: 'QMS-2026-0891',
    moduleName: 'Quality Inspections',
    performedBy: 'Rafiqul Islam',
    userRole: 'QA_INSPECTOR',
    userId: 'usr_inspector',
    timestamp: '2026-08-02T10:00:00.000Z',
    details: 'Logged Inward Fabric Pre-Final Inspection for Zara lot LOT-TX-8890A (Sample Size: 315 rolls).',
    changes: [
      { field: 'status', fieldLabel: 'Status', oldValue: null, newValue: 'PASSED' },
      { field: 'sampleSize', fieldLabel: 'AQL Sample Size', oldValue: null, newValue: 315 },
      { field: 'passCount', fieldLabel: 'Pass Count', oldValue: null, newValue: 311 },
    ],
  },
  {
    id: 'seed-capa-001-create',
    action: 'CREATE',
    entity: 'CapaItem',
    entityId: 'capa-001',
    entityCode: 'CAPA-2026-01',
    moduleName: 'CAPA (8D Corrective Action)',
    performedBy: 'Tania Ahmed',
    userRole: 'QA_MANAGER',
    userId: 'usr_admin',
    timestamp: '2026-09-18T11:20:00.000Z',
    details: 'Issued 8D Corrective Action for excessive skip stitches on Denim assembly Line 04.',
    changes: [
      { field: 'status', fieldLabel: 'Status', oldValue: null, newValue: 'IN_PROGRESS' },
      { field: 'priority', fieldLabel: 'Priority Level', oldValue: null, newValue: 'HIGH' },
    ],
  },
];

// Helper: Get stored audit logs from localStorage or initialize with seed
export function getStoredAuditLogs(): AuditLog[] {
  if (typeof window === 'undefined') return SEED_AUDIT_LOGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(SEED_AUDIT_LOGS));
      return SEED_AUDIT_LOGS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_AUDIT_LOGS;
  } catch {
    return SEED_AUDIT_LOGS;
  }
}

// Helper: Save audit logs and dispatch live event
export function saveStoredAuditLogs(logs: AuditLog[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs));
    window.dispatchEvent(new CustomEvent(AUDIT_LOGS_UPDATED_EVENT, { detail: logs }));

    // Cross-tab broadcast
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel('garments_erp_sync');
        bc.postMessage({ type: 'AUDIT_LOGS_UPDATED', count: logs.length });
        bc.close();
      } catch {}
    }
  } catch {}
}

// Helper: Get view statistics map
function getStoredViewsMap(): Record<string, RecordViewStats> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECORD_VIEWS);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function saveStoredViewsMap(map: Record<string, RecordViewStats>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.RECORD_VIEWS, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(RECORD_VIEWS_UPDATED_EVENT, { detail: map }));
  } catch {}
}

/**
 * Record a View on an entity record.
 * Tracks view count, viewer metadata, and records a debounced VIEW audit event.
 */
export function trackEntityView(
  arg1:
    | string
    | {
        entity: string;
        entityId: string;
        entityCode?: string;
        moduleName?: string;
        user?: {
          id?: string;
          name?: string;
          role?: string;
          avatarUrl?: string;
        };
      },
  entityIdArg?: string,
  entityCodeArg?: string,
  userNameArg?: string,
  userRoleArg?: string,
  userIdArg?: string
): RecordViewStats {
  let entity: string;
  let entityId: string;
  let entityCode: string | undefined;
  let moduleName: string | undefined;
  let user: { id?: string; name?: string; role?: string; avatarUrl?: string } | undefined;

  if (typeof arg1 === 'object' && arg1 !== null) {
    entity = arg1.entity;
    entityId = arg1.entityId;
    entityCode = arg1.entityCode;
    moduleName = arg1.moduleName;
    user = arg1.user;
  } else {
    entity = arg1;
    entityId = entityIdArg || '';
    entityCode = entityCodeArg;
    user = {
      name: userNameArg,
      role: userRoleArg,
      id: userIdArg,
    };
  }

  if (!entity || !entityId) {
    return { viewCount: 1 };
  }

  const canonicalEntity = normalizeEntityName(entity);
  const key = `${canonicalEntity}:${entityId}`;
  const legacyKey = `${entity}:${entityId}`;
  const viewsMap = getStoredViewsMap();
  const existing = viewsMap[key] || viewsMap[legacyKey] || {
    viewCount: 0,
    history: [],
  };

  const clientUser = resolveClientUserFallback();
  const nowISO = new Date().toISOString();
  const userName = user?.name || clientUser?.name || 'Authorized User';
  const userRole = user?.role || clientUser?.role || 'VIEWER';
  const userId = user?.id || clientUser?.id || 'usr_current';

  const newViewEntry: RecordViewEntry = {
    userId,
    userName,
    userRole,
    viewedAt: nowISO,
    device: typeof navigator !== 'undefined' ? (navigator.userAgent.includes('Mobile') ? 'Mobile' : 'Desktop') : 'Web',
  };

  const updatedHistory = [newViewEntry, ...(existing.history || [])].slice(0, 20);
  const updatedStats: RecordViewStats = {
    viewCount: (existing.viewCount || 0) + 1,
    lastViewedAt: nowISO,
    lastViewedBy: userName,
    lastViewedRole: userRole,
    history: updatedHistory,
  };

  viewsMap[key] = updatedStats;
  saveStoredViewsMap(viewsMap);

  // Debounced Audit Log: Check if this user recently logged a VIEW for this record in past 60s
  const currentLogs = getStoredAuditLogs();
  const recentSameView = currentLogs.find(
    (l) =>
      normalizeEntityName(l.entity) === canonicalEntity &&
      l.entityId === entityId &&
      l.action === 'VIEW' &&
      l.performedBy === userName &&
      Date.now() - new Date(l.timestamp).getTime() < 60000
  );

  if (!recentSameView) {
    const viewLog: AuditLog = {
      id: `view-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      action: 'VIEW',
      entity: canonicalEntity,
      entityId,
      entityCode: entityCode || entityId,
      moduleName: moduleName || getModuleMeta(canonicalEntity).moduleName,
      performedBy: userName,
      userRole,
      userId,
      userAvatar: user?.avatarUrl || clientUser?.avatarUrl,
      timestamp: nowISO,
      details: `Viewed record ${entityCode || entityId} in ${moduleName || canonicalEntity} module.`,
      metadata: {
        totalViews: updatedStats.viewCount,
      },
    };

    saveStoredAuditLogs([viewLog, ...currentLogs].slice(0, 500));

    // Async push to server backend API
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('erp_token');
      fetch('/api/audit-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify({ log: viewLog }),
      }).catch(() => {});
    }
  }

  return updatedStats;
}

/**
 * Record a Create Event on an entity record.
 */
export function trackEntityCreate(
  arg1:
    | string
    | {
        entity: string;
        entityId: string;
        entityCode?: string;
        moduleName?: string;
        recordData?: Record<string, any>;
        details?: string;
        user?: {
          id?: string;
          name?: string;
          role?: string;
          avatarUrl?: string;
        };
      },
  entityIdArg?: string,
  entityCodeArg?: string,
  recordDataArg?: Record<string, any>,
  optionsArg?: {
    userName?: string;
    userRole?: string;
    userId?: string;
    userAvatar?: string;
    summary?: string;
    moduleName?: string;
  }
): AuditLog {
  let entity: string;
  let entityId: string;
  let entityCode: string | undefined;
  let moduleName: string | undefined;
  let recordData: Record<string, any> | undefined;
  let details: string | undefined;
  let user: { id?: string; name?: string; role?: string; avatarUrl?: string } | undefined;

  if (typeof arg1 === 'object' && arg1 !== null) {
    entity = arg1.entity;
    entityId = arg1.entityId;
    entityCode = arg1.entityCode;
    moduleName = arg1.moduleName;
    recordData = arg1.recordData;
    details = arg1.details;
    user = arg1.user;
  } else {
    entity = arg1;
    entityId = entityIdArg || '';
    entityCode = entityCodeArg;
    recordData = recordDataArg;
    details = optionsArg?.summary;
    moduleName = optionsArg?.moduleName;
    user = {
      name: optionsArg?.userName,
      role: optionsArg?.userRole,
      id: optionsArg?.userId,
      avatarUrl: optionsArg?.userAvatar,
    };
  }

  const canonicalEntity = normalizeEntityName(entity);
  const clientUser = resolveClientUserFallback();
  const nowISO = new Date().toISOString();
  const userName = user?.name || clientUser?.name || 'Administrator';
  const userRole = user?.role || clientUser?.role || 'ADMIN';
  const userId = user?.id || clientUser?.id || 'usr_current';

  const changes = recordData ? diffRecordFields(null, recordData) : [];
  const resolvedCode = entityCode || getRecordCode(recordData, entityId);
  const resolvedModule = moduleName || getModuleMeta(canonicalEntity).moduleName;

  const newLog: AuditLog = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: 'CREATE',
    entity: canonicalEntity,
    entityId,
    entityCode: resolvedCode || entityId,
    moduleName: resolvedModule,
    performedBy: userName,
    userRole,
    userId,
    userAvatar: user?.avatarUrl || clientUser?.avatarUrl,
    timestamp: nowISO,
    details: details || `Created new ${resolvedModule} record (${resolvedCode || entityId}).`,
    changes: changes.slice(0, 20),
  };

  const currentLogs = getStoredAuditLogs();
  saveStoredAuditLogs([newLog, ...currentLogs].slice(0, 500));

  // Async server persist
  if (typeof window !== 'undefined') {
    const storedToken = localStorage.getItem('erp_token');
    fetch('/api/audit-logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ log: newLog }),
    }).catch(() => {});
  }

  return newLog;
}

/**
 * Record an Update Event on an entity record with automatic diff computation.
 */
export function trackEntityUpdate(
  arg1:
    | string
    | {
        entity: string;
        entityId: string;
        entityCode?: string;
        moduleName?: string;
        oldRecord?: Record<string, any>;
        newRecord?: Record<string, any>;
        explicitChanges?: RecordChangeDiff[];
        action?: string;
        details?: string;
        user?: {
          id?: string;
          name?: string;
          role?: string;
          avatarUrl?: string;
        };
      },
  entityIdArg?: string,
  entityCodeArg?: string,
  oldRecordArg?: Record<string, any>,
  newRecordArg?: Record<string, any>,
  optionsArg?: {
    userName?: string;
    userRole?: string;
    userId?: string;
    userAvatar?: string;
    summary?: string;
    moduleName?: string;
    action?: string;
  }
): AuditLog {
  let entity: string;
  let entityId: string;
  let entityCode: string | undefined;
  let moduleName: string | undefined;
  let oldRecord: Record<string, any> | undefined;
  let newRecord: Record<string, any> | undefined;
  let explicitChanges: RecordChangeDiff[] | undefined;
  let action: string | undefined;
  let details: string | undefined;
  let user: { id?: string; name?: string; role?: string; avatarUrl?: string } | undefined;

  if (typeof arg1 === 'object' && arg1 !== null) {
    entity = arg1.entity;
    entityId = arg1.entityId;
    entityCode = arg1.entityCode;
    moduleName = arg1.moduleName;
    oldRecord = arg1.oldRecord;
    newRecord = arg1.newRecord;
    explicitChanges = arg1.explicitChanges;
    action = arg1.action;
    details = arg1.details;
    user = arg1.user;
  } else {
    entity = arg1;
    entityId = entityIdArg || '';
    entityCode = entityCodeArg;
    oldRecord = oldRecordArg;
    newRecord = newRecordArg;
    action = optionsArg?.action;
    details = optionsArg?.summary;
    moduleName = optionsArg?.moduleName;
    user = {
      name: optionsArg?.userName,
      role: optionsArg?.userRole,
      id: optionsArg?.userId,
      avatarUrl: optionsArg?.userAvatar,
    };
  }

  const canonicalEntity = normalizeEntityName(entity);
  const clientUser = resolveClientUserFallback();
  const nowISO = new Date().toISOString();
  const userName = user?.name || clientUser?.name || 'Administrator';
  const userRole = user?.role || clientUser?.role || 'ADMIN';
  const userId = user?.id || clientUser?.id || 'usr_current';

  const changes = explicitChanges || diffRecordFields(oldRecord, newRecord);
  const resolvedCode = entityCode || getRecordCode(newRecord || oldRecord, entityId);
  const resolvedModule = moduleName || getModuleMeta(canonicalEntity).moduleName;

  // Check if status specifically changed
  let resolvedAction = action || 'UPDATE';
  if (!action && changes.some((c) => c.field === 'status')) {
    resolvedAction = 'STATUS_CHANGE';
  } else if (!action && changes.some((c) => c.field === 'qualityGrade')) {
    resolvedAction = 'GRADE_CHANGE';
  }

  // Generate friendly details text summarizing the changes
  let summaryDetails = details;
  if (changes.length > 0) {
    const topDiffs = changes
      .slice(0, 3)
      .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
      .join(', ');
    if (!summaryDetails) {
      summaryDetails = `Updated ${resolvedCode || entityId}: ${topDiffs}${changes.length > 3 ? ` (+${changes.length - 3} more)` : ''}`;
    } else if (!summaryDetails.includes('→')) {
      summaryDetails = `${summaryDetails} — ${topDiffs}${changes.length > 3 ? ` (+${changes.length - 3} more)` : ''}`;
    }
  } else if (!summaryDetails) {
    summaryDetails = `Updated ${resolvedModule} record (${resolvedCode || entityId}).`;
  }

  const newLog: AuditLog = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: resolvedAction,
    entity: canonicalEntity,
    entityId,
    entityCode: resolvedCode || entityId,
    moduleName: resolvedModule,
    performedBy: userName,
    userRole,
    userId,
    userAvatar: user?.avatarUrl || clientUser?.avatarUrl,
    timestamp: nowISO,
    details: summaryDetails,
    changes,
  };

  const currentLogs = getStoredAuditLogs();
  saveStoredAuditLogs([newLog, ...currentLogs].slice(0, 500));

  // Async server persist
  if (typeof window !== 'undefined') {
    const storedToken = localStorage.getItem('erp_token');
    fetch('/api/audit-logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ log: newLog }),
    }).catch(() => {});
  }

  return newLog;
}

/**
 * Record a Delete Event on an entity record.
 */
export function trackEntityDelete(
  arg1:
    | string
    | {
        entity: string;
        entityId: string;
        entityCode?: string;
        moduleName?: string;
        deletedRecord?: Record<string, any>;
        details?: string;
        user?: {
          id?: string;
          name?: string;
          role?: string;
          avatarUrl?: string;
        };
      },
  entityIdArg?: string,
  entityCodeArg?: string,
  deletedRecordArg?: Record<string, any>,
  optionsArg?: {
    userName?: string;
    userRole?: string;
    userId?: string;
    userAvatar?: string;
    summary?: string;
    moduleName?: string;
  }
): AuditLog {
  let entity: string;
  let entityId: string;
  let entityCode: string | undefined;
  let moduleName: string | undefined;
  let deletedRecord: Record<string, any> | undefined;
  let details: string | undefined;
  let user: { id?: string; name?: string; role?: string; avatarUrl?: string } | undefined;

  if (typeof arg1 === 'object' && arg1 !== null) {
    entity = arg1.entity;
    entityId = arg1.entityId;
    entityCode = arg1.entityCode;
    moduleName = arg1.moduleName;
    deletedRecord = arg1.deletedRecord;
    details = arg1.details;
    user = arg1.user;
  } else {
    entity = arg1;
    entityId = entityIdArg || '';
    entityCode = entityCodeArg;
    deletedRecord = deletedRecordArg;
    details = optionsArg?.summary;
    moduleName = optionsArg?.moduleName;
    user = {
      name: optionsArg?.userName,
      role: optionsArg?.userRole,
      id: optionsArg?.userId,
      avatarUrl: optionsArg?.userAvatar,
    };
  }

  const canonicalEntity = normalizeEntityName(entity);
  const clientUser = resolveClientUserFallback();
  const nowISO = new Date().toISOString();
  const userName = user?.name || clientUser?.name || 'Administrator';
  const userRole = user?.role || clientUser?.role || 'ADMIN';
  const userId = user?.id || clientUser?.id || 'usr_current';
  const resolvedCode = entityCode || getRecordCode(deletedRecord, entityId);
  const resolvedModule = moduleName || getModuleMeta(canonicalEntity).moduleName;

  const newLog: AuditLog = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: 'DELETE',
    entity: canonicalEntity,
    entityId,
    entityCode: resolvedCode || entityId,
    moduleName: resolvedModule,
    performedBy: userName,
    userRole,
    userId,
    userAvatar: user?.avatarUrl || clientUser?.avatarUrl,
    timestamp: nowISO,
    details: details || `Deleted ${resolvedModule} record (${resolvedCode || entityId}).`,
    changes: [
      {
        field: 'status',
        fieldLabel: 'Status',
        oldValue: deletedRecord?.status || 'ACTIVE',
        newValue: 'DELETED',
      },
    ],
  };

  const currentLogs = getStoredAuditLogs();
  saveStoredAuditLogs([newLog, ...currentLogs].slice(0, 500));

  if (typeof window !== 'undefined') {
    const storedToken = localStorage.getItem('erp_token');
    fetch('/api/audit-logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ log: newLog }),
    }).catch(() => {});
  }

  return newLog;
}

/**
 * Fetch all audit logs for a specific entity ID (with canonical entity normalization).
 */
export function getAuditHistoryForEntity(entity: string, entityId: string, entityCode?: string): AuditLog[] {
  const all = getStoredAuditLogs();
  const targetNorm = normalizeEntityName(entity);
  const idLower = (entityId || '').toLowerCase();
  const codeLower = (entityCode || '').toLowerCase();

  return all
    .filter((l) => {
      const matchesEntity = !entity || normalizeEntityName(l.entity) === targetNorm;
      const lId = (l.entityId || '').toLowerCase();
      const lCode = (l.entityCode || '').toLowerCase();
      const matchesId =
        (idLower && (lId === idLower || lCode === idLower)) ||
        (codeLower && (lId === codeLower || lCode === codeLower));
      return matchesEntity && matchesId;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

/**
 * Sync audit logs for an entity from the backend API and merge into localStorage.
 */
export async function syncEntityAuditLogs(entity: string, entityId: string, entityCode?: string): Promise<AuditLog[]> {
  if (typeof window === 'undefined') return getAuditHistoryForEntity(entity, entityId, entityCode);
  try {
    const storedToken = localStorage.getItem('erp_token');
    const params = new URLSearchParams();
    if (entity) params.set('entity', entity);
    if (entityId) params.set('entityId', entityId);
    if (entityCode) params.set('entityCode', entityCode);

    const res = await fetch(`/api/audit-logs?${params.toString()}`, {
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.logs) && data.logs.length > 0) {
        const local = getStoredAuditLogs();
        const map = new Map<string, AuditLog>();
        local.forEach((l) => map.set(l.id, l));
        data.logs.forEach((l: AuditLog) => {
          const existing = map.get(l.id);
          if (!existing || (!existing.changes?.length && l.changes?.length)) {
            map.set(l.id, l);
          }
        });
        const merged = Array.from(map.values())
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 500);
        localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent(AUDIT_LOGS_UPDATED_EVENT, { detail: merged }));
      }
    }
  } catch {}
  return getAuditHistoryForEntity(entity, entityId, entityCode);
}

/**
 * Get View Stats for a specific entity ID.
 */
export function getViewStatsForEntity(entity: string, entityId: string): RecordViewStats {
  const canonicalEntity = normalizeEntityName(entity);
  const key = `${canonicalEntity}:${entityId}`;
  const legacyKey = `${entity}:${entityId}`;
  const viewsMap = getStoredViewsMap();
  const found = viewsMap[key] || viewsMap[legacyKey];
  if (found) return found;

  // Fallback defaults if record exists but not tracked yet
  return {
    viewCount: 1,
    lastViewedAt: new Date().toISOString(),
    lastViewedBy: 'System User',
    history: [],
  };
}

/**
 * Export Audit Logs to CSV string
 */
export function exportAuditLogsToCsv(logs: AuditLog[]): string {
  const headers = [
    'Log ID',
    'Timestamp',
    'Action',
    'Module',
    'Target Entity',
    'Record Code / ID',
    'Performed By',
    'User Role',
    'Audit Details',
    'Field Changes Diff',
  ];

  const rows = logs.map((l) => {
    const diffSummary = (l.changes || [])
      .map((c) => `${c.fieldLabel || c.field}: ${c.oldValue ?? 'None'} -> ${c.newValue}`)
      .join(' | ');

    return [
      l.id,
      l.timestamp,
      `"${l.action}"`,
      `"${l.moduleName || l.entity}"`,
      l.entity,
      l.entityCode || l.entityId,
      `"${l.performedBy}"`,
      `"${l.userRole}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      `"${diffSummary.replace(/"/g, '""')}"`,
    ];
  });

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
