import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAuth } from '@/lib/auth/server-auth';
import {
  checkModuleReadAccess,
  checkModuleWriteAccess,
  formatModuleReadDataForUser,
} from '@/lib/auth/live-event-guard';
import { RbacPermissionAction } from '@/lib/auth/rbac-rules';
import { UserSession } from '@/lib/types/erp';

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
    const readCheck = checkModuleReadAccess(user, key);
    if (!readCheck.allowed) {
      return NextResponse.json({ success: false, error: readCheck.error }, { status: readCheck.status });
    }

    const defaultFallback =
      key === 'inventory_receive_records' || key === 'inventory_issue_records' ? [] : null;
    const rawData = erpStore.getModuleData(key, defaultFallback);
    const data = formatModuleReadDataForUser(user, key, rawData);

    return NextResponse.json(
      {
        success: true,
        moduleKey: key,
        data,
        isZeroState: erpStore.isZeroState(),
        isMysqlConnected: erpStore.isMysqlActive(),
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

function authorizeModuleWrite(
  req: NextRequest,
  key: string,
  requiredActions: RbacPermissionAction[] = ['create', 'edit']
): { errorResponse: NextResponse; user?: never } | { errorResponse?: never; user: UserSession } {
  const auth = requireAuth(req);
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }
  const writeCheck = checkModuleWriteAccess(auth.user, key, requiredActions);
  if (!writeCheck.allowed) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: writeCheck.error },
        { status: writeCheck.status }
      ),
    };
  }
  return { user: auth.user };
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
