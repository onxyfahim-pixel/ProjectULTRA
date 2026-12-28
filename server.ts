import './lib/server/ensure-async-local-storage';
import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { createServer as createHttpsServer } from 'https';
import os from 'os';
import next from 'next';
import { WebSocketServer, WebSocket } from 'ws';
import cookieParser from 'cookie-parser';
import { hasPermission, isAdminRole, normalizeRoleKey } from './lib/auth/jwt';
import {
  signToken,
  verifyToken,
  verifyTokenDetailed,
  extractTokenFromCookieHeader,
} from './lib/auth/token-core';
import {
  checkLoginLockout,
  clearFailedLogin,
  getActiveSessions,
  getJwtExpiryHours,
  getOrCreateTotpSecret,
  getSecurityPolicy,
  isClientIpAllowed,
  recordFailedLogin,
  registerLoginSession,
  revokeSessionById,
  validatePasswordComplexity,
  verifyConfiguredTotp,
} from './lib/auth/security-policy';
import { buildOtpAuthUri } from './lib/auth/totp';
import QRCode from 'qrcode';
import { UserStorageManager } from './lib/auth/user-storage';
import { resolveSessionSwitch } from './lib/auth/session-switch';
import { RoleStorageManager } from './lib/auth/role-storage';
import { erpStore } from './lib/db/store';
import { normalizeEntityName } from './lib/services/audit-diff-utils';
import { AuditLog, Role, UserSession } from './lib/types/erp';
import fs from 'fs';
import path from 'path';
import { mysqlManager } from './lib/db/mysql-client';
import {
  getSetupStatus,
  completeInitialSetup,
  reopenSetupWizard,
} from './lib/services/setup-wizard-service';
import { sanitizeNotificationConfigForNonAdmin } from './lib/notifications/whatsapp-provider';
import { hasModulePermissionForUser, scopeRecordsForBuyerRep } from './lib/auth/server-auth';
import { ALL_MODULE_IDS, RbacPermissionAction, resolveRbacModuleId } from './lib/auth/rbac-rules';
import {
  VERIFIED_SOCKET_IP_HEADER,
  buildSafeAttachmentResponseHeaders,
  checkModuleReadAccess,
  checkModuleWriteAccess,
  filterLiveEventForUser,
  formatModuleReadDataForUser,
  isTrustedProxyEnvironment,
  resolveLiveActiveUser,
  validateAttachmentUploadPayload,
} from './lib/auth/live-event-guard';

if (process.argv.includes('--prod') || process.argv.includes('--production')) {
  (process.env as Record<string, string>).NODE_ENV = 'production';
}

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT) || 3000;
const app = next({ dev });
const handle = app.getRequestHandler();

// Extend express Request for authenticated user
export interface AuthRequest extends Request {
  user?: UserSession;
  jti?: string;
  isVerified?: boolean;
}

function getRawSocketIp(socketAddr?: string | null): string {
  const raw = (socketAddr || '').trim();
  if (!raw) return '127.0.0.1';
  if (raw.startsWith('::ffff:')) return raw.slice(7);
  if (raw === '::1') return '127.0.0.1';
  return raw;
}

function getExpressClientIp(req: Request): string {
  if (isTrustedProxyEnvironment()) {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  }
  return getRawSocketIp(req.socket?.remoteAddress || req.ip);
}

function extractVerifiedDetailed(req: Request) {
  let token: string | undefined;
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies && req.cookies.erp_token) {
    token = req.cookies.erp_token;
  }
  return token ? verifyTokenDetailed(token) : null;
}

// Authentication Middleware (Strict JWT Verification + Revocation + IP Whitelist)
export function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  if (!isClientIpAllowed(getExpressClientIp(req))) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Client IP address is not in the allowed factory subnet whitelist.',
    });
  }

  const verifiedResult = extractVerifiedDetailed(req);
  if (!verifiedResult) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Authentication required or session revoked.' });
  }

  const user = verifiedResult.user;
  const stored = UserStorageManager.findById(user.id);
  if (stored && stored.isActive === false) {
    return res.status(403).json({ success: false, error: 'Forbidden: Account has been deactivated.' });
  }

  req.jti = verifiedResult.jti;
  req.user = stored
    ? {
      ...UserStorageManager.sanitizeUser(stored),
      isSuperAdmin: Boolean(stored.isSuperAdmin || isAdminRole(stored.role)),
    }
    : user;
  req.isVerified = true;
  return next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!isClientIpAllowed(getExpressClientIp(req))) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Client IP address is not in the allowed factory subnet whitelist.',
    });
  }

  const verifiedResult = extractVerifiedDetailed(req);
  if (!verifiedResult) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Authentication required or session revoked.' });
  }
  const verified = verifiedResult.user;
  const stored = UserStorageManager.findById(verified.id);
  if (stored && stored.isActive === false) {
    return res.status(403).json({ success: false, error: 'Forbidden: Account has been deactivated.' });
  }
  const effectiveRole = stored?.role || verified.role;
  const effectiveSuper = Boolean(stored?.isSuperAdmin || verified.isSuperAdmin || isAdminRole(effectiveRole));
  if (!effectiveSuper) {
    return res.status(403).json({ success: false, error: 'Forbidden: Only Super Admin can perform this action.' });
  }
  (req as AuthRequest).jti = verifiedResult.jti;
  (req as AuthRequest).user = stored ? { ...verified, role: stored.role, name: stored.name, isSuperAdmin: effectiveSuper } : verified;
  (req as AuthRequest).isVerified = true;
  next();
}

// Role-Based Access Control Middleware
export function requireRole(allowedRoles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized: User not authenticated' });
    }

    if (!hasPermission(req.user.role, allowedRoles)) {
      return res.status(403).json({
        error: `Access Denied: Role '${req.user.role}' is not authorized to perform this operation. Required: [${allowedRoles.join(', ')}]`,
      });
    }

    next();
  };
}

app.prepare().then(() => {
  const server = express();
  const expressJsonParser = express.json({ limit: '25mb' });

  // Only run express.json() for API paths actually handled by Express in server.ts.
  // Next.js App Router API routes (e.g., /api/texpedia/engage, /api/database/save-location,
  // /api/cloud/*) MUST receive an unconsumed request stream so `await req.json()` succeeds.
  const isExpressHandledJsonRoute = (reqPath: string): boolean => {
    if (!reqPath.startsWith('/api/')) return false;
    if (
      reqPath.startsWith('/api/auth/') ||
      reqPath === '/api/inventory' ||
      reqPath.startsWith('/api/inventory/') ||
      reqPath === '/api/qms/inspections' ||
      reqPath.startsWith('/api/modules/') ||
      reqPath === '/api/buyer-orders' ||
      reqPath === '/api/production-records' ||
      reqPath === '/api/audit-logs' ||
      reqPath === '/api/attachments' ||
      reqPath.startsWith('/api/attachments/') ||
      reqPath.startsWith('/api/setup/')
    ) {
      return true;
    }
    return (
      reqPath === '/api/database/test-connection' ||
      reqPath === '/api/database/setup' ||
      reqPath === '/api/database/migrate' ||
      reqPath === '/api/database/reset' ||
      reqPath === '/api/database/restore'
    );
  };

  // Stamp authoritative TCP socket IP onto every request (after stripping any client-sent header)
  // so Next.js App Router endpoints cannot be tricked by spoofed X-Forwarded-For headers on LAN.
  server.use((req: Request, _res: Response, next: NextFunction) => {
    delete req.headers[VERIFIED_SOCKET_IP_HEADER];
    req.headers[VERIFIED_SOCKET_IP_HEADER] = getExpressClientIp(req);
    next();
  });

  server.use((req: Request, res: Response, next: NextFunction) => {
    if (!isExpressHandledJsonRoute(req.path || '')) {
      return next();
    }
    return expressJsonParser(req, res, next);
  });
  server.use(cookieParser());

  const sslCertPath = process.env.SSL_CERT_PATH || path.join(process.cwd(), 'certs', 'cert.pem');
  const sslKeyPath = process.env.SSL_KEY_PATH || path.join(process.cwd(), 'certs', 'key.pem');
  const useHttps = fs.existsSync(sslCertPath) && fs.existsSync(sslKeyPath);

  const httpServer = useHttps
    ? createHttpsServer(
        {
          key: fs.readFileSync(sslKeyPath),
          cert: fs.readFileSync(sslCertPath),
        },
        server
      )
    : createServer(server);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Store connected WebSocket clients mapped to their verified session identity
  const clients = new Map<WebSocket, { user: UserSession; jti?: string }>();

  wss.on('connection', (ws: WebSocket, req) => {
    const wsClientIp = isTrustedProxyEnvironment()
      ? (typeof req.headers['x-forwarded-for'] === 'string' && req.headers['x-forwarded-for'].split(',')[0].trim()) ||
        getRawSocketIp(req.socket?.remoteAddress)
      : getRawSocketIp(req.socket?.remoteAddress);

    if (!isClientIpAllowed(wsClientIp)) {
      ws.close(4003, 'Forbidden: IP not in factory subnet whitelist');
      return;
    }

    const reqUrl = new URL(req.url || '/ws', 'http://localhost');
    const wsToken = extractTokenFromCookieHeader(req.headers.cookie) || reqUrl.searchParams.get('token') || '';
    const verified = wsToken ? verifyTokenDetailed(wsToken) : null;
    const activeUser = verified ? resolveLiveActiveUser(verified.user, verified.jti) : null;
    if (!verified || !activeUser) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    clients.set(ws, { user: activeUser, jti: verified.jti });

    // Send immediate initial sync and client count
    ws.send(
      JSON.stringify({
        type: 'WS_CONNECTED',
        message: 'Connected to Garments ERP Real-Time WebSocket Sync',
        activeClients: clients.size,
        timestamp: new Date().toISOString(),
      })
    );

    // Broadcast client count change
    broadcastClientsCount();

    ws.on('message', (message: string) => {
      try {
        const meta = clients.get(ws);
        const liveUser = meta ? resolveLiveActiveUser(meta.user, meta.jti) : null;
        if (!liveUser) {
          clients.delete(ws);
          ws.close(4001, 'Session revoked or deactivated');
          return;
        }

        const data = JSON.parse(message.toString());
        if (data.type === 'PING') {
          ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
        } else if (data.type === 'SIMULATE_WAREHOUSE_SYNC') {
          if (!hasModulePermissionForUser(liveUser, 'inventory', ['create', 'edit', 'approve'])) {
            return;
          }
          erpStore.broadcast({
            type: 'WAREHOUSE_ACTIVITY',
            message: String(data.message || 'Warehouse automated barcode scanner verified roll inward').slice(0, 240),
            user: liveUser.name || 'Warehouse Operator',
            location: String(data.location || 'Bay WH-B1').slice(0, 80),
            timestamp: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Error handling WS message:', err);
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      broadcastClientsCount();
    });

    ws.on('error', (err) => {
      console.error('WebSocket client error:', err);
      clients.delete(ws);
    });
  });

  function broadcastClientsCount() {
    const payload = JSON.stringify({
      type: 'CLIENTS_COUNT',
      count: clients.size,
      timestamp: new Date().toISOString(),
    });
    clients.forEach((_meta, client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }

  // Hook erpStore updates to broadcast via WebSocket with per-client RBAC, secret masking & Buyer-Rep isolation
  erpStore.subscribe((event) => {
    const broadcastedAt = new Date().toISOString();
    clients.forEach((meta, client) => {
      if (client.readyState !== WebSocket.OPEN) return;
      const liveUser = resolveLiveActiveUser(meta.user, meta.jti);
      if (!liveUser) {
        clients.delete(client);
        client.close(4001, 'Session revoked or account deactivated');
        return;
      }
      const safeEvent = filterLiveEventForUser(event, liveUser, meta.jti);
      if (!safeEvent) return;
      client.send(
        JSON.stringify({
          ...safeEvent,
          broadcastedAt,
        })
      );
    });
  });

  // --- REST API Endpoints with JWT & RBAC ---

  // 1. Auth: Login
  server.post('/api/auth/login', (req: Request, res: Response) => {
    const clientIp = getExpressClientIp(req);
    if (!isClientIpAllowed(clientIp)) {
      return res.status(403).json({
        success: false,
        error: 'Access Denied: Your IP address is not in the factory subnet whitelist.',
      });
    }

    const { username, email, identifier, password, role, userId, totpCode } = req.body;
    const loginId = (username || email || identifier || '').trim();
    const allowDemoSwitch = process.env.ALLOW_DEMO_SWITCH === 'true';

    // User switch requires verified active Super Admin JWT (or self-refresh); arbitrary role overrides also require ALLOW_DEMO_SWITCH=true
    if (!loginId && !password && (role || userId)) {
      const requester = extractVerifiedDetailed(req)?.user;
      const resolution = resolveSessionSwitch(requester, { userId, role }, allowDemoSwitch);
      if (!resolution.ok) {
        return res.status(resolution.status).json({
          success: false,
          error: resolution.error,
        });
      }
      const found = resolution.user;
      const { token, jti } = signToken(found);
      registerLoginSession({
        sessionId: jti,
        userId: found.id,
        username: found.username || found.email.split('@')[0],
        userName: found.name,
        role: found.role,
        ipAddress: clientIp,
        userAgent: req.headers['user-agent'],
      });
      erpStore.addAuditLog({
        action: 'USER_PERSONA_SWITCH',
        entity: 'Authentication',
        entityId: found.id,
        performedBy: resolution.performedBy,
        userRole: resolution.performerRole,
        details: `${resolution.performedBy} switched active session to ${found.name} (${found.role}).`,
      });
      res.cookie('erp_token', token, {
        httpOnly: false,
        maxAge: getJwtExpiryHours() * 60 * 60 * 1000,
        path: '/',
        sameSite: 'lax',
        secure: useHttps,
      });
      return res.json({
        success: true,
        token,
        user: {
          id: found.id,
          username: found.username,
          name: found.name,
          email: found.email,
          role: found.role,
          department: found.department,
          avatarUrl: found.avatarUrl,
          assignedBuyer: found.assignedBuyer,
          factoryUnit: found.factoryUnit,
          isSuperAdmin: Boolean(found.isSuperAdmin || isAdminRole(found.role)),
        },
      });
    }

    if (!loginId || !password) {
      return res.status(400).json({ success: false, error: 'Username/email and password are required.' });
    }

    const lockout = checkLoginLockout(loginId);
    if (lockout.locked) {
      return res.status(429).json({
        success: false,
        error: `Account temporarily locked due to too many failed login attempts. Try again in ${lockout.remainingMinutes} minute(s).`,
      });
    }

    const authResult = UserStorageManager.authenticate(loginId, password);
    if (!authResult.success || !authResult.user) {
      const failed = recordFailedLogin(loginId);
      const suffix = failed.locked
        ? ` Account locked for ${failed.remainingMinutes} minutes.`
        : ` (${failed.attempts}/${failed.maxAttempts} attempts)`;
      return res.status(failed.locked ? 429 : 401).json({
        success: false,
        error: `${authResult.error || 'Invalid username or password'}${suffix}`,
      });
    }

    const policy = getSecurityPolicy();
    if (policy.is2FaEnabled) {
      const cleanTotp = typeof totpCode === 'string' ? totpCode.trim() : '';
      if (!cleanTotp) {
        return res.status(401).json({
          success: false,
          requires2Fa: true,
          error: 'Two-factor authentication code is required.',
        });
      }
      if (!verifyConfiguredTotp(cleanTotp)) {
        const failed = recordFailedLogin(loginId);
        return res.status(failed.locked ? 429 : 401).json({
          success: false,
          requires2Fa: true,
          error: `Invalid 6-digit authenticator code (${failed.attempts}/${failed.maxAttempts} attempts).`,
        });
      }
    }

    clearFailedLogin(loginId);
    const user = authResult.user;
    const { token, jti } = signToken(user);
    registerLoginSession({
      sessionId: jti,
      userId: user.id,
      username: user.username || user.email.split('@')[0],
      userName: user.name,
      role: user.role,
      ipAddress: clientIp,
      userAgent: req.headers['user-agent'],
    });
    UserStorageManager.touchLastActive(user.id);
    erpStore.broadcast({
      type: 'USER_SESSION_UPDATED',
      userId: user.id,
      username: user.username,
      name: user.name,
      timestamp: new Date().toISOString(),
    });
    erpStore.addAuditLog({
      action: 'USER_LOGIN',
      entity: 'Authentication',
      entityId: user.id,
      performedBy: user.name,
      userRole: user.role,
      details: `User ${user.username} (${user.name}) logged in successfully.`,
    });
    res.cookie('erp_token', token, {
      httpOnly: false,
      maxAge: getJwtExpiryHours() * 60 * 60 * 1000,
      path: '/',
      sameSite: 'lax',
      secure: useHttps,
    });

    return res.json({
      success: true,
      token,
      user: {
        ...UserStorageManager.sanitizeUser(user),
        isSuperAdmin: Boolean(user.isSuperAdmin || isAdminRole(user.role)),
      },
    });
  });

  // 2. Auth: Current user (JWT verified + hydrated from authoritative UserStorageManager)
  server.get('/api/auth/me', authenticateToken, (req: AuthRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const latest = req.user?.id ? UserStorageManager.findById(req.user.id) : undefined;
    if (latest) {
      UserStorageManager.touchLastActive(latest.id);
      return res.json({
        success: true,
        user: {
          ...UserStorageManager.sanitizeUser(latest),
          isSuperAdmin: Boolean(latest.isSuperAdmin || isAdminRole(latest.role)),
        },
      });
    }
    return res.json({ success: true, user: req.user });
  });

  // 3. Users List & Provisioning (Super Admin only; passwords sanitized)
  server.get('/api/auth/users', requireAdmin, (_req: Request, res: Response) => {
    const users = UserStorageManager.getUsers();
    return res.json({
      success: true,
      users: UserStorageManager.sanitizeUsers(users),
    });
  });

  server.post('/api/auth/users', requireAdmin, (req: Request, res: Response) => {
    try {
      const requester = (req as AuthRequest).user!;
      const { username, name, email, password, role, department, avatarUrl, isSuperAdmin } = req.body;
      if (!username || !password || !name || !email || !role) {
        return res.status(400).json({ success: false, error: 'Username, password, name, email, and role are required.' });
      }
      const passCheck = validatePasswordComplexity(password);
      if (!passCheck.valid) {
        return res.status(400).json({ success: false, error: passCheck.error });
      }
      const isSuper = Boolean(isSuperAdmin || role === 'ADMIN' || role === 'Super Admin' || String(role) === 'super_admin');
      const result = UserStorageManager.createUser({
        username,
        name,
        email,
        password,
        role: role as Role,
        department: department || 'Operations',
        avatarUrl,
        isSuperAdmin: isSuper,
      });
      if (!result.success || !result.user) {
        return res.status(400).json({ success: false, error: result.error });
      }
      erpStore.addAuditLog({
        action: 'USER_CREATED',
        entity: 'UserManagement',
        entityId: result.user.id,
        performedBy: requester.name,
        userRole: requester.role,
        details: `Created user @${result.user.username} (${result.user.name}) with role ${result.user.role}`,
      });
      return res.status(201).json({ success: true, user: UserStorageManager.sanitizeUser(result.user) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.patch('/api/auth/users', requireAdmin, (req: Request, res: Response) => {
    try {
      const requester = (req as AuthRequest).user!;
      const { id, username, email, password, role, department, isActive, name, avatarUrl, isSuperAdmin } = req.body;
      if (!id) {
        return res.status(400).json({ success: false, error: 'User ID is required.' });
      }
      if (password) {
        const passCheck = validatePasswordComplexity(password);
        if (!passCheck.valid) {
          return res.status(400).json({ success: false, error: passCheck.error });
        }
      }
      const isSuper = (role === 'Super Admin' || role === 'ADMIN' || String(role) === 'super_admin') ? true : isSuperAdmin;
      const result = UserStorageManager.updateUser(id, {
        ...(username && { username }),
        ...(email && { email }),
        ...(password && { password }),
        ...(role && { role: role as Role }),
        ...(department && { department }),
        ...(isActive !== undefined && { isActive }),
        ...(name && { name }),
        ...(avatarUrl !== undefined && { avatarUrl }),
        ...(isSuper !== undefined && { isSuperAdmin: isSuper }),
      });
      if (!result.success || !result.user) {
        return res.status(400).json({ success: false, error: result.error });
      }
      const sanitizedUser = UserStorageManager.sanitizeUser(result.user);
      erpStore.addAuditLog({
        action: 'USER_UPDATED',
        entity: 'UserManagement',
        entityId: id,
        performedBy: requester.name,
        userRole: requester.role,
        details: `Updated attributes for user @${result.user.username} (${result.user.name})`,
      });
      erpStore.broadcast({
        type: 'USER_PROFILE_UPDATED',
        user: sanitizedUser,
        updatedBy: requester.name,
        timestamp: new Date().toISOString(),
      });
      return res.json({ success: true, user: sanitizedUser });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.delete('/api/auth/users', requireAdmin, (req: Request, res: Response) => {
    try {
      const requester = (req as AuthRequest).user!;
      const id = req.query.id as string;
      if (!id) {
        return res.status(400).json({ success: false, error: 'User ID is required.' });
      }
      const result = UserStorageManager.deleteUser(id);
      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
      erpStore.addAuditLog({
        action: 'USER_DELETED',
        entity: 'UserManagement',
        entityId: id,
        performedBy: requester.name,
        userRole: requester.role,
        details: `Deleted user ${id}`,
      });
      return res.json({ success: true, message: 'User deleted successfully.' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 3a. Roles & Permissions Matrix
  server.get('/api/auth/roles', authenticateToken, (_req: Request, res: Response) => {
    return res.json({
      success: true,
      roles: RoleStorageManager.getRoles(),
    });
  });

  server.post('/api/auth/roles', requireAdmin, (req: Request, res: Response) => {
    try {
      const requester = (req as AuthRequest).user;
      const result = RoleStorageManager.saveRole(req.body);
      if (!result.success || !result.role) {
        return res.status(400).json({ success: false, error: result.error });
      }
      erpStore.addAuditLog({
        action: 'ROLE_UPSERTED',
        entity: 'RBAC',
        entityId: result.role.id,
        performedBy: requester?.name || 'Super Administrator',
        userRole: requester?.role || 'Super Admin',
        userId: requester?.id,
        details: `Saved role "${result.role.name}" with permissions matrix`,
      });
      return res.json({ success: true, role: result.role });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.delete('/api/auth/roles', requireAdmin, (req: Request, res: Response) => {
    try {
      const requester = (req as AuthRequest).user;
      const id = req.query.id as string;
      if (!id) {
        return res.status(400).json({ success: false, error: 'Role ID is required' });
      }
      const result = RoleStorageManager.deleteRole(id);
      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
      erpStore.addAuditLog({
        action: 'ROLE_DELETED',
        entity: 'RBAC',
        entityId: id,
        performedBy: requester?.name || 'Super Administrator',
        userRole: requester?.role || 'Super Admin',
        userId: requester?.id,
        details: `Deleted role ${id}`,
      });
      return res.json({ success: true, message: 'Role deleted successfully.' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 3b. Auth: User Profile Update
  const profileUpdateHandler = (req: AuthRequest, res: Response) => {
    try {
      const requester = req.user!;
      const {
        id,
        username,
        name,
        email,
        phone,
        designation,
        department,
        employeeId,
        factoryUnit,
        workShift,
        emergencyContact,
        timezone,
        language,
        bio,
        avatarUrl,
      } = req.body;
      const targetId = id || requester.id;
      if (targetId !== requester.id && !isAdminRole(requester.role) && !requester.isSuperAdmin) {
        return res.status(403).json({ success: false, error: 'Forbidden: You can only update your own profile.' });
      }
      if (username !== undefined) {
        const cleanU = String(username).trim().toLowerCase();
        if (cleanU.length < 3 || !/^[a-z0-9._-]+$/.test(cleanU)) {
          return res.status(400).json({
            success: false,
            error: 'Username must be at least 3 characters and contain only letters, numbers, dots, underscores, or hyphens.',
          });
        }
      }
      const updates: Record<string, any> = {
        profileUpdatedAt: new Date().toISOString(),
      };
      if (username !== undefined) updates.username = String(username).trim().toLowerCase();
      if (name !== undefined) updates.name = name;
      if (email !== undefined) updates.email = email;
      if (phone !== undefined) updates.phone = phone;
      if (designation !== undefined) updates.designation = designation;
      if (department !== undefined) updates.department = department;
      if (employeeId !== undefined) updates.employeeId = employeeId;
      if (factoryUnit !== undefined) updates.factoryUnit = factoryUnit;
      if (workShift !== undefined) updates.workShift = workShift;
      if (emergencyContact !== undefined) updates.emergencyContact = emergencyContact;
      if (timezone !== undefined) updates.timezone = timezone;
      if (language !== undefined) updates.language = language;
      if (bio !== undefined) updates.bio = bio;
      if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;

      const updateRes = UserStorageManager.updateUser(targetId, updates);
      if (!updateRes.success || !updateRes.user) {
        return res.status(updateRes.error === 'User not found.' ? 404 : 400).json({
          success: false,
          error: updateRes.error || 'User not found.',
        });
      }

      const sanitizedUser = UserStorageManager.sanitizeUser(updateRes.user);

      erpStore.addAuditLog({
        action: 'PROFILE_UPDATED',
        entity: 'UserProfile',
        entityId: targetId,
        performedBy: requester.name,
        userRole: requester.role,
        details: `Profile updated for @${updateRes.user.username} (${updateRes.user.name})`,
      });
      erpStore.broadcast({
        type: 'USER_PROFILE_UPDATED',
        user: sanitizedUser,
        updatedBy: requester.name,
        timestamp: new Date().toISOString(),
      });
      return res.json({
        success: true,
        message: 'Profile updated successfully!',
        user: sanitizedUser,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  server.patch('/api/auth/profile', authenticateToken, profileUpdateHandler);
  server.post('/api/auth/profile', authenticateToken, profileUpdateHandler);

  // 3c. Auth: Change Password
  server.post('/api/auth/change-password', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      const requester = req.user!;
      const { userId, currentPassword, newPassword } = req.body;
      const targetUserId = userId || requester.id;
      if (targetUserId !== requester.id && !isAdminRole(requester.role) && !requester.isSuperAdmin) {
        return res.status(403).json({ success: false, error: 'Forbidden: You can only change your own password.' });
      }
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ success: false, error: 'All password fields are required' });
      }
      const passCheck = validatePasswordComplexity(newPassword);
      if (!passCheck.valid) {
        return res.status(400).json({ success: false, error: passCheck.error });
      }
      const user = UserStorageManager.findById(targetUserId);
      if (!user) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      if (!UserStorageManager.verifyPassword(currentPassword, user.password)) {
        return res.status(400).json({ success: false, error: 'Current password incorrect' });
      }
      const updateRes = UserStorageManager.updateUser(targetUserId, { password: newPassword });
      if (!updateRes.success) {
        return res.status(400).json({ success: false, error: updateRes.error || 'Failed to update password' });
      }
      erpStore.addAuditLog({
        action: 'PASSWORD_CHANGED',
        entity: 'UserSecurity',
        entityId: targetUserId,
        performedBy: requester.name,
        userRole: requester.role,
        details: `Password changed for user ${user.name}`,
      });
      return res.json({ success: true, message: 'Password changed successfully' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 3d. Active Sessions & TOTP 2FA Endpoints (Super Admin)
  server.get('/api/auth/sessions', requireAdmin, (req: Request, res: Response) => {
    const jti = (req as AuthRequest).jti;
    const sessions = getActiveSessions().map((s) => ({
      ...s,
      isCurrent: Boolean(jti && s.id === jti),
    }));
    return res.json({ success: true, sessions });
  });

  server.delete('/api/auth/sessions', requireAdmin, (req: Request, res: Response) => {
    const id = String(req.query.id || '');
    const jti = (req as AuthRequest).jti;
    if (!id) {
      return res.status(400).json({ success: false, error: 'Session ID is required.' });
    }
    if (jti && id === jti) {
      return res.status(400).json({
        success: false,
        error: 'Cannot revoke your currently active session from here; use Logout instead.',
      });
    }
    const revoked = revokeSessionById(id);
    if (!revoked) {
      return res.status(404).json({ success: false, error: 'Session not found.' });
    }
    erpStore.addAuditLog({
      action: 'SESSION_REVOKED',
      entity: 'UserSecurity',
      entityId: id,
      performedBy: (req as AuthRequest).user!.name,
      userRole: (req as AuthRequest).user!.role,
      details: `Revoked active terminal session ${id}`,
    });
    return res.json({ success: true, id });
  });

  server.get('/api/auth/totp', requireAdmin, async (req: Request, res: Response) => {
    try {
      const user = (req as AuthRequest).user!;
      const secret = getOrCreateTotpSecret();
      const policy = getSecurityPolicy();
      const otpauthUri = buildOtpAuthUri(user.email || user.username || 'admin', 'Garments QMS ERP', secret);
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 180, margin: 1 });
      return res.json({
        success: true,
        secret,
        otpauthUri,
        qrDataUrl,
        is2FaEnabled: Boolean(policy.is2FaEnabled),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.post('/api/auth/totp', requireAdmin, (req: Request, res: Response) => {
    try {
      const code = String(req.body?.code || '').trim();
      if (!verifyConfiguredTotp(code)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid 6-digit authenticator code. Please check your device clock and try again.',
        });
      }
      const user = (req as AuthRequest).user!;
      const current = getSecurityPolicy();
      const updated = { ...current, is2FaEnabled: true, updatedAt: new Date().toISOString() };
      erpStore.saveModuleData('security_settings', updated, user);
      return res.json({ success: true, is2FaEnabled: true, policy: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 4. Inventory: Get all items (RBAC enforced)
  server.get('/api/inventory', authenticateToken, (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (
      !hasModulePermissionForUser(user, 'inventory', 'view') &&
      !hasModulePermissionForUser(user, 'dashboard', 'view') &&
      !hasModulePermissionForUser(user, 'report_analysis', 'view')
    ) {
      return res.status(403).json({ success: false, error: `RBAC Forbidden: Role '${user.role}' cannot view inventory.` });
    }
    const items = scopeRecordsForBuyerRep(user, erpStore.getInventory());
    return res.json({ success: true, items });
  });

  // 4b. Inventory: Inward / Add new item (Live Role Matrix RBAC)
  server.post(
    '/api/inventory',
    authenticateToken,
    (req: AuthRequest, res: Response) => {
      try {
        if (!hasModulePermissionForUser(req.user!, 'inventory', ['create', 'edit'])) {
          return res.status(403).json({ error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'create' permission for inventory.` });
        }
        const created = erpStore.addInventoryItem(req.body, req.user!);
        return res.status(201).json({ success: true, item: created });
      } catch (err: any) {
        return res.status(400).json({ error: err.message });
      }
    }
  );

  // 5. Inventory: Update item (Live Role Matrix RBAC)
  const updateInventoryHandler = (req: AuthRequest, res: Response) => {
    try {
      if (!hasModulePermissionForUser(req.user!, 'inventory', ['edit', 'approve'])) {
        return res.status(403).json({ error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'edit' permission for inventory.` });
      }
      const id = (req.params.id as string) || req.body.id;
      if (!id) {
        return res.status(400).json({ error: 'Item id is required' });
      }
      const { id: _ignored, ...updates } = req.body;
      const user = req.user!;
      const updated = erpStore.updateInventoryItem(id, updates, user);
      return res.json({ success: true, item: updated });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  };

  server.put(
    '/api/inventory/:id',
    authenticateToken,
    updateInventoryHandler
  );
  server.put(
    '/api/inventory',
    authenticateToken,
    updateInventoryHandler
  );

  server.delete(
    '/api/inventory/:id',
    authenticateToken,
    (req: AuthRequest, res: Response) => {
      try {
        if (!hasModulePermissionForUser(req.user!, 'inventory', 'delete')) {
          return res.status(403).json({ error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'delete' permission for inventory.` });
        }
        const id = req.params.id as string;
        if (!id) {
          return res.status(400).json({ error: 'Item id is required' });
        }
        const deleted = erpStore.deleteInventoryItem(id, req.user!);
        return res.json({ success: true, deleted, id });
      } catch (err: any) {
        return res.status(400).json({ error: err.message });
      }
    }
  );

  // 6. Inventory: Batch Grade Update (Live Role Matrix RBAC: approve/edit)
  const batchGradeHandler = (req: AuthRequest, res: Response) => {
    try {
      if (!hasModulePermissionForUser(req.user!, 'inventory', ['approve', 'edit'])) {
        return res.status(403).json({ error: `RBAC Forbidden: Role '${req.user!.role}' cannot batch-approve inventory grades.` });
      }
      const { ids, grade } = req.body;
      if (!ids || !Array.isArray(ids) || !grade) {
        return res.status(400).json({ error: 'ids array and grade are required' });
      }
      const updated = erpStore.batchUpdateGrade(ids, grade, req.user!);
      return res.json({ success: true, updatedCount: updated.length, items: updated });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  };

  server.post(
    '/api/inventory/batch-grade',
    authenticateToken,
    batchGradeHandler
  );
  server.post(
    '/api/inventory/batch',
    authenticateToken,
    batchGradeHandler
  );

  // 7. QMS: Get all Inspections (RBAC + Buyer-Rep scoped)
  server.get('/api/qms/inspections', authenticateToken, (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (
      !hasModulePermissionForUser(user, 'inspections', 'view') &&
      !hasModulePermissionForUser(user, 'dashboard', 'view') &&
      !hasModulePermissionForUser(user, 'report_analysis', 'view')
    ) {
      return res.status(403).json({ success: false, error: `RBAC Forbidden: Role '${user.role}' cannot view inspections.` });
    }
    const records = scopeRecordsForBuyerRep(user, erpStore.getInspections());
    return res.json({ success: true, records });
  });

  // 8. QMS: Add / Update / Delete Inspection (Live Role Matrix RBAC)
  server.post(
    '/api/qms/inspections',
    authenticateToken,
    (req: AuthRequest, res: Response) => {
      try {
        if (!hasModulePermissionForUser(req.user!, 'inspections', ['create', 'startInspection'])) {
          return res.status(403).json({ error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'create' permission for inspections.` });
        }
        const newRecord = erpStore.addInspection(req.body, req.user!);
        return res.status(201).json({ success: true, record: newRecord });
      } catch (err: any) {
        return res.status(400).json({ error: err.message });
      }
    }
  );

  server.put(
    '/api/qms/inspections',
    authenticateToken,
    (req: AuthRequest, res: Response) => {
      try {
        if (!hasModulePermissionForUser(req.user!, 'inspections', ['edit', 'create'])) {
          return res.status(403).json({ success: false, error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'edit' permission for inspections.` });
        }
        const { id, ...updates } = req.body;
        if (!id) {
          return res.status(400).json({ success: false, error: 'Inspection record id is required' });
        }
        const updated = erpStore.updateInspection(id, updates, req.user!);
        if (!updated) {
          return res.status(404).json({ success: false, error: 'Inspection record not found' });
        }
        return res.json({ success: true, record: updated });
      } catch (err: any) {
        return res.status(400).json({ success: false, error: err.message });
      }
    }
  );

  server.delete(
    '/api/qms/inspections',
    authenticateToken,
    (req: AuthRequest, res: Response) => {
      try {
        if (!hasModulePermissionForUser(req.user!, 'inspections', 'delete')) {
          return res.status(403).json({ success: false, error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'delete' permission for inspections.` });
        }
        const id = (req.query.id as string) || req.body?.id;
        if (!id) {
          return res.status(400).json({ success: false, error: 'Inspection record id is required' });
        }
        const deleted = erpStore.deleteInspection(id, req.user!);
        if (!deleted) {
          return res.status(404).json({ success: false, error: 'Inspection record not found' });
        }
        return res.json({ success: true, deletedId: id });
      } catch (err: any) {
        return res.status(400).json({ success: false, error: err.message });
      }
    }
  );

  // 9. Dashboard stats
  server.get('/api/dashboard/stats', authenticateToken, (_req: Request, res: Response) => {
    return res.json(erpStore.getDashboardStats());
  });

  // 10. Real-time WebSocket status info
  server.get('/api/ws-info', authenticateToken, (_req: Request, res: Response) => {
    return res.json({
      wsPath: '/ws',
      activeClients: clients.size,
      supportedEvents: ['STOCK_UPDATED', 'BATCH_GRADE_CHANGED', 'INSPECTION_RECORDED', 'WAREHOUSE_ACTIVITY'],
    });
  });

  // 11. Central Host Network & System Telemetry Information (Scoped by Settings RBAC)
  server.get('/api/host-info', authenticateToken, async (req: AuthRequest, res: Response) => {
    if (!hasModulePermissionForUser(req.user!, 'settings', 'view')) {
      return res.json({
        success: true,
        databaseEngine: erpStore.isMysqlActive()
          ? 'MySQL Server 8.0+ (Host PC Database)'
          : 'Local JSON File (Offline Fallback)',
        isMysqlConnected: erpStore.isMysqlActive(),
        restricted: true,
      });
    }
    const startTime = Date.now();
    const interfaces = os.networkInterfaces();
    const lanIps: string[] = [];
    const allAdapters: { name: string; ip: string; mac: string; type: string }[] = [];

    for (const name of Object.keys(interfaces)) {
      const list = interfaces[name];
      if (list) {
        for (const net of list) {
          if (net.family === 'IPv4' && !net.internal) {
            lanIps.push(net.address);
            allAdapters.push({
              name,
              ip: net.address,
              mac: net.mac,
              type: net.address.startsWith('192.168.') ? 'Wi-Fi / LAN' : 'Ethernet / Adapter',
            });
          }
        }
      }
    }
    const primaryLanIp = lanIps.find((ip) => ip.startsWith('192.168.')) || lanIps[0] || '127.0.0.1';

    // System Hardware Metrics
    const totalMemBytes = os.totalmem();
    const freeMemBytes = os.freemem();
    const usedMemBytes = totalMemBytes - freeMemBytes;
    const memUsagePercent = ((usedMemBytes / totalMemBytes) * 100).toFixed(1);

    const cpus = os.cpus();
    const cpuModel = cpus.length > 0 ? cpus[0].model.trim() : 'Intel / AMD Multi-Core';
    const cpuCores = cpus.length;
    const cpuSpeedMhz = cpus.length > 0 ? cpus[0].speed : 0;

    // Calculate approximate CPU load from times
    let totalIdle = 0;
    let totalTick = 0;
    for (const cpu of cpus) {
      for (const type in cpu.times) {
        totalTick += (cpu.times as any)[type];
      }
      totalIdle += cpu.times.idle;
    }
    const cpuLoadPercent = Math.min(100, Math.max(0, Math.round(((totalTick - totalIdle) / totalTick) * 100))) || 15;

    const processMem = process.memoryUsage();
    const responseTimeMs = Date.now() - startTime;

    return res.json({
      success: true,
      hostName: os.hostname(),
      platform: os.platform() === 'win32' ? 'Windows' : os.platform(),
      osRelease: os.release(),
      architecture: os.arch(),
      primaryLanIp,
      allLanIps: lanIps,
      adapters: allAdapters,
      port,
      localUrl: `http://localhost:${port}`,
      lanUrl: `http://${primaryLanIp}:${port}`,
      wsUrl: `ws://${primaryLanIp}:${port}/ws`,
      centralDataFile: erpStore.getStorageFilePath(),
      databaseEngine: erpStore.isMysqlActive() ? 'MySQL Server 8.0+ (Host PC Database)' : 'Local JSON File (Offline Fallback)',
      isMysqlConnected: erpStore.isMysqlActive(),
      mysqlPingMs: erpStore.isMysqlActive() ? 1 : null,
      systemHealth: {
        uptimeSeconds: os.uptime(),
        processUptimeSeconds: Math.floor(process.uptime()),
        totalMemoryGB: (totalMemBytes / (1024 * 1024 * 1024)).toFixed(2),
        freeMemoryGB: (freeMemBytes / (1024 * 1024 * 1024)).toFixed(2),
        usedMemoryGB: (usedMemBytes / (1024 * 1024 * 1024)).toFixed(2),
        memoryUsagePercent: parseFloat(memUsagePercent),
        cpuModel,
        cpuCores,
        cpuSpeedMhz,
        cpuLoadPercent,
        nodeProcessMemoryMB: (processMem.heapUsed / (1024 * 1024)).toFixed(1),
        heapTotalMB: (processMem.heapTotal / (1024 * 1024)).toFixed(1),
        rssMemoryMB: (processMem.rss / (1024 * 1024)).toFixed(1),
        nodeVersion: process.version,
        pid: process.pid,
        activeWsClients: clients.size,
        responseTimeMs,
      },
      stats: erpStore.getDashboardStats(),
    });
  });

  // 12. Module Store Persistence (Unified Live Role Matrix RBAC + Buyer-Rep Isolation)
  server.get('/api/modules/:key', authenticateToken, (req: AuthRequest, res: Response) => {
    const key = req.params.key as string;
    const user = req.user!;
    const readCheck = checkModuleReadAccess(user, key);
    if (!readCheck.allowed) {
      return res.status(readCheck.status).json({ success: false, error: readCheck.error });
    }
    const defaultFallback =
      key === 'inventory_receive_records' || key === 'inventory_issue_records' ? [] : null;
    const rawData = erpStore.getModuleData(key, defaultFallback);
    const data = formatModuleReadDataForUser(user, key, rawData);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json({
      success: true,
      moduleKey: key,
      data,
      isZeroState: erpStore.isZeroState(),
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  });

  const authorizeExpressModuleWrite = (
    req: AuthRequest,
    res: Response,
    key: string,
    requiredActions: RbacPermissionAction[] = ['create', 'edit']
  ): UserSession | null => {
    const user = req.user!;
    if (!req.isVerified) {
      res.status(401).json({ success: false, error: 'Unauthorized: Verified session required.' });
      return null;
    }
    const writeCheck = checkModuleWriteAccess(user, key, requiredActions);
    if (!writeCheck.allowed) {
      res.status(writeCheck.status).json({ success: false, error: writeCheck.error });
      return null;
    }
    return user;
  };

  server.post('/api/modules/:key', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      const key = req.params.key as string;
      const body = req.body;
      const isDelta = Boolean(body && (body.action === 'DELTA' || Array.isArray(body.upserts) || Array.isArray(body.deletes)));
      const hasDeletes = isDelta && Array.isArray(body.deletes) && body.deletes.length > 0;
      const hasUpserts = !isDelta || (Array.isArray(body.upserts) && body.upserts.length > 0);
      const user = authorizeExpressModuleWrite(
        req,
        res,
        key,
        hasDeletes && !hasUpserts ? ['delete'] : ['create', 'edit', 'approve', 'review']
      );
      if (!user) return;
      if (hasDeletes && hasUpserts) {
        if (!authorizeExpressModuleWrite(req, res, key, ['delete'])) return;
      }

      if (isDelta) {
        const saved = erpStore.applyModuleDelta(
          key,
          { upserts: body.upserts, deletes: body.deletes },
          user
        );
        return res.json({
          success: true,
          moduleKey: key,
          mode: 'DELTA',
          data: saved,
          isMysqlConnected: erpStore.isMysqlActive(),
        });
      }
      const payload = body.data !== undefined ? body.data : body;
      const saved = erpStore.saveModuleData(key, payload, user);
      return res.json({
        success: true,
        moduleKey: key,
        data: saved,
        isMysqlConnected: erpStore.isMysqlActive(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  });

  server.patch('/api/modules/:key', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      const key = req.params.key as string;
      const user = authorizeExpressModuleWrite(req, res, key);
      if (!user) return;
      const body = req.body || {};
      const upserts = body.item
        ? [body.item]
        : Array.isArray(body.items)
          ? body.items
          : Array.isArray(body)
            ? body
            : [body];
      const saved = erpStore.applyModuleDelta(key, { upserts }, user);
      return res.json({
        success: true,
        moduleKey: key,
        mode: 'DELTA',
        data: saved,
        isMysqlConnected: erpStore.isMysqlActive(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  });

  server.delete('/api/modules/:key', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      const key = req.params.key as string;
      const user = authorizeExpressModuleWrite(req, res, key, ['delete']);
      if (!user) return;
      const queryId = req.query.id ? String(req.query.id) : '';
      const bodyIds = Array.isArray(req.body?.ids)
        ? req.body.ids.map((v: any) => String(v))
        : req.body?.id
          ? [String(req.body.id)]
          : [];
      const deletes = [...(queryId ? [queryId] : []), ...bodyIds].filter(Boolean);
      if (deletes.length === 0) {
        return res.status(400).json({ success: false, error: 'Record id or ids required for deletion.' });
      }
      const saved = erpStore.applyModuleDelta(key, { deletes }, user);
      return res.json({
        success: true,
        moduleKey: key,
        mode: 'DELTA',
        data: saved,
        isMysqlConnected: erpStore.isMysqlActive(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  });

  // 13. Database: Status & Telemetry (Super Admin only)
  server.get('/api/database/status', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const isConnected = await mysqlManager.checkConnection();
      const telemetry = mysqlManager.getTelemetry();
      const tableStats = isConnected ? await mysqlManager.getTableStatistics() : [];
      const dashboardStats = erpStore.getDashboardStats();

      return res.json({
        success: true,
        isConnected,
        databaseEngine: isConnected ? 'MySQL 8.0+ (Host PC Relational DB)' : 'Local JSON Disk (Offline Fallback)',
        telemetry,
        tables: tableStats,
        stats: dashboardStats,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 14. Database: Test Connection (Super Admin only)
  server.post('/api/database/test-connection', requireAdmin, async (req: Request, res: Response) => {
    try {
      const { host = 'localhost', port = 3306, user = 'root', password = '', database = 'garments_erp' } = req.body;
      const result = await mysqlManager.testCustomConnection({
        host: String(host).trim(),
        port: Number(port) || 3306,
        user: String(user).trim(),
        password: password || '',
        database: String(database).trim(),
      });

      if (result.success) {
        return res.json({
          success: true,
          message: `Successfully connected to MySQL! Response time: ${result.latencyMs}ms. Version: ${result.serverVersion}`,
          latencyMs: result.latencyMs,
          serverVersion: result.serverVersion,
        });
      } else {
        return res.status(400).json({ success: false, error: result.error });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 15. Database: 1-Click Setup & Migration (Super Admin only)
  server.post('/api/database/setup', requireAdmin, async (req: Request, res: Response) => {
    try {
      const { host = 'localhost', port = 3306, user = 'root', password = '', database = 'garments_erp' } = req.body;
      const trimmedHost = String(host).trim();
      const numericPort = Number(port) || 3306;
      const trimmedUser = String(user).trim();
      const safePass = password || '';
      const trimmedDb = String(database).trim() || 'garments_erp';

      const testResult = await mysqlManager.testCustomConnection({
        host: trimmedHost,
        port: numericPort,
        user: trimmedUser,
        password: safePass,
        database: trimmedDb,
      });

      if (!testResult.success) {
        return res.status(400).json({ success: false, error: testResult.error || 'Connection failed' });
      }

      // Persist to .env.local
      const envPath = path.join(process.cwd(), '.env.local');
      let envContent = '';
      if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf-8');
      }

      const encodedUser = encodeURIComponent(trimmedUser);
      const encodedPass = encodeURIComponent(safePass);
      const dbUrl = `mysql://${encodedUser}:${encodedPass}@${trimmedHost}:${numericPort}/${trimmedDb}`;

      const envLines = envContent.split(/\r?\n/);
      const keysToUpdate: Record<string, string> = {
        DATABASE_URL: `"${dbUrl}"`,
        MYSQL_HOST: `"${trimmedHost}"`,
        MYSQL_PORT: `"${numericPort}"`,
        MYSQL_USER: `"${trimmedUser}"`,
        MYSQL_PASSWORD: `"${safePass}"`,
        MYSQL_DATABASE: `"${trimmedDb}"`,
      };

      const updatedLines = envLines.filter(
        (line) => !Object.keys(keysToUpdate).some((k) => line.trim().startsWith(`${k}=`))
      );

      for (const [k, v] of Object.entries(keysToUpdate)) {
        updatedLines.push(`${k}=${v}`);
      }

      fs.writeFileSync(envPath, updatedLines.join('\n'), 'utf-8');

      // Update pool and schema
      await mysqlManager.updateConfig({
        host: trimmedHost,
        port: numericPort,
        user: trimmedUser,
        password: safePass,
        database: trimmedDb,
      });

      await mysqlManager.initializeSchema();
      await erpStore.initMysqlSync();
      const tableStats = await mysqlManager.getTableStatistics();

      return res.json({
        success: true,
        message: `MySQL Enterprise Database setup complete! Database "${trimmedDb}" is online and synchronized.`,
        tables: tableStats,
        telemetry: mysqlManager.getTelemetry(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 16. Database: Full Re-Migration (Super Admin only)
  server.post('/api/database/migrate', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const isConnected = await mysqlManager.checkConnection();
      if (!isConnected) {
        return res.status(400).json({
          success: false,
          error: 'MySQL Server is not connected. Please verify connection credentials.',
        });
      }

      await mysqlManager.initializeSchema();
      await erpStore.initMysqlSync();
      const tableStats = await mysqlManager.getTableStatistics();

      return res.json({
        success: true,
        message: 'Full ERP database migration succeeded! All tables verified and synchronized in MySQL.',
        tables: tableStats,
        telemetry: mysqlManager.getTelemetry(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 17. Buyer Orders: GET / POST / DELETE (Live Role Matrix RBAC + Buyer-Rep Isolation)
  server.get('/api/buyer-orders', authenticateToken, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      if (erpStore.isZeroState()) {
        return res.json({
          success: true,
          orders: [],
          isMysqlConnected: mysqlManager.getConnectedStatus(),
          count: 0,
        });
      }
      let orders = mysqlManager.getConnectedStatus() ? await mysqlManager.loadBuyerOrders() : [];
      if (!orders || orders.length === 0) {
        orders = erpStore.getBuyerOrders();
      }
      const scopedOrders = scopeRecordsForBuyerRep(user, orders);
      return res.json({
        success: true,
        orders: scopedOrders,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
        count: scopedOrders.length,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.post('/api/buyer-orders', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      if (!hasModulePermissionForUser(req.user!, 'buyer_order', ['create', 'edit'])) {
        return res.status(403).json({
          success: false,
          error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'create/edit' permission for Buyer Orders.`,
        });
      }
      const body = req.body || {};

      // Batch Bulk Import Mode: { orders: BuyerOrder[], duplicateMode?: 'skip' | 'update' }
      if (Array.isArray(body.orders)) {
        if (body.orders.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'At least one valid purchase order is required for bulk import.',
          });
        }
        if (body.orders.length > 2000) {
          return res.status(400).json({
            success: false,
            error: 'Maximum 2,000 POs per batch upload.',
          });
        }
        const duplicateMode: 'skip' | 'update' =
          body.duplicateMode === 'update' ? 'update' : 'skip';
        const result = erpStore.upsertBuyerOrdersBatch(body.orders, req.user, duplicateMode);
        return res.json({
          success: true,
          ...result,
          isMysqlConnected: mysqlManager.getConnectedStatus(),
        });
      }

      const orderData = body.order || body;
      const saved = erpStore.upsertBuyerOrder(orderData, req.user);
      return res.json({
        success: true,
        order: saved,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  });

  server.delete('/api/buyer-orders', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      if (!hasModulePermissionForUser(req.user!, 'buyer_order', 'delete')) {
        return res.status(403).json({
          success: false,
          error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'delete' permission for Buyer Orders.`,
        });
      }
      const id = String(req.query.id || '');
      if (!id) return res.status(400).json({ success: false, error: 'Order ID is required' });
      const deleted = erpStore.deleteBuyerOrder(id, req.user);
      return res.json({ success: deleted });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 18. Production Records: GET / POST / DELETE (Live Role Matrix RBAC + Buyer-Rep Scoped)
  server.get('/api/production-records', authenticateToken, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      if (
        !hasModulePermissionForUser(user, 'production', 'view') &&
        !hasModulePermissionForUser(user, 'dashboard', 'view') &&
        !hasModulePermissionForUser(user, 'report_analysis', 'view')
      ) {
        return res.status(403).json({
          success: false,
          error: `RBAC Forbidden: Role '${user.role}' cannot view production records.`,
        });
      }
      if (erpStore.isZeroState()) {
        return res.json({
          success: true,
          records: [],
          isMysqlConnected: mysqlManager.getConnectedStatus(),
          count: 0,
        });
      }
      let records = mysqlManager.getConnectedStatus() ? await mysqlManager.loadProductionRecords() : [];
      if (!records || records.length === 0) {
        records = erpStore.getProductionRecords();
      }
      const scopedRecords = scopeRecordsForBuyerRep(user, records);
      return res.json({
        success: true,
        records: scopedRecords,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
        count: scopedRecords.length,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.post('/api/production-records', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      if (!hasModulePermissionForUser(req.user!, 'production', ['create', 'edit', 'review', 'approve'])) {
        return res.status(403).json({
          success: false,
          error: `RBAC Forbidden: Role '${req.user!.role}' cannot modify production records.`,
        });
      }
      const recordData = req.body.record || req.body;
      const saved = erpStore.upsertProductionRecord(recordData, req.user);
      return res.json({
        success: true,
        record: saved,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  });

  server.delete('/api/production-records', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      if (!hasModulePermissionForUser(req.user!, 'production', 'delete')) {
        return res.status(403).json({
          success: false,
          error: `RBAC Forbidden: Role '${req.user!.role}' lacks 'delete' permission for production records.`,
        });
      }
      const id = String(req.query.id || '');
      if (!id) return res.status(400).json({ success: false, error: 'Record ID is required' });
      const deleted = erpStore.deleteProductionRecord(id, req.user);
      return res.json({ success: deleted, id, isMysqlConnected: mysqlManager.getConnectedStatus() });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 19. Universal Audit Logs: GET / POST
  server.get('/api/audit-logs', authenticateToken, async (req: Request, res: Response) => {
    try {
      const entity = req.query.entity ? String(req.query.entity) : null;
      const entityId = req.query.entityId ? String(req.query.entityId) : null;
      const entityCode = req.query.entityCode ? String(req.query.entityCode) : null;
      const search = req.query.search ? String(req.query.search).toLowerCase() : null;
      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 200;

      const mysqlLogs = mysqlManager.getConnectedStatus() ? await mysqlManager.loadAuditLogs() : [];
      const storeLogs = erpStore.getAuditLogs();

      const mergedMap = new Map<string, AuditLog>();
      for (const l of mysqlLogs) {
        mergedMap.set(l.id, l);
      }
      for (const l of storeLogs) {
        const existing = mergedMap.get(l.id);
        if (!existing || (!existing.changes?.length && l.changes?.length)) {
          mergedMap.set(l.id, l);
        }
      }

      let logs = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      if (entity) {
        const targetNorm = normalizeEntityName(entity);
        logs = logs.filter((l) => normalizeEntityName(l.entity) === targetNorm);
      }
      if (entityId || entityCode) {
        const idLower = (entityId || '').toLowerCase();
        const codeLower = (entityCode || '').toLowerCase();
        logs = logs.filter((l) => {
          const lId = (l.entityId || '').toLowerCase();
          const lCode = (l.entityCode || '').toLowerCase();
          return (
            (idLower && (lId === idLower || lCode === idLower)) ||
            (codeLower && (lId === codeLower || lCode === codeLower))
          );
        });
      }
      if (search) {
        logs = logs.filter(
          (l) =>
            l.action.toLowerCase().includes(search) ||
            l.entity.toLowerCase().includes(search) ||
            l.performedBy.toLowerCase().includes(search) ||
            (l.entityCode && l.entityCode.toLowerCase().includes(search)) ||
            (l.moduleName && l.moduleName.toLowerCase().includes(search)) ||
            (l.details && l.details.toLowerCase().includes(search))
        );
      }

      return res.json({
        success: true,
        logs: logs.slice(0, limit),
        count: logs.length,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.post('/api/audit-logs', authenticateToken, (req: AuthRequest, res: Response) => {
    try {
      const logData = req.body.log || req.body;
      const saved = erpStore.addAuditLog({
        id: logData.id,
        timestamp: logData.timestamp,
        action: logData.action || 'UPDATE',
        entity: logData.entity || 'GeneralEntity',
        entityId: logData.entityId || 'general',
        entityCode: logData.entityCode || logData.entityId,
        moduleName: logData.moduleName,
        performedBy: logData.performedBy || req.user!.name,
        userRole: logData.userRole || req.user!.role,
        userId: logData.userId || req.user!.id,
        userAvatar: logData.userAvatar,
        details: logData.details || 'Operation registered.',
        changes: logData.changes,
        metadata: logData.metadata,
      });

      return res.json({
        success: true,
        log: saved,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  });

  // 20. Centralized Attachments & Media (RBAC + Disk Hydration + 20MB Cap + Safe Inline Headers)
  const publicBrandingEntities = new Set(['COMPANY_LOGO', 'BRAND_LOGO', 'USER_PROFILE', 'PDF_HEADER']);

  server.get('/api/attachments', authenticateToken, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      const isAdmin = Boolean(user.isSuperAdmin || isAdminRole(user.role));
      const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
      const entityId = req.query.entityId ? String(req.query.entityId) : undefined;
      const moduleKey = req.query.moduleKey ? String(req.query.moduleKey) : undefined;
      const includeData = req.query.includeData === 'true';

      if (!isAdmin && moduleKey) {
        const rbacMod = resolveRbacModuleId(moduleKey);
        if (ALL_MODULE_IDS.includes(rbacMod) && !hasModulePermissionForUser(user, rbacMod, 'view')) {
          return res.status(403).json({
            success: false,
            error: `RBAC Forbidden: Role "${user.role}" cannot view attachments for "${rbacMod}".`,
          });
        }
      }

      let items = mysqlManager.getConnectedStatus()
        ? await mysqlManager.loadAttachments({ entityType, entityId, moduleKey, includeData })
        : [];
      if (!items || items.length === 0) {
        items = erpStore.getAttachments({ entityType, entityId, moduleKey });
      }

      if (!isAdmin) {
        items = items.filter((att) => {
          if (att.entityType && publicBrandingEntities.has(att.entityType.toUpperCase())) return true;
          if (!att.moduleKey) return true;
          const rbacMod = resolveRbacModuleId(att.moduleKey);
          return !ALL_MODULE_IDS.includes(rbacMod) || hasModulePermissionForUser(user, rbacMod, 'view');
        });
      }

      return res.json({
        success: true,
        attachments: items,
        count: items.length,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.get('/api/attachments/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      const id = req.params.id as string;
      let att = mysqlManager.getConnectedStatus()
        ? await mysqlManager.getAttachment(id)
        : erpStore.getAttachment(id);

      // Hydrate disk-offloaded blobs (__DISK_FILE__:) cleanly when MySQL holds the disk pointer
      if (att && att.fileData?.startsWith('__DISK_FILE__:')) {
        att = erpStore.getAttachment(id) || att;
      }

      if (!att) {
        return res.status(404).json({ success: false, error: 'Attachment not found' });
      }

      const entityUpper = String(att.entityType || '').toUpperCase();
      if (!publicBrandingEntities.has(entityUpper) && att.moduleKey) {
        const rbacMod = resolveRbacModuleId(att.moduleKey);
        if (ALL_MODULE_IDS.includes(rbacMod) && !hasModulePermissionForUser(user, rbacMod, 'view')) {
          return res.status(403).json({
            success: false,
            error: `RBAC Forbidden: Role "${user.role}" cannot access attachments for "${rbacMod}".`,
          });
        }
      }

      const action = req.query.action ? String(req.query.action) : null;
      if ((action === 'download' || action === 'inline') && att.fileData && att.fileData.startsWith('data:')) {
        const matches = att.fileData.match(/^data:([A-Za-z0-9.+/-]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          const contentType = matches[1];
          const buffer = Buffer.from(matches[2], 'base64');
          const headers = buildSafeAttachmentResponseHeaders(contentType, att.fileName, action);
          for (const [hk, hv] of Object.entries(headers)) {
            res.setHeader(hk, hv);
          }
          return res.send(buffer);
        }
      }

      return res.json({
        success: true,
        attachment: att,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.post('/api/attachments', authenticateToken, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      const body = req.body.attachment || req.body;
      const isSelfProfileUpload =
        String(body?.entityType || '').toUpperCase() === 'USER_PROFILE' &&
        (!body?.entityId || body.entityId === user.id);

      if (!isSelfProfileUpload && !user.isSuperAdmin && !isAdminRole(user.role)) {
        const rbacMod = body?.moduleKey ? resolveRbacModuleId(body.moduleKey) : '';
        const allowed =
          rbacMod && ALL_MODULE_IDS.includes(rbacMod)
            ? hasModulePermissionForUser(user, rbacMod, ['create', 'edit'])
            : ALL_MODULE_IDS.some((m) => hasModulePermissionForUser(user, m, ['create', 'edit']));
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: `RBAC Forbidden: Role "${user.role}" cannot upload attachments${rbacMod ? ` to "${rbacMod}"` : ''}.`,
          });
        }
      }

      if (!body.fileName || !body.fileData) {
        return res.status(400).json({ success: false, error: 'File name and file data are required.' });
      }

      const payloadCheck = validateAttachmentUploadPayload(body.fileData);
      if (!payloadCheck.valid) {
        return res.status(413).json({ success: false, error: payloadCheck.error || 'Attachment too large.' });
      }

      const saved = erpStore.upsertAttachment(
        {
          id: body.id,
          entityType: body.entityType || 'GENERAL',
          entityId: body.entityId || 'general',
          moduleKey: body.moduleKey || '',
          fileName: body.fileName,
          fileType: body.fileType || 'document',
          fileSize: body.fileSize || payloadCheck.estimatedBytes,
          mimeType: body.mimeType || body.fileType || '',
          category: body.category || 'GENERAL_ATTACHMENT',
          fileData: body.fileData,
          uploadedBy: user?.name || body.uploadedBy || 'Current User',
          notes: body.notes,
        },
        user
      );

      return res.status(201).json({
        success: true,
        attachment: saved,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  server.delete('/api/attachments/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      const id = req.params.id as string;
      const existingAtt = erpStore.getAttachment(id);
      const attModule = existingAtt?.moduleKey ? resolveRbacModuleId(existingAtt.moduleKey) : '';
      const canDeleteAtt =
        (attModule && ALL_MODULE_IDS.includes(attModule)
          ? hasModulePermissionForUser(user, attModule, ['delete', 'edit'])
          : ALL_MODULE_IDS.some((m) => hasModulePermissionForUser(user, m, 'delete'))) ||
        (existingAtt?.uploadedBy && existingAtt.uploadedBy === user.name);
      if (!canDeleteAtt) {
        return res.status(403).json({
          success: false,
          error: `RBAC Forbidden: Role "${user.role}" cannot delete this attachment.`,
        });
      }
      const deleted = erpStore.deleteAttachment(id, user);
      return res.json({ success: deleted, id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 21. Database Reset / Factory Purge - STRICTLY RESTRICTED TO SUPER ADMIN + PASSWORD VERIFIED
  server.post('/api/database/reset', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.user!;
      const superAdminPassword = typeof req.body?.superAdminPassword === 'string'
        ? req.body.superAdminPassword
        : typeof req.body?.password === 'string'
        ? req.body.password
        : '';

      const verification = UserStorageManager.verifySuperAdminPassword(superAdminPassword, user);
      if (!verification.valid) {
        return res.status(401).json({ success: false, error: verification.error || 'Invalid Super Admin password.' });
      }

      const mode = (req.body.mode || 'blank') as 'blank' | 'defaults';
      const result = await erpStore.resetDatabase(mode, user);

      if (!result.success) {
        return res.status(403).json({ success: false, error: result.message });
      }

      return res.json({
        success: result.success,
        message: result.message,
        mode,
        isMysqlConnected: erpStore.isMysqlActive(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 22. Database Restore from JSON snapshot - STRICTLY RESTRICTED TO SUPER ADMIN
  server.post('/api/database/restore', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body;
      if (!body || (!body.inventory && !body.inspections && !body.modulesData)) {
        return res.status(400).json({ success: false, error: 'Invalid backup file: Missing ERP entities.' });
      }

      const inventory = Array.isArray(body.inventory) ? body.inventory : [];
      const inspections = Array.isArray(body.inspections) ? body.inspections : [];
      const productionOrders = Array.isArray(body.productionOrders) ? body.productionOrders : [];
      const productionRecords = Array.isArray(body.productionRecords) ? body.productionRecords : [];
      const buyerOrders = Array.isArray(body.buyerOrders) ? body.buyerOrders : [];
      const auditLogs = Array.isArray(body.auditLogs) ? body.auditLogs : [];
      const attachments = Array.isArray(body.attachments) ? body.attachments : [];
      const modulesData = body.modulesData && typeof body.modulesData === 'object' ? { ...body.modulesData } : {};

      if (buyerOrders.length > 0) modulesData.buyer_orders = buyerOrders;
      if (productionRecords.length > 0) modulesData.production_records = productionRecords;

      const diskPreparedAttachments = erpStore.prepareRestoredAttachmentsForDisk(attachments);

      // Save to local storage
      const CentralStorageManager = (await import('./lib/db/central-storage')).CentralStorageManager;
      CentralStorageManager.saveCentralData({
        version: 2,
        lastSavedAt: new Date().toISOString(),
        hostSystem: 'Garments ERP Host Center (Restored)',
        inventory,
        inspections,
        productionOrders,
        auditLogs,
        modulesData,
        attachments: diskPreparedAttachments,
      });

      erpStore.loadFromDisk();

      // Commit to MySQL if connected
      if (erpStore.isMysqlActive()) {
        for (const item of inventory) await mysqlManager.upsertInventoryItem(item);
        for (const insp of inspections) await mysqlManager.insertInspection(insp);
        for (const pr of productionRecords) await mysqlManager.upsertProductionRecord(pr);
        for (const bo of buyerOrders) await mysqlManager.upsertBuyerOrder(bo);
        for (const att of attachments) await mysqlManager.upsertAttachment(att);
        for (const [key, data] of Object.entries(modulesData)) await mysqlManager.saveModuleData(key, data);
      }

      erpStore.addAuditLog({
        action: 'DATABASE_BACKUP_RESTORED',
        entity: 'SystemBackup',
        entityId: 'backup_restore',
        performedBy: req.user?.name || 'Super Administrator',
        userRole: req.user?.role || 'Super Admin',
        details: `Restored ${inventory.length} items, ${inspections.length} inspections, ${buyerOrders.length} orders, ${attachments.length} attachments, and ${Object.keys(modulesData).length} modules.`,
      });

      return res.json({
        success: true,
        message: 'Database backup successfully restored into MySQL!',
        restoredInventoryCount: inventory.length,
        restoredInspectionsCount: inspections.length,
        restoredOrdersCount: buyerOrders.length,
        restoredAttachmentsCount: attachments.length,
        restoredModulesCount: Object.keys(modulesData).length,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- First-Time ERP Setup Wizard API Endpoints ---
  server.get('/api/setup/status', async (_req: Request, res: Response) => {
    try {
      const status = await getSetupStatus();
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to read setup status' });
    }
  });

  server.post('/api/setup/complete', async (req: Request, res: Response) => {
    try {
      const verifiedResult = extractVerifiedDetailed(req);
      let requester: UserSession | null = null;
      if (verifiedResult) {
        const stored = UserStorageManager.findById(verifiedResult.user.id);
        requester = stored
          ? {
              ...verifiedResult.user,
              name: stored.name,
              email: stored.email,
              username: stored.username,
              role: stored.role,
              department: stored.department,
              isSuperAdmin: Boolean(stored.isSuperAdmin || isAdminRole(stored.role)),
            }
          : verifiedResult.user;
      }

      const result = await completeInitialSetup(
        req.body || {},
        requester,
        getExpressClientIp(req),
        req.headers['user-agent'] || null
      );

      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }

      res.cookie('erp_token', result.token, {
        httpOnly: false,
        maxAge: getJwtExpiryHours() * 60 * 60 * 1000,
        path: '/',
        sameSite: 'lax',
        secure: useHttps,
      });

      return res.json({
        success: true,
        mode: result.mode,
        token: result.token,
        user: result.user,
        setupState: result.setupState,
        generalSettings: 'generalSettings' in result ? result.generalSettings : undefined,
        pdfHeaderSettings: 'pdfHeaderSettings' in result ? result.pdfHeaderSettings : undefined,
        securitySettings: 'securitySettings' in result ? result.securitySettings : undefined,
        appearanceSettings: 'appearanceSettings' in result ? result.appearanceSettings : undefined,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to complete setup' });
    }
  });

  server.post('/api/auth/verify-super-admin', requireAdmin, (req: AuthRequest, res: Response) => {
    try {
      const password = typeof req.body?.password === 'string'
        ? req.body.password
        : typeof req.body?.superAdminPassword === 'string'
        ? req.body.superAdminPassword
        : '';

      const verification = UserStorageManager.verifySuperAdminPassword(password, req.user);
      if (!verification.valid) {
        return res.status(401).json({ success: false, error: verification.error || 'Invalid Super Admin password.' });
      }
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Verification failed' });
    }
  });

  server.post('/api/setup/reopen', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const superAdminPassword = typeof req.body?.superAdminPassword === 'string'
        ? req.body.superAdminPassword
        : typeof req.body?.password === 'string'
        ? req.body.password
        : '';

      const verification = UserStorageManager.verifySuperAdminPassword(superAdminPassword, req.user);
      if (!verification.valid) {
        return res.status(401).json({ success: false, error: verification.error || 'Invalid Super Admin password.' });
      }

      const result = await reopenSetupWizard(req.user!);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({ success: true, setupState: result.setupState });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to reopen setup wizard' });
    }
  });

  // Express 5 regex routing for Next.js App Router
  server.all(/.*/, async (req: Request, res: Response) => {
    try {
      // Use WHATWG URL API instead of deprecated legacy url.parse()
      const host = req.headers.host || 'localhost';
      const protocol = (req.headers['x-forwarded-proto'] as string) || (useHttps ? 'https' : 'http');
      const url = new URL(req.url || '/', `${protocol}://${host}`);
      const query: Record<string, string | string[]> = {};
      url.searchParams.forEach((val, key) => {
        if (query[key]) {
          if (Array.isArray(query[key])) {
            (query[key] as string[]).push(val);
          } else {
            query[key] = [query[key] as string, val];
          }
        } else {
          query[key] = val;
        }
      });
      const parsedUrl = {
        pathname: url.pathname,
        query,
        search: url.search,
        href: url.href,
        path: url.pathname + url.search,
      };
      await handle(req, res, parsedUrl as any);
    } catch (err) {
      console.error('Next.js request handling error:', err);
      if (!res.headersSent) {
        res.status(500).send('Internal Server Error');
      }
    }
  });

  process.on('uncaughtException', (err) => {
    console.error('Process Uncaught Exception:', err);
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('Process Unhandled Rejection:', reason);
  });

  httpServer.on('error', (err) => {
    console.error('HTTP Server Error:', err);
  });

  const HOST = '0.0.0.0';
  httpServer.listen(port, HOST, () => {
    const interfaces = os.networkInterfaces();
    const lanIps: string[] = [];
    for (const name of Object.keys(interfaces)) {
      const list = interfaces[name];
      if (list) {
        for (const net of list) {
          if (net.family === 'IPv4' && !net.internal) {
            lanIps.push(net.address);
          }
        }
      }
    }
    const lanIp = lanIps.find((ip) => ip.startsWith('192.168.')) || lanIps[0] || '127.0.0.1';
    const proto = useHttps ? 'https' : 'http';
    const wsProto = useHttps ? 'wss' : 'ws';
    console.log('===============================================================');
    console.log('            GARMENTS QMS ERP - CENTRAL HOST RUNNING            ');
    console.log('===============================================================');
    console.log(` > Localhost URL:      ${proto}://localhost:${port}`);
    console.log(` > Wi-Fi / LAN URL:    ${proto}://${lanIp}:${port}`);
    console.log(` > Central Host Data:  ${erpStore.getStorageFilePath()}`);
    console.log(` > WebSocket Host:     ${wsProto}://${lanIp}:${port}/ws`);
    console.log(` > Any mobile or PC on this Wi-Fi can open: ${proto}://${lanIp}:${port}`);
    console.log('===============================================================');
  });
});

