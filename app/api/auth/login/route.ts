import { NextRequest, NextResponse } from 'next/server';
import { UserStorageManager } from '@/lib/auth/user-storage';
import { isAdminRole } from '@/lib/auth/jwt';
import { signToken, getVerifiedRequester, extractClientIp } from '@/lib/auth/server-auth';
import { resolveSessionSwitch } from '@/lib/auth/session-switch';
import {
  checkLoginLockout,
  clearFailedLogin,
  getJwtExpiryHours,
  getSecurityPolicy,
  isClientIpAllowed,
  recordFailedLogin,
  registerLoginSession,
  verifyConfiguredTotp,
} from '@/lib/auth/security-policy';
import { erpStore } from '@/lib/db/store';
import { Role, UserSession } from '@/lib/types/erp';

export async function POST(req: NextRequest) {
  try {
    const clientIp = extractClientIp(req);
    if (!isClientIpAllowed(clientIp)) {
      return NextResponse.json(
        { success: false, error: 'Access Denied: Your IP address is not in the factory subnet whitelist.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const allowDemoSwitch = process.env.ALLOW_DEMO_SWITCH === 'true';
    const identifier = (body.username || body.email || body.identifier || '').trim();
    const password = body.password || '';
    const totpCode = typeof body.totpCode === 'string' ? body.totpCode.trim() : '';
    const switchUserId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const switchRole = typeof body.role === 'string' ? (body.role.trim() as Role) : '';

    let user: UserSession | undefined;
    let switchAuditActor: { name: string; role: string } | null = null;

    if (!identifier && !password && (switchUserId || switchRole)) {
      const requester = getVerifiedRequester(req);
      const resolution = resolveSessionSwitch(
        requester,
        { userId: switchUserId, role: switchRole },
        allowDemoSwitch
      );
      if (!resolution.ok) {
        return NextResponse.json(
          { success: false, error: resolution.error },
          { status: resolution.status }
        );
      }
      user = resolution.user;
      switchAuditActor = {
        name: resolution.performedBy,
        role: resolution.performerRole,
      };
    } else {
      if (!identifier || !password) {
        return NextResponse.json(
          { success: false, error: 'Please enter your username/email and password.' },
          { status: 400 }
        );
      }

      const lockout = checkLoginLockout(identifier);
      if (lockout.locked) {
        return NextResponse.json(
          {
            success: false,
            error: `Account temporarily locked due to too many failed login attempts. Try again in ${lockout.remainingMinutes} minute(s).`,
          },
          { status: 429 }
        );
      }

      const authResult = UserStorageManager.authenticate(identifier, password);
      if (!authResult.success || !authResult.user) {
        const failed = recordFailedLogin(identifier);
        const suffix = failed.locked
          ? ` Account locked for ${failed.remainingMinutes} minutes.`
          : ` (${failed.attempts}/${failed.maxAttempts} attempts)`;
        return NextResponse.json(
          { success: false, error: `${authResult.error || 'Invalid credentials.'}${suffix}` },
          { status: failed.locked ? 429 : 401 }
        );
      }

      const policy = getSecurityPolicy();
      if (policy.is2FaEnabled) {
        if (!totpCode) {
          return NextResponse.json(
            {
              success: false,
              requires2Fa: true,
              error: 'Two-factor authentication code is required.',
            },
            { status: 401 }
          );
        }
        if (!verifyConfiguredTotp(totpCode)) {
          const failed = recordFailedLogin(identifier);
          return NextResponse.json(
            {
              success: false,
              requires2Fa: true,
              error: `Invalid 6-digit authenticator code (${failed.attempts}/${failed.maxAttempts} attempts).`,
            },
            { status: failed.locked ? 429 : 401 }
          );
        }
      }

      clearFailedLogin(identifier);
      user = authResult.user;
    }

    const { token, jti } = signToken(user);

    registerLoginSession({
      sessionId: jti,
      userId: user.id,
      username: user.username || user.email.split('@')[0],
      userName: user.name,
      role: user.role,
      ipAddress: clientIp,
      userAgent: req.headers.get('user-agent'),
    });

    UserStorageManager.touchLastActive(user.id);

    erpStore.broadcast({
      type: 'USER_SESSION_UPDATED',
      userId: user.id,
      username: user.username,
      name: user.name,
      timestamp: new Date().toISOString(),
    });

    // Audit log
    erpStore.addAuditLog({
      action: switchUserId || switchRole ? 'USER_PERSONA_SWITCH' : 'USER_LOGIN',
      entity: 'Authentication',
      entityId: user.id,
      performedBy: switchAuditActor?.name || user.name,
      userRole: switchAuditActor?.role || user.role,
      details:
        switchUserId || switchRole
          ? `${switchAuditActor?.name || user.name} switched active session to ${user.name} (${user.role}).`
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
        phone: user.phone,
        designation: user.designation,
        employeeId: user.employeeId,
        assignedBuyer: user.assignedBuyer,
        factoryUnit: user.factoryUnit,
        workShift: user.workShift,
        emergencyContact: user.emergencyContact,
        timezone: user.timezone,
        language: user.language,
        bio: user.bio,
        passwordUpdatedAt: user.passwordUpdatedAt,
        profileUpdatedAt: user.profileUpdatedAt,
        isSuperAdmin: Boolean(user.isSuperAdmin || isAdminRole(user.role)),
      },
    });

    // Set cookie aligned with configured Security Policy JWT expiry
    response.cookies.set('erp_token', token, {
      httpOnly: false,
      maxAge: getJwtExpiryHours() * 60 * 60,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' && Boolean(process.env.VERCEL || process.env.NETLIFY),
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
