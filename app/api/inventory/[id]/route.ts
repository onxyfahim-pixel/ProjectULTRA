import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { hasPermission } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const { id } = await params;

    if (!hasPermission(user.role, ['ADMIN', 'QA_MANAGER', 'WAREHOUSE_INSPECTOR'])) {
      return NextResponse.json(
        { error: `RBAC Access Denied: Role ${user.role} does not have edit permissions.` },
        { status: 403 }
      );
    }

    const body = await req.json();
    const updated = erpStore.updateInventoryItem(id, body, user);
    return NextResponse.json({ success: true, item: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const { id } = await params;

    if (!hasPermission(user.role, ['ADMIN', 'QA_MANAGER', 'WAREHOUSE_INSPECTOR'])) {
      return NextResponse.json(
        { error: `RBAC Access Denied: Role ${user.role} does not have delete permissions.` },
        { status: 403 }
      );
    }

    const deleted = erpStore.deleteInventoryItem(id, user);
    return NextResponse.json({ success: true, deleted, id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
