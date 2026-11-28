import crypto from 'crypto';
import { erpStore } from '../db/store';
import { generateBase32Secret, verifyTotpCode } from './totp';

export interface SecurityPolicyConfig {
  jwtExpiry: string;
  inactivityTimeout: string;
  minPasswordLength: string;
  requireSpecialChar: boolean;
  requireNumbers: boolean;
  maxFailedAttempts: string;
  is2FaEnabled: boolean;
  totpSecret?: string;
  enforceIpWhitelist: boolean;
  ipList: string[];
  updatedAt?: string;
}

export interface ActiveSessionRecord {
  id: string;
  userId: string;
  username: string;
  userName: string;
  role: string;
  device: string;
  deviceType: 'desktop' | 'tablet' | 'mobile';
  ipAddress: string;
  location: string;
  loginTime: string;
  lastActiveAt: string;
  revoked?: boolean;
}

const SECURITY_MODULE_KEY = 'security_settings';
const SESSIONS_MODULE_KEY = 'erp_active_sessions';
const TOTP_SECRET_KEY = 'erp_totp_root_secret';
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const MAX_STORED_SESSIONS = 60;

export const DEFAULT_SECURITY_POLICY: SecurityPolicyConfig = {
  jwtExpiry: '8',
  inactivityTimeout: '30',
  minPasswordLength: '8',
  requireSpecialChar: true,
  requireNumbers: true,
  maxFailedAttempts: '5',
  is2FaEnabled: false,
  enforceIpWhitelist: false,
  ipList: [
    '192.168.1.0/24 (Factory Floor LAN)',
    '10.0.4.0/24 (Executive Management Wi-Fi)',
    '127.0.0.1 (Localhost Direct)',
  ],
};

interface FailedAttemptEntry {
  count: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

declare global {
  var __erpFailedLogins: Map<string, FailedAttemptEntry> | undefined;
}

function getFailedLoginMap(): Map<string, FailedAttemptEntry> {
  if (!globalThis.__erpFailedLogins) {
    globalThis.__erpFailedLogins = new Map<string, FailedAttemptEntry>();
  }
  return globalThis.__erpFailedLogins;
}

export function getSecurityPolicy(): SecurityPolicyConfig {
  const stored = erpStore.getModuleData<Partial<SecurityPolicyConfig> | null>(SECURITY_MODULE_KEY, null);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return { ...DEFAULT_SECURITY_POLICY };
  }
  return {
    ...DEFAULT_SECURITY_POLICY,
    ...stored,
    ipList: Array.isArray(stored.ipList) ? stored.ipList : DEFAULT_SECURITY_POLICY.ipList,
  };
}

export function getOrCreateTotpSecret(): string {
  const existing = erpStore.getModuleData<{ secret?: string } | null>(TOTP_SECRET_KEY, null);
  if (existing?.secret && existing.secret.length >= 16) {
    return existing.secret;
  }
  const secret = generateBase32Secret(20);
  erpStore.saveModuleData(TOTP_SECRET_KEY, { secret, createdAt: new Date().toISOString() });
  return secret;
}

export function verifyConfiguredTotp(code: string): boolean {
  const secret = getOrCreateTotpSecret();
  return verifyTotpCode(secret, code, 1);
}

export function getJwtExpiryHours(): number {
  const policy = getSecurityPolicy();
  const parsed = parseInt(String(policy.jwtExpiry || '8'), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 8;
  return Math.min(parsed, 720);
}

export function validatePasswordComplexity(password: string): { valid: boolean; error?: string } {
  const policy = getSecurityPolicy();
  const minLen = Math.max(4, Math.min(64, parseInt(String(policy.minPasswordLength || '8'), 10) || 8));

  if (!password || password.length < minLen) {
    return {
      valid: false,
      error: `Password does not meet security policy: minimum ${minLen} characters required.`,
    };
  }

  if (policy.requireNumbers && !/\d/.test(password)) {
    return {
      valid: false,
      error: 'Password does not meet security policy: at least one numeric digit (0-9) is required.',
    };
  }

  if (policy.requireSpecialChar && !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)) {
    return {
      valid: false,
      error: 'Password does not meet security policy: at least one special symbol (!@#$%^&*) is required.',
    };
  }

  return { valid: true };
}

export function checkLoginLockout(identifier: string): { locked: boolean; remainingMinutes: number } {
  const key = identifier.trim().toLowerCase();
  if (!key) return { locked: false, remainingMinutes: 0 };

  const entry = getFailedLoginMap().get(key);
  if (!entry || !entry.lockedUntil) {
    return { locked: false, remainingMinutes: 0 };
  }

  const now = Date.now();
  if (now < entry.lockedUntil) {
    return {
      locked: true,
      remainingMinutes: Math.max(1, Math.ceil((entry.lockedUntil - now) / 60_000)),
    };
  }

  getFailedLoginMap().delete(key);
  return { locked: false, remainingMinutes: 0 };
}

export function recordFailedLogin(identifier: string): {
  attempts: number;
  maxAttempts: number;
  locked: boolean;
  remainingMinutes: number;
} {
  const key = identifier.trim().toLowerCase();
  const policy = getSecurityPolicy();
  const maxAttempts = Math.max(2, Math.min(20, parseInt(String(policy.maxFailedAttempts || '5'), 10) || 5));

  if (!key) {
    return { attempts: 0, maxAttempts, locked: false, remainingMinutes: 0 };
  }

  const map = getFailedLoginMap();
  const prev = map.get(key);
  const now = Date.now();

  const nextCount = prev && now - prev.lastAttemptAt < LOCKOUT_WINDOW_MS ? prev.count + 1 : 1;
  const locked = nextCount >= maxAttempts;
  const lockedUntil = locked ? now + LOCKOUT_WINDOW_MS : 0;

  map.set(key, {
    count: nextCount,
    lockedUntil,
    lastAttemptAt: now,
  });

  return {
    attempts: nextCount,
    maxAttempts,
    locked,
    remainingMinutes: locked ? 15 : 0,
  };
}

export function clearFailedLogin(identifier: string): void {
  const key = identifier.trim().toLowerCase();
  if (key) {
    getFailedLoginMap().delete(key);
  }
}

function normalizeIpAddress(rawIp?: string | null): string {
  if (!rawIp) return '127.0.0.1';
  const first = rawIp.split(',')[0].trim();
  if (first.startsWith('::ffff:')) {
    return first.slice(7);
  }
  if (first === '::1') return '127.0.0.1';
  return first;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    num = (num << 8) + octet;
  }
  return num >>> 0;
}

function ipMatchesRule(clientIp: string, ruleEntry: string): boolean {
  const rule = ruleEntry.split('(')[0].trim();
  if (!rule) return false;

  if (rule.includes('/')) {
    const [networkIp, prefixStr] = rule.split('/');
    const prefix = Number(prefixStr);
    const clientInt = ipv4ToInt(clientIp);
    const netInt = ipv4ToInt(networkIp.trim());
    if (clientInt === null || netInt === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return false;
    }
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    return (clientInt & mask) === (netInt & mask);
  }

  return clientIp === rule;
}

export function isClientIpAllowed(rawIp?: string | null): boolean {
  const policy = getSecurityPolicy();
  if (!policy.enforceIpWhitelist) {
    return true;
  }

  const clientIp = normalizeIpAddress(rawIp);
  // Always permit loopback host access so Host PC admin cannot lock themselves out
  if (clientIp === '127.0.0.1' || clientIp === 'localhost') {
    return true;
  }

  if (!policy.ipList || policy.ipList.length === 0) {
    return true;
  }

  return policy.ipList.some((rule) => ipMatchesRule(clientIp, rule));
}

export function parseDeviceFromUserAgent(userAgent?: string | null): {
  device: string;
  deviceType: 'desktop' | 'tablet' | 'mobile';
} {
  const ua = userAgent || '';
  if (/iPad|Tablet|Galaxy Tab/i.test(ua)) {
    return { device: 'Tablet Terminal', deviceType: 'tablet' };
  }
  if (/Mobile|Android|iPhone/i.test(ua)) {
    return { device: 'Mobile Floor Device', deviceType: 'mobile' };
  }
  if (/Windows/i.test(ua)) {
    return { device: 'Windows Workstation', deviceType: 'desktop' };
  }
  if (/Macintosh|Mac OS/i.test(ua)) {
    return { device: 'macOS Workstation', deviceType: 'desktop' };
  }
  if (/Linux/i.test(ua)) {
    return { device: 'Linux Terminal', deviceType: 'desktop' };
  }
  return { device: 'ERP Web Browser', deviceType: 'desktop' };
}

export function getActiveSessions(): ActiveSessionRecord[] {
  const stored = erpStore.getModuleData<ActiveSessionRecord[]>(SESSIONS_MODULE_KEY, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((s) => s && !s.revoked);
}

export function registerLoginSession(params: {
  sessionId?: string;
  userId: string;
  username: string;
  userName: string;
  role: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): ActiveSessionRecord {
  const id = params.sessionId || crypto.randomUUID();
  const ip = normalizeIpAddress(params.ipAddress);
  const { device, deviceType } = parseDeviceFromUserAgent(params.userAgent);
  const nowIso = new Date().toISOString();

  const newRecord: ActiveSessionRecord = {
    id,
    userId: params.userId,
    username: params.username,
    userName: params.userName,
    role: params.role,
    device,
    deviceType,
    ipAddress: ip,
    location: ip === '127.0.0.1' ? 'Host PC Console' : `LAN (${ip})`,
    loginTime: nowIso,
    lastActiveAt: nowIso,
    revoked: false,
  };

  const existing = erpStore.getModuleData<ActiveSessionRecord[]>(SESSIONS_MODULE_KEY, []);
  const list = Array.isArray(existing) ? existing : [];
  const next = [newRecord, ...list.filter((s) => s.id !== id)].slice(0, MAX_STORED_SESSIONS);
  erpStore.saveModuleData(SESSIONS_MODULE_KEY, next);
  return newRecord;
}

export function revokeSessionById(sessionId: string): boolean {
  const existing = erpStore.getModuleData<ActiveSessionRecord[]>(SESSIONS_MODULE_KEY, []);
  if (!Array.isArray(existing)) return false;

  let found = false;
  const next = existing.map((s) => {
    if (s.id === sessionId) {
      found = true;
      return { ...s, revoked: true };
    }
    return s;
  });

  if (found) {
    erpStore.saveModuleData(SESSIONS_MODULE_KEY, next);
  }
  return found;
}

export function isSessionRevoked(sessionId?: string): boolean {
  if (!sessionId) return false;
  const existing = erpStore.getModuleData<ActiveSessionRecord[]>(SESSIONS_MODULE_KEY, []);
  if (!Array.isArray(existing)) return false;
  const match = existing.find((s) => s.id === sessionId);
  return Boolean(match?.revoked);
}
