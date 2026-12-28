import { RealTimeEvent, UserSession } from '../types/erp';
import { isAdminRole } from './jwt';
import { ALL_MODULE_IDS, RbacPermissionAction, resolveRbacModuleId } from './rbac-rules';
import { hasModulePermissionForUser, scopeRecordsForBuyerRep } from './server-auth';
import { UserStorageManager } from './user-storage';
import { isSessionRevoked } from './security-policy';
import { sanitizeNotificationConfigForNonAdmin } from '../notifications/whatsapp-provider';

export const RESTRICTED_ADMIN_MODULE_KEYS = new Set([
  'erp_users_list',
  'erp_roles_matrix',
  'erp_totp_root_secret',
  'erp_active_sessions',
  'cloud_integration',
]);

export const ADMIN_ONLY_WRITE_KEYS = new Set([
  'system_settings',
  'pdf_header_settings',
  'notification_config',
  'security_settings',
  'cloud_integration',
  'erp_setup_state',
  'appearance_settings',
]);

export const MANAGEMENT_TAB_MODULE_KEYS = new Set([
  'production_floors',
  'production_units',
  'production_sections',
  'production_lines',
  'production_defects',
  'audit_types',
  'audit_questions',
]);

export const BUYER_SCOPED_MODULE_KEYS = new Set([
  'buyer_orders',
  'erp_buyers_list',
  'style_master',
  'ppm_meetings',
  'testing_records',
  'traceability_records',
  'customer_complaints',
]);

export const SHARED_READ_MODULE_KEYS = new Set([
  'system_settings',
  'pdf_header_settings',
  'notification_config',
  'security_settings',
  'appearance_settings',
  'erp_setup_state',
  'system_zero_state',
  'erp_notifications',
  // Factory floor hierarchy & defect lookup tables used across Production, Inspections, Reports & Dashboard
  'production_floors',
  'production_units',
  'production_sections',
  'production_lines',
  'production_defects',
  'audit_types',
  'audit_questions',
]);

/**
 * Internal header symbol stamped exclusively by server.ts from the raw TCP socket
 * after stripping any client-supplied value, so Next.js API routes under Express
 * receive the unspoofable LAN client IP.
 */
export const VERIFIED_SOCKET_IP_HEADER = 'x-erp-verified-socket-ip';

export function isTrustedProxyEnvironment(): boolean {
  return Boolean(
    process.env.TRUST_PROXY === 'true' ||
      process.env.VERCEL ||
      process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );
}

/**
 * Resolves the latest authoritative user record for an active session so mid-session
 * role changes, assignedBuyer updates, session revocations, or account deactivations
 * take effect immediately across HTTP, SSE, and WebSocket streams.
 */
export function resolveLiveActiveUser(sessionUser: UserSession, jti?: string): UserSession | null {
  if (!sessionUser?.id) return null;
  if (jti && isSessionRevoked(jti)) return null;

  const stored = UserStorageManager.findById(sessionUser.id);
  if (stored) {
    if (stored.isActive === false) return null;
    return {
      ...sessionUser,
      name: stored.name,
      email: stored.email,
      username: stored.username,
      role: stored.role,
      department: stored.department,
      assignedBuyer: stored.assignedBuyer,
      factoryUnit: stored.factoryUnit,
      isSuperAdmin: Boolean(stored.isSuperAdmin || isAdminRole(stored.role)),
    };
  }
  return sessionUser;
}

export function checkModuleReadAccess(
  user: UserSession,
  key: string
): { allowed: true } | { allowed: false; status: number; error: string } {
  const isAdmin = Boolean(user.isSuperAdmin || isAdminRole(user.role));
  if (RESTRICTED_ADMIN_MODULE_KEYS.has(key) && !isAdmin) {
    return { allowed: false, status: 403, error: 'Forbidden: Admin access required.' };
  }

  if (!isAdmin && !SHARED_READ_MODULE_KEYS.has(key)) {
    const rbacModuleId = resolveRbacModuleId(key);
    if (ALL_MODULE_IDS.includes(rbacModuleId)) {
      const hasView =
        hasModulePermissionForUser(user, rbacModuleId, 'view') ||
        hasModulePermissionForUser(user, 'report_analysis', 'view');
      if (!hasView) {
        return {
          allowed: false,
          status: 403,
          error: `RBAC Forbidden: Role '${user.role}' lacks 'view' permission for '${rbacModuleId}'.`,
        };
      }
    }
  }

  return { allowed: true };
}

export function formatModuleReadDataForUser(user: UserSession, key: string, rawData: any): any {
  const isAdmin = Boolean(user.isSuperAdmin || isAdminRole(user.role));
  let data =
    BUYER_SCOPED_MODULE_KEYS.has(key) && Array.isArray(rawData)
      ? scopeRecordsForBuyerRep(user, rawData)
      : rawData;

  if (key === 'notification_config' && !isAdmin) {
    data = sanitizeNotificationConfigForNonAdmin(data);
  }
  return data;
}

export function checkModuleWriteAccess(
  user: UserSession,
  key: string,
  requiredActions: RbacPermissionAction[] = ['create', 'edit']
): { allowed: true } | { allowed: false; status: number; error: string } {
  const isAdmin = Boolean(user.isSuperAdmin || isAdminRole(user.role));

  if (RESTRICTED_ADMIN_MODULE_KEYS.has(key) || ADMIN_ONLY_WRITE_KEYS.has(key)) {
    if (!isAdmin) {
      return {
        allowed: false,
        status: 403,
        error: 'Forbidden: System configuration requires Super Admin.',
      };
    }
    return { allowed: true };
  }

  const rbacModuleId = resolveRbacModuleId(key);
  if (MANAGEMENT_TAB_MODULE_KEYS.has(key)) {
    if (!hasModulePermissionForUser(user, rbacModuleId, 'manage')) {
      return {
        allowed: false,
        status: 403,
        error: `RBAC Forbidden: Role '${user.role}' requires 'manage' (Management Tab) permission for '${rbacModuleId}'.`,
      };
    }
    return { allowed: true };
  }

  if (ALL_MODULE_IDS.includes(rbacModuleId)) {
    if (!hasModulePermissionForUser(user, rbacModuleId, requiredActions)) {
      return {
        allowed: false,
        status: 403,
        error: `RBAC Forbidden: Role '${user.role}' lacks '${requiredActions.join('/')}' permission for '${rbacModuleId}'.`,
      };
    }
    return { allowed: true };
  }

  if (!isAdmin) {
    const hasAnyWrite = ALL_MODULE_IDS.some((id) =>
      hasModulePermissionForUser(user, id, requiredActions)
    );
    if (!hasAnyWrite) {
      return {
        allowed: false,
        status: 403,
        error: `Forbidden: Role '${user.role}' cannot modify module data.`,
      };
    }
  }

  return { allowed: true };
}

/**
 * Filters and sanitizes real-time SSE and WebSocket events per subscriber session:
 * - Drops all events if session was revoked or user was deactivated.
 * - Never broadcasts restricted admin modules (users/passwords, TOTP secrets, cloud keys, sessions) to non-admins.
 * - Masks notification channel credentials for non-admins.
 * - Enforces module-level 'view' RBAC and Buyer-Representative tenant scoping.
 */
export function filterLiveEventForUser(
  event: RealTimeEvent,
  subscriberUser: UserSession,
  jti?: string
): RealTimeEvent | null {
  const user = resolveLiveActiveUser(subscriberUser, jti);
  if (!user) return null;

  const isAdmin = Boolean(user.isSuperAdmin || isAdminRole(user.role));
  const ev = event as any;

  switch (ev.type) {
    case 'MODULE_DATA_UPDATED': {
      const moduleKey = String(ev.moduleKey || '');
      const access = checkModuleReadAccess(user, moduleKey);
      if (!access.allowed) return null;
      return {
        ...ev,
        data: formatModuleReadDataForUser(user, moduleKey, ev.data),
      };
    }

    case 'BUYER_ORDER_UPSERTED': {
      if (
        !isAdmin &&
        !hasModulePermissionForUser(user, 'buyer_order', 'view') &&
        !hasModulePermissionForUser(user, 'report_analysis', 'view')
      ) {
        return null;
      }
      if (ev.order) {
        const scoped = scopeRecordsForBuyerRep(user, [ev.order]);
        if (scoped.length === 0) return null;
      }
      return event;
    }

    case 'BUYER_ORDER_DELETED': {
      if (
        !isAdmin &&
        !hasModulePermissionForUser(user, 'buyer_order', 'view') &&
        !hasModulePermissionForUser(user, 'report_analysis', 'view')
      ) {
        return null;
      }
      return event;
    }

    case 'INSPECTION_RECORDED':
    case 'INSPECTION_UPDATED':
    case 'INSPECTION_DELETED': {
      if (
        !isAdmin &&
        !hasModulePermissionForUser(user, 'inspections', 'view') &&
        !hasModulePermissionForUser(user, 'dashboard', 'view') &&
        !hasModulePermissionForUser(user, 'report_analysis', 'view')
      ) {
        return null;
      }
      if (ev.record) {
        const scoped = scopeRecordsForBuyerRep(user, [ev.record]);
        if (scoped.length === 0) return null;
      }
      return event;
    }

    case 'PRODUCTION_RECORD_UPSERTED':
    case 'PRODUCTION_RECORD_DELETED': {
      if (
        !isAdmin &&
        !hasModulePermissionForUser(user, 'production', 'view') &&
        !hasModulePermissionForUser(user, 'dashboard', 'view') &&
        !hasModulePermissionForUser(user, 'report_analysis', 'view')
      ) {
        return null;
      }
      if (ev.record) {
        const scoped = scopeRecordsForBuyerRep(user, [ev.record]);
        if (scoped.length === 0) return null;
      }
      return event;
    }

    case 'STOCK_UPDATED':
    case 'BATCH_GRADE_CHANGED':
    case 'WAREHOUSE_ACTIVITY': {
      if (
        !isAdmin &&
        !hasModulePermissionForUser(user, 'inventory', 'view') &&
        !hasModulePermissionForUser(user, 'report_analysis', 'view')
      ) {
        return null;
      }
      if (ev.item) {
        const scoped = scopeRecordsForBuyerRep(user, [ev.item]);
        if (scoped.length === 0) return null;
      }
      return event;
    }

    default:
      return event;
  }
}

// --- Attachment Security Helpers (Size Cap + Stored XSS Prevention on Inline Render) ---

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB decoded binary limit

const SAFE_INLINE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

export function validateAttachmentUploadPayload(fileData: unknown): {
  valid: boolean;
  estimatedBytes: number;
  error?: string;
} {
  if (typeof fileData !== 'string' || !fileData.trim()) {
    return { valid: false, estimatedBytes: 0, error: 'Attachment fileData is required.' };
  }
  const commaIdx = fileData.indexOf(',');
  const base64Len = commaIdx >= 0 ? fileData.length - commaIdx - 1 : fileData.length;
  const estimatedBytes = Math.floor(base64Len * 0.75);
  if (estimatedBytes > MAX_ATTACHMENT_BYTES) {
    const maxMb = Math.round(MAX_ATTACHMENT_BYTES / (1024 * 1024));
    return {
      valid: false,
      estimatedBytes,
      error: `Attachment exceeds maximum allowed size of ${maxMb} MB.`,
    };
  }
  return { valid: true, estimatedBytes };
}

export function buildSafeAttachmentResponseHeaders(
  rawMimeType: string,
  rawFileName: string | undefined,
  requestedAction: string | null | undefined
): Record<string, string> {
  const cleanMime = (rawMimeType || 'application/octet-stream').trim().toLowerCase();
  const safeFileName = (rawFileName || 'attachment').replace(/["\\\r\n]/g, '_');

  // Strictly block inline execution of active content (image/svg+xml, text/html, text/xml, scripts)
  const allowInline = requestedAction === 'inline' && SAFE_INLINE_MIME_TYPES.has(cleanMime);
  const disposition = allowInline ? 'inline' : 'attachment';
  const effectiveContentType = allowInline ? cleanMime : 'application/octet-stream';

  return {
    'Content-Type': effectiveContentType,
    'Content-Disposition': `${disposition}; filename="${safeFileName}"`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
    'Cache-Control': 'private, max-age=3600',
  };
}
