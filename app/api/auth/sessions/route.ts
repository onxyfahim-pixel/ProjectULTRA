import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import { getActiveSessions, revokeSessionById } from '@/lib/auth/security-policy';
import { erpStore } from '@/lib/db/store';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const sessions = getActiveSessions().map((s) => ({
      ...s,
      isCurrent: Boolean(auth.jti && s.id === auth.jti),
    }));

    return NextResponse.json({
      success: true,
      sessions,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ success: false, error: 'Session ID is required.' }, { status: 400 });
    }

    if (auth.jti && id === auth.jti) {
      return NextResponse.json(
        { success: false, error: 'Cannot revoke your currently active session from here; use Logout instead.' },
        { status: 400 }
      );
    }

    const revoked = revokeSessionById(id);
    if (!revoked) {
      return NextResponse.json({ success: false, error: 'Session not found.' }, { status: 404 });
    }

    erpStore.addAuditLog({
      action: 'SESSION_REVOKED',
      entity: 'UserSecurity',
      entityId: id,
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: `Revoked active terminal session ${id}`,
    });

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
