import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { isAdminRole } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';
import { validatePasswordComplexity } from '@/lib/auth/security-policy';
import { UserStorageManager } from '@/lib/auth/user-storage';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const body = await req.json();
    const { userId, currentPassword, newPassword } = body;
    const targetUserId = userId || requester.id;

    const isAdmin = isAdminRole(requester.role) || Boolean(requester.isSuperAdmin);
    if (targetUserId !== requester.id && !isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You can only change your own password.' },
        { status: 403 }
      );
    }

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Current password and new password are required.' },
        { status: 400 }
      );
    }

    const passCheck = validatePasswordComplexity(newPassword);
    if (!passCheck.valid) {
      return NextResponse.json(
        { success: false, error: passCheck.error },
        { status: 400 }
      );
    }

    const user = UserStorageManager.findById(targetUserId);
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
    }

    if (!UserStorageManager.verifyPassword(currentPassword, user.password)) {
      return NextResponse.json(
        { success: false, error: 'Incorrect current password.' },
        { status: 400 }
      );
    }

    const passwordUpdatedAt = new Date().toISOString();
    const updateRes = UserStorageManager.updateUser(targetUserId, {
      password: newPassword,
      passwordUpdatedAt,
    });
    if (!updateRes.success) {
      return NextResponse.json(
        { success: false, error: updateRes.error || 'Failed to update password.' },
        { status: 400 }
      );
    }

    erpStore.addAuditLog({
      action: 'PASSWORD_CHANGED',
      entity: 'UserSecurity',
      entityId: targetUserId,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Password changed for user @${user.username} (${user.name})`,
    });

    erpStore.broadcast({
      type: 'USER_PASSWORD_CHANGED',
      userId: targetUserId,
      username: user.username,
      name: user.name,
      passwordUpdatedAt,
      timestamp: passwordUpdatedAt,
    });

    return NextResponse.json({
      success: true,
      passwordUpdatedAt,
      message: 'Password successfully changed and persisted.',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
