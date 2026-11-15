import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { DEMO_USERS } from '@/lib/auth/jwt';
import { UserStorageManager } from '@/lib/auth/user-storage';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, currentPassword, newPassword } = body;

    if (!userId || !currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Current password and new password are required.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 4) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 4 characters.' },
        { status: 400 }
      );
    }

    const user = UserStorageManager.findById(userId) || DEMO_USERS.find((u) => u.id === userId);
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
    }

    if (user.password !== currentPassword) {
      return NextResponse.json(
        { success: false, error: 'Incorrect current password.' },
        { status: 400 }
      );
    }

    const updateRes = UserStorageManager.updateUser(userId, { password: newPassword });
    if (!updateRes.success) {
      const demoUser = DEMO_USERS.find((u) => u.id === userId);
      if (demoUser) {
        demoUser.password = newPassword;
      }
    }

    erpStore.addAuditLog({
      action: 'PASSWORD_CHANGED',
      entity: 'UserSecurity',
      entityId: userId,
      performedBy: user.name,
      userRole: user.role,
      details: `Password changed for user ${user.name}`,
    });

    return NextResponse.json({
      success: true,
      message: 'Password successfully changed and persisted.',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
