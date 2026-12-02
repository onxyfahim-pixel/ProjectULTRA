import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import { UserStorageManager } from '@/lib/auth/user-storage';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const password = typeof body.password === 'string'
      ? body.password
      : typeof body.superAdminPassword === 'string'
      ? body.superAdminPassword
      : '';

    const verification = UserStorageManager.verifySuperAdminPassword(password, auth.user);
    if (!verification.valid) {
      return NextResponse.json(
        { success: false, error: verification.error || 'Invalid Super Admin password.' },
        { status: 401 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
