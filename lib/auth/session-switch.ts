import { Role, UserSession } from '../types/erp';
import { isAdminRole } from './jwt';
import { UserStorageManager } from './user-storage';

export type SessionSwitchResolution =
  | {
      ok: true;
      user: UserSession;
      performedBy: string;
      performerRole: string;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

/**
 * Authorizes and resolves an authenticated user-switch or role-persona-switch request.
 * - Self-refresh is allowed for any active authenticated user.
 * - Switching to another active user account via userId is allowed for verified active Super Admins.
 * - Arbitrary role persona overrides (without matching user's stored role) additionally require ALLOW_DEMO_SWITCH=true.
 */
export function resolveSessionSwitch(
  requester: UserSession | null | undefined,
  params: { userId?: string; role?: Role | string },
  allowDemoRoleSwitch: boolean
): SessionSwitchResolution {
  if (!requester) {
    return { ok: false, status: 401, error: 'Unauthorized: Authentication required for session switch.' };
  }

  const storedRequester = UserStorageManager.findById(requester.id);
  if (!storedRequester || storedRequester.isActive === false) {
    return { ok: false, status: 403, error: 'Forbidden: Account is inactive or no longer exists.' };
  }

  const requesterIsSuperAdmin = Boolean(
    storedRequester.isSuperAdmin || isAdminRole(storedRequester.role)
  );

  const switchUserId = typeof params.userId === 'string' ? params.userId.trim() : '';
  const switchRole = typeof params.role === 'string' ? (params.role.trim() as Role) : '';

  const isSelfRefresh =
    Boolean(switchUserId) &&
    switchUserId === requester.id &&
    (!switchRole || switchRole.toLowerCase() === String(storedRequester.role).toLowerCase());

  const targetById = switchUserId ? UserStorageManager.findById(switchUserId) : undefined;
  const isRoleOverride =
    Boolean(switchRole) &&
    !isSelfRefresh &&
    (!targetById || switchRole.toLowerCase() !== String(targetById.role).toLowerCase());

  if (!isSelfRefresh) {
    if (!requesterIsSuperAdmin) {
      return {
        ok: false,
        status: 403,
        error: 'Forbidden: Only an active Super Admin can switch user sessions.',
      };
    }
    if (isRoleOverride && !allowDemoRoleSwitch) {
      return {
        ok: false,
        status: 403,
        error: 'Demo role persona switching is disabled. Set ALLOW_DEMO_SWITCH=true to enable role overrides.',
      };
    }
  }

  const allUsers = UserStorageManager.getUsers();
  if (switchRole) {
    const roleMatch = allUsers.find((u) => u.role.toLowerCase() === switchRole.toLowerCase());
    const baseUser = targetById || roleMatch || allUsers[0];
    if (!baseUser) {
      return { ok: false, status: 404, error: 'Target user or role not found.' };
    }
    if (baseUser.isActive === false) {
      return { ok: false, status: 403, error: 'Cannot switch to a suspended user account.' };
    }
    return {
      ok: true,
      user: {
        ...baseUser,
        role: switchRole,
        isSuperAdmin: isAdminRole(switchRole),
      },
      performedBy: storedRequester.name,
      performerRole: storedRequester.role,
    };
  }

  if (switchUserId) {
    if (!targetById) {
      return { ok: false, status: 404, error: 'Target user account not found.' };
    }
    if (targetById.isActive === false) {
      return { ok: false, status: 403, error: 'Cannot switch to a suspended user account.' };
    }
    return {
      ok: true,
      user: {
        ...targetById,
        isSuperAdmin: Boolean(targetById.isSuperAdmin || isAdminRole(targetById.role)),
      },
      performedBy: storedRequester.name,
      performerRole: storedRequester.role,
    };
  }

  return { ok: false, status: 404, error: 'Target user or role not specified.' };
}
