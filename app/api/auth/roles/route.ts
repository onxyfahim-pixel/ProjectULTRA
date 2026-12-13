import { NextRequest, NextResponse } from 'next/server';
import { RoleStorageManager } from '@/lib/auth/role-storage';
import { erpStore } from '@/lib/db/store';
import { requireAuth, requireAdmin } from '@/lib/auth/server-auth';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const roles = RoleStorageManager.getRoles();
    return NextResponse.json(
      { success: true, roles },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const body = await req.json();
    const result = RoleStorageManager.saveRole(body);
    if (!result.success || !result.role) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    erpStore.addAuditLog({
      action: 'ROLE_UPSERTED',
      entity: 'RBAC',
      entityId: result.role.id,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Saved role "${result.role.name}" with permissions matrix`,
    });

    return NextResponse.json({ success: true, role: result.role });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const url = new URL(req.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Role ID is required' }, { status: 400 });
    }

    const result = RoleStorageManager.deleteRole(id);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    erpStore.addAuditLog({
      action: 'ROLE_DELETED',
      entity: 'RBAC',
      entityId: id,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Deleted role ${id}`,
    });

    return NextResponse.json({ success: true, message: 'Role deleted successfully.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
