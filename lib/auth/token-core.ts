import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { Role, UserSession } from '../types/erp';
import { getJwtExpiryHours, isSessionRevoked } from './security-policy';

const PLACEHOLDER_SECRETS = new Set([
  '',
  'garments-qms-erp-secret-key-2026',
  'garments-erp-jwt-secret-key-change-in-production',
]);

declare global {
  var __erpJwtSecret: string | undefined;
}

/**
 * Resolves a cryptographically strong JWT signing secret.
 * Uses process.env.JWT_SECRET when configured with a real secret,
 * otherwise generates and persists a 48-byte random hex secret in data/.jwt-secret.
 */
export function getJwtSecret(): string {
  const envSecret = (process.env.JWT_SECRET || '').trim();
  if (envSecret && !PLACEHOLDER_SECRETS.has(envSecret)) {
    return envSecret;
  }

  if (globalThis.__erpJwtSecret) {
    return globalThis.__erpJwtSecret;
  }

  const secretDir = path.join(process.cwd(), 'data');
  const secretFile = path.join(secretDir, '.jwt-secret');

  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf-8').trim();
      if (existing.length >= 32) {
        globalThis.__erpJwtSecret = existing;
        return existing;
      }
    }

    if (!fs.existsSync(secretDir)) {
      fs.mkdirSync(secretDir, { recursive: true });
    }

    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf-8', mode: 0o600 });
    globalThis.__erpJwtSecret = generated;
    return generated;
  } catch {
    const ephemeral = crypto.randomBytes(48).toString('hex');
    globalThis.__erpJwtSecret = ephemeral;
    return ephemeral;
  }
}

export interface VerifiedTokenResult {
  user: UserSession;
  jti?: string;
}

export function signToken(user: UserSession, sessionId?: string): { token: string; jti: string } {
  const jti = sessionId || crypto.randomUUID();
  const expiryHours = getJwtExpiryHours();

  const token = jwt.sign(
    {
      sub: user.id,
      jti,
      name: user.name,
      email: user.email,
      username: user.username || user.email.split('@')[0],
      role: user.role,
      department: user.department,
      // Intentionally omit avatarUrl and bio from JWT so base64 data URLs never bloat cookies/headers.
      // Authoritative avatarUrl & profile fields are always served from UserStorageManager via /api/auth/me & live sync.
      isSuperAdmin: Boolean(
        user.isSuperAdmin ||
          user.role === 'ADMIN' ||
          user.role === 'Super Admin' ||
          (user.role as string) === 'super_admin'
      ),
      phone: user.phone,
      designation: user.designation,
      employeeId: user.employeeId,
      factoryUnit: user.factoryUnit,
      assignedBuyer: user.assignedBuyer,
      workShift: user.workShift,
      emergencyContact: user.emergencyContact,
      timezone: user.timezone,
      language: user.language,
    },
    getJwtSecret(),
    { expiresIn: `${expiryHours}h` }
  );

  return { token, jti };
}

export function verifyTokenDetailed(token: string): VerifiedTokenResult | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      sub: string;
      jti?: string;
      name: string;
      email: string;
      username?: string;
      role: Role;
      department: string;
      avatarUrl?: string;
      isSuperAdmin?: boolean;
      phone?: string;
      designation?: string;
      employeeId?: string;
      factoryUnit?: string;
      assignedBuyer?: string;
      workShift?: string;
      emergencyContact?: string;
      timezone?: string;
      language?: string;
      bio?: string;
    };

    if (decoded.jti && isSessionRevoked(decoded.jti)) {
      return null;
    }

    return {
      jti: decoded.jti,
      user: {
        id: decoded.sub,
        name: decoded.name,
        email: decoded.email,
        username: decoded.username || decoded.email.split('@')[0],
        role: decoded.role,
        department: decoded.department,
        avatarUrl: decoded.avatarUrl,
        isSuperAdmin: Boolean(
          decoded.isSuperAdmin ||
            decoded.role === 'ADMIN' ||
            decoded.role === 'Super Admin' ||
            (decoded.role as string) === 'super_admin'
        ),
        phone: decoded.phone,
        designation: decoded.designation,
        employeeId: decoded.employeeId,
        factoryUnit: decoded.factoryUnit,
        assignedBuyer: decoded.assignedBuyer,
        workShift: decoded.workShift,
        emergencyContact: decoded.emergencyContact,
        timezone: decoded.timezone,
        language: decoded.language,
        bio: decoded.bio,
      },
    };
  } catch {
    return null;
  }
}

export function verifyToken(token: string): UserSession | null {
  return verifyTokenDetailed(token)?.user || null;
}

export function extractTokenFromCookieHeader(cookieHeader?: string | null): string {
  if (!cookieHeader) return '';
  const match = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('erp_token='));
  if (!match) return '';
  return decodeURIComponent(match.slice('erp_token='.length));
}
