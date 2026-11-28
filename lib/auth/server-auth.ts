import { NextRequest, NextResponse } from 'next/server';
import { UserSession } from '../types/erp';
import { isAdminRole } from './jwt';
import { UserStorageManager } from './user-storage';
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
  return (
    req.headers.get('x-forwarded-for') ||
    req.headers.get('x-real-ip') ||
    '127.0.0.1'
  );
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
