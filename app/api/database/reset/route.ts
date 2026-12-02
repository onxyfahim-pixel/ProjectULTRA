import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth/server-auth';
import { UserStorageManager } from '@/lib/auth/user-storage';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;

    const body = await req.json().catch(() => ({}));
    const mode = (body.mode || 'blank') as 'blank' | 'defaults';
    const superAdminPassword = typeof body.superAdminPassword === 'string'
      ? body.superAdminPassword
      : typeof body.password === 'string'
      ? body.password
      : '';

    const verification = UserStorageManager.verifySuperAdminPassword(superAdminPassword, user);
    if (!verification.valid) {
      return NextResponse.json(
        { success: false, error: verification.error || 'Invalid Super Admin password.' },
        { status: 401 }
      );
    }

    const result = await erpStore.resetDatabase(mode, user);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 403 });
    }

    return NextResponse.json({
      success: result.success,
      message: result.message,
      mode,
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
