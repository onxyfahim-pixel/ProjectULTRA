import { NextRequest, NextResponse } from 'next/server';
import { UserStorageManager } from '@/lib/auth/user-storage';
import { signToken, isAdminRole } from '@/lib/auth/jwt';
import { erpStore } from '@/lib/db/store';
import { Role, UserSession } from '@/lib/types/erp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const allowDemoSwitch = process.env.ALLOW_DEMO_SWITCH !== 'false';
    const identifier = (body.username || body.email || body.identifier || '').trim();
    const password = body.password || '';
    const switchUserId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const switchRole = typeof body.role === 'string' ? (body.role.trim() as Role) : '';

    let user: UserSession | undefined;

    if (!identifier && !password && (switchUserId || switchRole)) {
      if (!allowDemoSwitch) {
        return NextResponse.json(
          { success: false, error: 'Demo persona switching is disabled in this environment.' },
          { status: 403 }
        );
      }

      const allUsers = UserStorageManager.getUsers();
      if (switchRole) {
        const roleMatch = allUsers.find(
          (u) => u.role.toLowerCase() === switchRole.toLowerCase()
        );
        const baseUser =
          (switchUserId ? UserStorageManager.findById(switchUserId) : undefined) ||
          roleMatch ||
          allUsers[0];
        if (baseUser) {
          user = {
            ...baseUser,
            role: switchRole,
            isSuperAdmin: isAdminRole(switchRole),
          };
        }
      } else if (switchUserId) {
        const found = UserStorageManager.findById(switchUserId);
        if (found) {
          user = {
            ...found,
            isSuperAdmin: Boolean(found.isSuperAdmin || isAdminRole(found.role)),
          };
        }
      }

      if (!user) {
        return NextResponse.json(
          { success: false, error: 'Target demo user or role not found.' },
          { status: 404 }
        );
      }
    } else {
      if (!identifier || !password) {
        return NextResponse.json(
          { success: false, error: 'Please enter your username/email and password.' },
          { status: 400 }
        );
      }

      const authResult = UserStorageManager.authenticate(identifier, password);
      if (!authResult.success || !authResult.user) {
        return NextResponse.json(
          { success: false, error: authResult.error || 'Invalid credentials.' },
          { status: 401 }
        );
      }
      user = authResult.user;
    }

    const token = signToken(user);

    // Audit log
    erpStore.addAuditLog({
      action: switchUserId || switchRole ? 'USER_PERSONA_SWITCH' : 'USER_LOGIN',
      entity: 'Authentication',
      entityId: user.id,
      performedBy: user.name,
      userRole: user.role,
      details:
        switchUserId || switchRole
          ? `Switched active session to ${user.name} (${user.role}).`
          : `User ${user.username} (${user.name}) logged in successfully.`,
    });

    const response = NextResponse.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        avatarUrl: user.avatarUrl,
        isSuperAdmin: Boolean(user.isSuperAdmin || isAdminRole(user.role)),
      },
    });

    // Set cookie
    response.cookies.set('erp_token', token, {
      httpOnly: false,
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
      sameSite: 'lax',
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
