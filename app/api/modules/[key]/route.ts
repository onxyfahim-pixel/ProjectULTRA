import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { verifyToken, DEMO_USERS, isAdminRole, normalizeRoleKey } from '@/lib/auth/jwt';

const RESTRICTED_ADMIN_MODULE_KEYS = new Set(['erp_users_list', 'erp_roles_matrix']);

function getUserFromRequest(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else {
    token = req.cookies.get('erp_token')?.value || '';
  }
  const verified = token ? verifyToken(token) : null;
  return { user: verified || DEMO_USERS[0], isVerified: Boolean(verified) };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    if (RESTRICTED_ADMIN_MODULE_KEYS.has(key)) {
      const { user, isVerified } = getUserFromRequest(req);
      if (!isVerified || !isAdminRole(user.role)) {
        return NextResponse.json({ success: false, error: 'Forbidden: Admin access required.' }, { status: 403 });
      }
    }
    const data = erpStore.getModuleData(key, null);
    return NextResponse.json({
      success: true,
      moduleKey: key,
      data,
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

function authorizeModuleWrite(req: NextRequest, key: string) {
  const { user, isVerified } = getUserFromRequest(req);

  if (RESTRICTED_ADMIN_MODULE_KEYS.has(key)) {
    if (!isVerified || !isAdminRole(user.role)) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'Forbidden: Restricted system key requires Super Admin.' },
          { status: 403 }
        ),
        user,
      };
    }
  }

  const normRole = normalizeRoleKey(user.role);
  if (isVerified && (normRole === 'VIEWER' || normRole === 'OPERATOR' || normRole === 'READ ONLY')) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: `Forbidden: Role '${user.role}' cannot modify module data.` },
        { status: 403 }
      ),
      user,
    };
  }

  return { errorResponse: null, user };
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const { errorResponse, user } = authorizeModuleWrite(req, key);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    if (body && (body.action === 'DELTA' || Array.isArray(body.upserts) || Array.isArray(body.deletes))) {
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
    const { errorResponse, user } = authorizeModuleWrite(req, key);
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
