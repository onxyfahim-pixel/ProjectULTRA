import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { requireAuth, hasModulePermissionForUser } from '@/lib/auth/server-auth';
import { isAdminRole } from '@/lib/auth/jwt';
import { ALL_MODULE_IDS, resolveRbacModuleId } from '@/lib/auth/rbac-rules';
import { AuditLog } from '@/lib/types/erp';
import { normalizeEntityName } from '@/lib/services/audit-trail-service';

const SENSITIVE_AUDIT_ENTITIES = new Set([
  'rbac',
  'usermanagement',
  'authentication',
  'security',
  'database',
  'cloudintegration',
  'systemsettings',
]);

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const isAdminOrSettings =
      Boolean(user.isSuperAdmin || isAdminRole(user.role)) ||
      hasModulePermissionForUser(user, 'settings', 'view');

    const url = new URL(req.url);
    const entity = url.searchParams.get('entity');
    const entityId = url.searchParams.get('entityId');
    const entityCode = url.searchParams.get('entityCode');
    const search = url.searchParams.get('search');
    const limitParam = url.searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam, 10) : 200;

    if (!isAdminOrSettings) {
      if (!entity) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Global forensic audit logs require Administrator access.' },
          { status: 403 }
        );
      }
      const normClean = normalizeEntityName(entity).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (SENSITIVE_AUDIT_ENTITIES.has(normClean)) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Security and administration audit logs require Administrator access.' },
          { status: 403 }
        );
      }
      const mappedMod = resolveRbacModuleId(entity.toLowerCase());
      if (ALL_MODULE_IDS.includes(mappedMod) && !hasModulePermissionForUser(user, mappedMod, 'view')) {
        return NextResponse.json(
          { success: false, error: `RBAC Forbidden: Role "${user.role}" cannot view audit logs for "${mappedMod}".` },
          { status: 403 }
        );
      }
    }

    const mysqlLogs = mysqlManager.getConnectedStatus() ? await mysqlManager.loadAuditLogs() : [];
    const storeLogs = erpStore.getAuditLogs();

    // Merge MySQL and Central Store logs by ID, preferring whichever has richer changes/metadata
    const mergedMap = new Map<string, AuditLog>();
    for (const l of mysqlLogs) {
      mergedMap.set(l.id, l);
    }
    for (const l of storeLogs) {
      const existing = mergedMap.get(l.id);
      if (!existing || (!existing.changes?.length && l.changes?.length)) {
        mergedMap.set(l.id, l);
      }
    }

    let logs = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    if (entity) {
      const targetNorm = normalizeEntityName(entity);
      logs = logs.filter((l) => normalizeEntityName(l.entity) === targetNorm);
    }
    if (entityId || entityCode) {
      const idLower = (entityId || '').toLowerCase();
      const codeLower = (entityCode || '').toLowerCase();
      logs = logs.filter((l) => {
        const lId = (l.entityId || '').toLowerCase();
        const lCode = (l.entityCode || '').toLowerCase();
        return (
          (idLower && (lId === idLower || lCode === idLower)) ||
          (codeLower && (lId === codeLower || lCode === codeLower))
        );
      });
    }
    if (search) {
      const q = search.toLowerCase();
      logs = logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.entity.toLowerCase().includes(q) ||
          l.performedBy.toLowerCase().includes(q) ||
          (l.entityCode && l.entityCode.toLowerCase().includes(q)) ||
          (l.moduleName && l.moduleName.toLowerCase().includes(q)) ||
          (l.details && l.details.toLowerCase().includes(q))
      );
    }

    return NextResponse.json({
      success: true,
      logs: logs.slice(0, limit),
      count: logs.length,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const body = await req.json();
    const logData = body.log || body;

    const saved = erpStore.addAuditLog({
      id: logData.id,
      timestamp: logData.timestamp,
      action: logData.action || 'UPDATE',
      entity: logData.entity || 'GeneralEntity',
      entityId: logData.entityId || 'general',
      entityCode: logData.entityCode || logData.entityId,
      moduleName: logData.moduleName,
      performedBy: logData.performedBy || user.name,
      userRole: logData.userRole || user.role,
      userId: logData.userId || user.id,
      userAvatar: logData.userAvatar,
      details: logData.details || 'User operation registered.',
      changes: logData.changes,
      metadata: logData.metadata,
    });

    return NextResponse.json({
      success: true,
      log: saved,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}
