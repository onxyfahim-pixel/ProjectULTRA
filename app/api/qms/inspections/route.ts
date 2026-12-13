import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { isAdminRole } from '@/lib/auth/jwt';
import { requireAuth, requireModulePermission, scopeRecordsForBuyerRep } from '@/lib/auth/server-auth';
import { RoleStorageManager } from '@/lib/auth/role-storage';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  await erpStore.waitForReady();
  const records = scopeRecordsForBuyerRep(auth.user, erpStore.getInspections());
  return NextResponse.json({ success: true, records });
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const roleDef = RoleStorageManager.findRole(user.role);
    const canLogByMatrix = Boolean(
      user.isSuperAdmin ||
      isAdminRole(user.role) ||
      roleDef?.isSystemRole ||
      roleDef?.id === 'super_admin' ||
      roleDef?.permissions?.buyer_order?.startInspection ||
      roleDef?.permissions?.inspections?.startInspection ||
      roleDef?.permissions?.inspections?.create
    );
    if (!canLogByMatrix) {
      return NextResponse.json(
        { error: `RBAC Violation: Role ${user.role} does not have Start Inspection / Create Inspection permission.` },
        { status: 403 }
      );
    }

    const body = await req.json();
    const newRecord = erpStore.addInspection(body, user);
    return NextResponse.json({ success: true, record: newRecord }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = requireModulePermission(req, 'inspections', 'edit');
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;

    const { id, ...updates } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Inspection ID is required' }, { status: 400 });
    }

    const updated = erpStore.updateInspection(id, updates, user);
    return NextResponse.json({ success: true, record: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireModulePermission(req, 'inspections', 'delete');
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Inspection ID is required' }, { status: 400 });
    }

    const success = erpStore.deleteInspection(id, user);
    return NextResponse.json({ success });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
