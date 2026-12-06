import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { isAdminRole } from '@/lib/auth/jwt';
import { requireAuth, hasModulePermissionForUser } from '@/lib/auth/server-auth';
import { ALL_MODULE_IDS, resolveRbacModuleId } from '@/lib/auth/rbac-rules';
import { UserSession } from '@/lib/types/erp';

const RESTRICTED_ADMIN_MODULE_KEYS = new Set([
  'erp_users_list',
  'erp_roles_matrix',
  'erp_totp_root_secret',
  'erp_active_sessions',
  'cloud_integration',
]);
const ADMIN_ONLY_WRITE_KEYS = new Set([
  'system_settings',
  'pdf_header_settings',
  'notification_config',
  'security_settings',
  'cloud_integration',
  'erp_setup_state',
  'appearance_settings',
]);

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    await erpStore.waitForReady();

    const { key } = await params;
    if (RESTRICTED_ADMIN_MODULE_KEYS.has(key) && !isAdminRole(user.role) && !user.isSuperAdmin) {
      return NextResponse.json({ success: false, error: 'Forbidden: Admin access required.' }, { status: 403 });
    }
    const defaultFallback =
      key === 'inventory_receive_records' || key === 'inventory_issue_records' ? [] : null;
    const data = erpStore.getModuleData(key, defaultFallback);
    return NextResponse.json({
      success: true,
      moduleKey: key,
      data,
      isZeroState: erpStore.isZeroState(),
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

function authorizeModuleWrite(
  req: NextRequest,
  key: string,
  requiredActions: ('create' | 'edit' | 'delete' | 'approve' | 'review')[] = ['create', 'edit']
): { errorResponse: NextResponse; user?: never } | { errorResponse?: never; user: UserSession } {
  const auth = requireAuth(req);
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }
  const user = auth.user;

  if (RESTRICTED_ADMIN_MODULE_KEYS.has(key) || ADMIN_ONLY_WRITE_KEYS.has(key)) {
    if (!isAdminRole(user.role) && !user.isSuperAdmin) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'Forbidden: System configuration requires Super Admin.' },
          { status: 403 }
        ),
      };
    }
    return { user };
  }

  const rbacModuleId = resolveRbacModuleId(key);
  if (ALL_MODULE_IDS.includes(rbacModuleId)) {
    if (!hasModulePermissionForUser(user, rbacModuleId, requiredActions)) {
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            error: `RBAC Forbidden: Role '${user.role}' lacks '${requiredActions.join('/')}' permission for '${rbacModuleId}'.`,
          },
          { status: 403 }
        ),
      };
    }
  } else if (!isAdminRole(user.role) && !user.isSuperAdmin) {
    const hasAnyWrite = ALL_MODULE_IDS.some((id) => hasModulePermissionForUser(user, id, requiredActions));
    if (!hasAnyWrite) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: `Forbidden: Role '${user.role}' cannot modify module data.` },
          { status: 403 }
        ),
      };
    }
  }

  return { user };
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const body = await req.json();
    const isDelta = Boolean(body && (body.action === 'DELTA' || Array.isArray(body.upserts) || Array.isArray(body.deletes)));
    const hasDeletes = isDelta && Array.isArray(body.deletes) && body.deletes.length > 0;
    const hasUpserts = !isDelta || (Array.isArray(body.upserts) && body.upserts.length > 0);
    const { errorResponse, user } = authorizeModuleWrite(
      req,
      key,
      hasDeletes && !hasUpserts ? ['delete'] : ['create', 'edit', 'approve', 'review']
    );
    if (errorResponse) return errorResponse;
    if (hasDeletes && hasUpserts) {
      const delCheck = authorizeModuleWrite(req, key, ['delete']);
      if (delCheck.errorResponse) return delCheck.errorResponse;
    }

    if (isDelta) {
      const saved = erpStore.applyModuleDelta(
        key,
        { upserts: body.upserts, deletes: body.deletes },
        user
      );
      return NextResponse.json({
        success: true,
        moduleKey: key,
        mode: 'DELTA',
        data: saved,
        isMysqlConnected: erpStore.isMysqlActive(),
      });
    }

    const saved = erpStore.saveModuleData(key, body.data !== undefined ? body.data : body, user);

    return NextResponse.json({
      success: true,
      moduleKey: key,
      data: saved,
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const { errorResponse, user } = authorizeModuleWrite(req, key);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const upserts = body.item
      ? [body.item]
      : Array.isArray(body.items)
        ? body.items
        : Array.isArray(body)
          ? body
          : [body];

    const saved = erpStore.applyModuleDelta(key, { upserts }, user);
    return NextResponse.json({
      success: true,
      moduleKey: key,
      mode: 'DELTA',
      data: saved,
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const { errorResponse, user } = authorizeModuleWrite(req, key, ['delete']);
    if (errorResponse) return errorResponse;

    const url = new URL(req.url);
    const queryId = url.searchParams.get('id');
    let bodyIds: string[] = [];
    try {
      const body = await req.json();
      if (Array.isArray(body?.ids)) {
        bodyIds = body.ids.map((v: any) => String(v));
      } else if (body?.id) {
        bodyIds = [String(body.id)];
      }
    } catch {
      // Empty body on DELETE ?id=... is expected
    }

    const deletes = [...(queryId ? [queryId] : []), ...bodyIds].filter(Boolean);
    if (deletes.length === 0) {
      return NextResponse.json({ success: false, error: 'Record id or ids required for deletion.' }, { status: 400 });
    }

    const saved = erpStore.applyModuleDelta(key, { deletes }, user);
    return NextResponse.json({
      success: true,
      moduleKey: key,
      mode: 'DELTA',
      data: saved,
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}
