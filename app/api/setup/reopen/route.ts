import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import { UserStorageManager } from '@/lib/auth/user-storage';
import { reopenSetupWizard } from '@/lib/services/setup-wizard-service';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const superAdminPassword = typeof body.superAdminPassword === 'string'
      ? body.superAdminPassword
      : typeof body.password === 'string'
      ? body.password
      : '';

    const verification = UserStorageManager.verifySuperAdminPassword(superAdminPassword, auth.user);
    if (!verification.valid) {
      return NextResponse.json(
        { success: false, error: verification.error || 'Invalid Super Admin password.' },
        { status: 401 }
      );
    }

    const result = await reopenSetupWizard(auth.user);
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      success: true,
      setupState: result.setupState,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to reopen setup wizard' },
      { status: 500 }
    );
  }
}
