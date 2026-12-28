import { NextRequest, NextResponse } from 'next/server';
import { UserSession } from '../types/erp';
import { isAdminRole } from './jwt';
import { UserStorageManager } from './user-storage';
import { RoleStorageManager } from './role-storage';
import { RbacPermissionAction, resolveCanonicalRoleId, resolveRbacModuleId } from './rbac-rules';
import { isClientIpAllowed } from './security-policy';
import { verifyApiKeyToken } from '../services/cloud-integration-server';
import {
  getJwtSecret,
  signToken,
  verifyTokenDetailed,
  verifyToken,
  extractTokenFromCookieHeader,
  type VerifiedTokenResult,
} from './token-core';

export {
  getJwtSecret,
  signToken,
  verifyTokenDetailed,
  verifyToken,
  extractTokenFromCookieHeader,
  type VerifiedTokenResult,
};

export function extractClientIp(req: NextRequest): string {
  // 1. Authoritative raw TCP socket IP stamped by server.ts (LAN / PC Host mode)
  const verifiedSocketIp = req.headers.get('x-erp-verified-socket-ip')?.trim();
  if (verifiedSocketIp) {
    return verifiedSocketIp;
  }

  // 2. Only trust proxy forwarding headers on verified serverless/reverse-proxy platforms
  const trustProxy = Boolean(
    process.env.TRUST_PROXY === 'true' ||
      process.env.VERCEL ||
      process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  if (trustProxy) {
    return (
      req.headers.get('x-vercel-forwarded-for') ||
      req.headers.get('x-nf-client-connection-ip') ||
      req.headers.get('x-forwarded-for') ||
      req.headers.get('x-real-ip') ||
      '127.0.0.1'
    );
  }

  return '127.0.0.1';
}

export function getVerifiedRequesterDetailed(req: NextRequest): VerifiedTokenResult | null {
  const authHeader = req.headers.get('authorization');
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    token = req.cookies.get('erp_token')?.value || '';
  }
  return token ? verifyTokenDetailed(token) : null;
}

export function getVerifiedRequester(req: NextRequest): UserSession | null {
  return getVerifiedRequesterDetailed(req)?.user || null;
}

export function requireAuth(
  req: NextRequest
): { user: UserSession; jti?: string; errorResponse?: never } | { user?: never; jti?: never; errorResponse: NextResponse } {
  const clientIp = extractClientIp(req);
  if (!isClientIpAllowed(clientIp)) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Client IP address is not in the allowed factory subnet whitelist.' },
        { status: 403 }
      ),
    };
  }

  const verifiedResult = getVerifiedRequesterDetailed(req);
  if (!verifiedResult) {
    // Fallback: Check for API Key in X-API-Key or Bearer ultra_live_...
    const headerApiKey = req.headers.get('x-api-key')?.trim();
    const authHeader = req.headers.get('authorization')?.trim();
    const bearerApiKey = authHeader?.startsWith('Bearer ultra_live_')
      ? authHeader.slice(7).trim()
      : undefined;
    const rawApiKey = headerApiKey || bearerApiKey;

    if (rawApiKey) {
      const apiKeyMatch = verifyApiKeyToken(rawApiKey);
      if (apiKeyMatch) {
        return {
          user: {
            id: `apikey_${apiKeyMatch.id}`,
            name: `${apiKeyMatch.name} (API Key)`,
            email: 'api-key@garments-erp.local',
            role: apiKeyMatch.role as any,
            department: 'Cloud & API Integration',
            isSuperAdmin: isAdminRole(apiKeyMatch.role),
          },
        };
      }
    }

    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Unauthorized: Authentication required or session revoked.' },
        { status: 401 }
      ),
    };
  }

  const verified = verifiedResult.user;
  const storedUser = UserStorageManager.findById(verified.id);
  if (storedUser && storedUser.isActive === false) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Account has been deactivated.' },
        { status: 403 }
      ),
    };
  }

  return {
    jti: verifiedResult.jti,
    user: storedUser
      ? {
          ...verified,
          name: storedUser.name,
          email: storedUser.email,
          username: storedUser.username,
          role: storedUser.role,
          department: storedUser.department,
          assignedBuyer: storedUser.assignedBuyer,
          isSuperAdmin: Boolean(storedUser.isSuperAdmin || isAdminRole(storedUser.role)),
        }
      : verified,
  };
}

export function requireAdmin(
  req: NextRequest
): { user: UserSession; jti?: string; errorResponse?: never } | { user?: never; jti?: never; errorResponse: NextResponse } {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth;
  if (!isAdminRole(auth.user.role) && !auth.user.isSuperAdmin) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Super Admin privileges required.' },
        { status: 403 }
      ),
    };
  }
  return auth;
}

/**
 * Checks whether a verified user holds at least one of the requested actions
 * on a module according to the live Role Matrix (RoleStorageManager).
 */
export function hasModulePermissionForUser(
  user: UserSession,
  moduleKeyOrStorageKey: string,
  actions: RbacPermissionAction | RbacPermissionAction[]
): boolean {
  if (user.isSuperAdmin || isAdminRole(user.role)) {
    return true;
  }

  const roleDef = RoleStorageManager.findRole(user.role);
  if (!roleDef) {
    return false;
  }
  if (roleDef.isSystemRole || roleDef.id === 'super_admin') {
    return true;
  }

  const rbacModuleId = resolveRbacModuleId(moduleKeyOrStorageKey);
  const modPerm = roleDef.permissions?.[rbacModuleId];
  if (!modPerm) {
    return false;
  }

  const actionList = Array.isArray(actions) ? actions : [actions];
  return actionList.some((action) => {
    if (action === 'review') {
      return Boolean(modPerm.review || modPerm.approve);
    }
    return Boolean(modPerm[action]);
  });
}

/**
 * Authenticates the request and enforces live Role Matrix permission(s) for the target module.
 */
export function requireModulePermission(
  req: NextRequest,
  moduleKeyOrStorageKey: string,
  actions: RbacPermissionAction | RbacPermissionAction[],
  customErrorMessage?: string
): { user: UserSession; jti?: string; errorResponse?: never } | { user?: never; jti?: never; errorResponse: NextResponse } {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth;

  if (!hasModulePermissionForUser(auth.user, moduleKeyOrStorageKey, actions)) {
    const label = Array.isArray(actions) ? actions.join('/') : actions;
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          error:
            customErrorMessage ||
            `RBAC Forbidden: Role "${auth.user.role}" does not have "${label}" permission for "${resolveRbacModuleId(moduleKeyOrStorageKey)}".`,
        },
        { status: 403 }
      ),
    };
  }

  return auth;
}

/**
 * Enforces server-side tenant/buyer isolation for external Buyer Representatives.
 * If the user holds the buyer_rep role and has an assignedBuyer (e.g. "H&M"),
 * filters array records to only those matching their assigned buyer.
 */
export function scopeRecordsForBuyerRep<T>(user: UserSession, records: T[]): T[] {
  if (!Array.isArray(records) || records.length === 0) return records;
  if (user.isSuperAdmin || isAdminRole(user.role)) return records;
  const canonical = resolveCanonicalRoleId(user.role || '');
  const assigned = (user.assignedBuyer || '').trim().toLowerCase();
  if (canonical !== 'buyer_rep' || !assigned) {
    return records;
  }

  return records.filter((item: any) => {
    if (!item || typeof item !== 'object') return false;
    const candidateFields = [
      item.buyerName,
      item.buyer,
      item.customerName,
      item.customer,
      item.brand,
      item.client,
      item.name, // for erp_buyers_list entries
    ]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.toLowerCase());

    // Records with no buyer field (e.g. generic factory certificates) stay visible if module is permitted
    if (candidateFields.length === 0) return true;
    return candidateFields.some((val) => val.includes(assigned) || assigned.includes(val));
  });
}
