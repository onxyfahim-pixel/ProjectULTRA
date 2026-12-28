import { erpStore } from '../db/store';
import { UserStorageManager } from '../auth/user-storage';
import { isAdminRole } from '../auth/jwt';
import { signToken } from '../auth/server-auth';
import {
  DEFAULT_SECURITY_POLICY,
  SecurityPolicyConfig,
  registerLoginSession,
} from '../auth/security-policy';
import {
  DEFAULT_PDF_HEADER_SETTINGS,
  DEFAULT_PDF_SIGNATURE_SETTINGS,
  PdfHeaderSettings,
} from '../pdf/pdf-header-store';
import { UserSession } from '../types/erp';

export const SETUP_STATE_MODULE_KEY = 'erp_setup_state';
export const APPEARANCE_MODULE_KEY = 'appearance_settings';

export interface ErpSetupState {
  setupCompleted: boolean;
  mode: 'demo' | 'production' | null;
  completedAt?: string | null;
  completedBy?: string | null;
  reopenedAt?: string | null;
  reopenedBy?: string | null;
  companyName?: string | null;
  version: number;
}

export interface SetupAdminPayload {
  name: string;
  username: string;
  email: string;
  password: string;
  phone?: string;
  designation?: string;
  department?: string;
  employeeId?: string;
  factoryUnit?: string;
  avatarUrl?: string;
  timezone?: string;
  language?: string;
  bio?: string;
}

export interface SetupGeneralPayload {
  erpName?: string;
  erpTagline?: string;
  erpLogoUrl?: string;
  loginBgLightUrl?: string;
  loginBgDarkUrl?: string;
  companyLegalName?: string;
  tradeName?: string;
  companyDescription?: string;
  plantCode?: string;
  unitName?: string;
  hqAddress?: string;
  hqCity?: string;
  hqCountry?: string;
  factoryAddress?: string;
  tradeLicenseNo?: string;
  taxIdentificationNo?: string;
  vatRegistrationNo?: string;
  bgmeaRegNo?: string;
  officialEmail?: string;
  supportPhone?: string;
  websiteUrl?: string;
  timezone?: string;
  currency?: string;
  dateFormat?: string;
  fiscalYearStart?: string;
  aqlFabricInward?: string;
  aqlSewingInline?: string;
  aqlPackingFinal?: string;
  astmMaxPoints?: number;
}

export interface SetupCompletePayload {
  mode: 'demo' | 'production';
  admin?: SetupAdminPayload;
  appearance?: Record<string, any>;
  general?: SetupGeneralPayload;
  pdfHeader?: Partial<PdfHeaderSettings>;
  security?: Partial<SecurityPolicyConfig>;
}

function validateAgainstSubmittedPolicy(
  password: string,
  security?: Partial<SecurityPolicyConfig>
): { valid: boolean; error?: string } {
  const minLen = Math.max(
    4,
    Math.min(64, parseInt(String(security?.minPasswordLength ?? DEFAULT_SECURITY_POLICY.minPasswordLength), 10) || 8)
  );
  const requireNumbers =
    security?.requireNumbers !== undefined ? Boolean(security.requireNumbers) : DEFAULT_SECURITY_POLICY.requireNumbers;
  const requireSpecialChar =
    security?.requireSpecialChar !== undefined
      ? Boolean(security.requireSpecialChar)
      : DEFAULT_SECURITY_POLICY.requireSpecialChar;

  if (!password || password.length < minLen) {
    return {
      valid: false,
      error: `Super Admin password must be at least ${minLen} characters (matching your Security policy).`,
    };
  }
  if (requireNumbers && !/\d/.test(password)) {
    return {
      valid: false,
      error: 'Super Admin password must include at least one numeric digit (0-9) per your Security policy.',
    };
  }
  if (requireSpecialChar && !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)) {
    return {
      valid: false,
      error: 'Super Admin password must include at least one special character per your Security policy.',
    };
  }
  return { valid: true };
}

export async function getSetupStatus() {
  await erpStore.waitForReady();

  const state = erpStore.getModuleData<ErpSetupState | null>(SETUP_STATE_MODULE_KEY, null);
  const sysSettings = erpStore.getModuleData<Record<string, any> | null>('system_settings', null);
  const appearanceDefaults = erpStore.getModuleData<Record<string, any> | null>(APPEARANCE_MODULE_KEY, null);

  const configuredCompanyName =
    (typeof sysSettings?.companyLegalName === 'string' && sysSettings.companyLegalName.trim()) ||
    (typeof sysSettings?.tradeName === 'string' && sysSettings.tradeName.trim()) ||
    null;

  return {
    success: true,
    setupCompleted: Boolean(state?.setupCompleted),
    mode: state?.mode || null,
    completedAt: state?.completedAt || null,
    companyName: configuredCompanyName || state?.companyName || null,
    erpName: (typeof sysSettings?.erpName === 'string' && sysSettings.erpName.trim()) || null,
    erpTagline: (typeof sysSettings?.erpTagline === 'string' && sysSettings.erpTagline.trim()) || null,
    erpLogoUrl: (typeof sysSettings?.erpLogoUrl === 'string' && sysSettings.erpLogoUrl.trim()) || null,
    loginBgLightUrl:
      (typeof sysSettings?.loginBgLightUrl === 'string' && sysSettings.loginBgLightUrl.trim()) || null,
    loginBgDarkUrl:
      (typeof sysSettings?.loginBgDarkUrl === 'string' && sysSettings.loginBgDarkUrl.trim()) || null,
    appearanceDefaults: appearanceDefaults || null,
    isZeroState: erpStore.isZeroState(),
    isMysqlConnected: erpStore.isMysqlActive(),
  };
}

export async function completeInitialSetup(
  payload: SetupCompletePayload,
  requester: UserSession | null,
  clientIp?: string | null,
  userAgent?: string | null
) {
  await erpStore.waitForReady();

  const existingState = erpStore.getModuleData<ErpSetupState | null>(SETUP_STATE_MODULE_KEY, null);
  const requesterIsAdmin = Boolean(requester && (requester.isSuperAdmin || isAdminRole(requester.role)));

  if (existingState?.setupCompleted && !requesterIsAdmin) {
    return {
      ok: false as const,
      status: 403,
      error: 'ERP setup has already been completed. Sign in as Super Admin to re-run setup.',
    };
  }

  const nowIso = new Date().toISOString();

  if (payload.mode === 'demo') {
    const seededUsers = UserStorageManager.restoreDemoUsers();
    const demoAdmin = seededUsers.find((u) => u.id === 'usr_admin' || u.username === 'admin') || seededUsers[0];

    await erpStore.resetDatabase('defaults', demoAdmin);

    const setupState: ErpSetupState = {
      setupCompleted: true,
      mode: 'demo',
      completedAt: nowIso,
      completedBy: 'Demo Quick Start',
      companyName: 'Garments QMS ERP (Demo)',
      version: 1,
    };
    erpStore.saveModuleData(SETUP_STATE_MODULE_KEY, setupState, demoAdmin);

    const { token, jti } = signToken(demoAdmin);
    registerLoginSession({
      sessionId: jti,
      userId: demoAdmin.id,
      username: demoAdmin.username,
      userName: demoAdmin.name,
      role: demoAdmin.role,
      ipAddress: clientIp,
      userAgent,
    });
    UserStorageManager.touchLastActive(demoAdmin.id);

    erpStore.broadcast({
      type: 'SETUP_STATE_UPDATED',
      setupCompleted: true,
      mode: 'demo',
      timestamp: nowIso,
    });

    const sanitizedUser = {
      ...UserStorageManager.sanitizeUser(demoAdmin),
      isSuperAdmin: true,
    };

    return {
      ok: true as const,
      status: 200,
      mode: 'demo' as const,
      token,
      user: sanitizedUser,
      setupState,
    };
  }

  if (payload.mode !== 'production') {
    return {
      ok: false as const,
      status: 400,
      error: 'Invalid setup mode. Expected "demo" or "production".',
    };
  }

  const admin = payload.admin;
  if (!admin || !admin.name?.trim() || !admin.username?.trim() || !admin.email?.trim() || !admin.password) {
    return {
      ok: false as const,
      status: 400,
      error: 'Super Admin full name, username, email, and password are required.',
    };
  }

  const cleanUsername = admin.username.trim().toLowerCase();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanUsername)) {
    return {
      ok: false as const,
      status: 400,
      error: 'Username must be 3–32 characters and may only contain letters, numbers, dots, underscores, or hyphens.',
    };
  }

  const cleanEmail = admin.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false as const,
      status: 400,
      error: 'Please enter a valid Super Admin email address.',
    };
  }

  const passValidation = validateAgainstSubmittedPolicy(admin.password, payload.security);
  if (!passValidation.valid) {
    return {
      ok: false as const,
      status: 400,
      error: passValidation.error || 'Password does not meet the configured security policy.',
    };
  }

  // 1. Wipe all operational modules, MySQL tables, attachments, and audit logs to a clean 0-record state
  const resetResult = await erpStore.resetDatabase('blank');
  if (!resetResult.success) {
    return {
      ok: false as const,
      status: 500,
      error: resetResult.message || 'Failed to clear ERP database to clean state.',
    };
  }

  // 2. Initialize single fresh Super Admin account (wiping default demo accounts)
  const createdAdmin = UserStorageManager.initializeFreshSuperAdmin({
    name: admin.name,
    username: cleanUsername,
    email: cleanEmail,
    password: admin.password,
    phone: admin.phone,
    designation: admin.designation,
    department: admin.department,
    employeeId: admin.employeeId,
    factoryUnit: admin.factoryUnit || payload.general?.unitName,
    avatarUrl: admin.avatarUrl,
    timezone: admin.timezone || payload.general?.timezone,
    language: admin.language,
    bio: admin.bio,
  });

  // Reset active session history so only the fresh Super Admin session exists
  erpStore.saveModuleData('erp_active_sessions', [], createdAdmin);

  // 3. Save Appearance Settings
  const appearanceSettings =
    payload.appearance && typeof payload.appearance === 'object' ? payload.appearance : null;
  if (appearanceSettings) {
    erpStore.saveModuleData(APPEARANCE_MODULE_KEY, appearanceSettings, createdAdmin);
  }

  // 4. Build and save clean General Settings (no legacy mock company defaults)
  const gen = payload.general || {};
  const companyLegalName = (gen.companyLegalName || gen.tradeName || 'Garments QMS Enterprise').trim();
  const tradeName = (gen.tradeName || companyLegalName).trim();
  const erpName = (gen.erpName || `${tradeName} QMS ERP`).trim();

  const generalSettings = {
    erpName,
    erpTagline: (gen.erpTagline || 'Precision Quality, Production & Global Compliance Suite').trim(),
    erpLogoUrl: gen.erpLogoUrl || '',
    companyLegalName,
    tradeName,
    companyDescription: (gen.companyDescription || '').trim(),
    plantCode: (gen.plantCode || 'FAC-01').trim(),
    unitName: (gen.unitName || 'Unit 01 - Main Plant').trim(),
    hqAddress: (gen.hqAddress || '').trim(),
    hqCity: (gen.hqCity || '').trim(),
    hqCountry: (gen.hqCountry || '').trim(),
    factoryAddress: (gen.factoryAddress || gen.hqAddress || '').trim(),
    tradeLicenseNo: (gen.tradeLicenseNo || '').trim(),
    taxIdentificationNo: (gen.taxIdentificationNo || '').trim(),
    vatRegistrationNo: (gen.vatRegistrationNo || '').trim(),
    bgmeaRegNo: (gen.bgmeaRegNo || '').trim(),
    officialEmail: (gen.officialEmail || cleanEmail).trim(),
    supportPhone: (gen.supportPhone || admin.phone || '').trim(),
    websiteUrl: (gen.websiteUrl || '').trim(),
    timezone: gen.timezone || 'Asia/Dhaka (GMT+6)',
    currency: gen.currency || 'USD ($)',
    dateFormat: gen.dateFormat || 'YYYY-MM-DD',
    fiscalYearStart: gen.fiscalYearStart || 'January',
    aqlFabricInward: gen.aqlFabricInward || '1.5',
    aqlSewingInline: gen.aqlSewingInline || '2.5',
    aqlPackingFinal: gen.aqlPackingFinal || '1.5',
    astmMaxPoints: Number(gen.astmMaxPoints) > 0 ? Number(gen.astmMaxPoints) : 28,
    lastUpdatedAt: nowIso,
  };
  erpStore.saveModuleData('system_settings', generalSettings, createdAdmin);

  // 5. Build and save clean PDF Header Settings synced with General Info
  const pdf = payload.pdfHeader || {};
  const autoSync = pdf.autoSyncWithGeneral !== false;
  const cleanWebsite = generalSettings.websiteUrl
    ? generalSettings.websiteUrl.replace(/\/+$/, '')
    : '';

  const pdfHeaderSettings: PdfHeaderSettings = {
    ...DEFAULT_PDF_HEADER_SETTINGS,
    ...pdf,
    autoSyncWithGeneral: autoSync,
    companyName: autoSync ? companyLegalName : pdf.companyName || companyLegalName,
    companySubtitle: autoSync
      ? generalSettings.erpTagline
      : pdf.companySubtitle || generalSettings.erpTagline,
    logoUrl: autoSync ? generalSettings.erpLogoUrl : pdf.logoUrl ?? generalSettings.erpLogoUrl,
    showLogo:
      pdf.showLogo !== undefined
        ? Boolean(pdf.showLogo)
        : Boolean(autoSync ? generalSettings.erpLogoUrl : pdf.logoUrl),
    factoryAddress: autoSync
      ? generalSettings.factoryAddress || generalSettings.hqAddress
      : pdf.factoryAddress ?? generalSettings.factoryAddress,
    phone: autoSync ? generalSettings.supportPhone : pdf.phone ?? generalSettings.supportPhone,
    email: autoSync ? generalSettings.officialEmail : pdf.email ?? generalSettings.officialEmail,
    website: autoSync ? generalSettings.websiteUrl : pdf.website ?? generalSettings.websiteUrl,
    taxRegistrationNumber: autoSync
      ? [generalSettings.vatRegistrationNo, generalSettings.bgmeaRegNo].filter(Boolean).join(' / ')
      : pdf.taxRegistrationNumber ?? '',
    docCodePrefix: (pdf.docCodePrefix || 'QMS').trim(),
    qrCodeText:
      pdf.qrCodeText !== undefined
        ? pdf.qrCodeText
        : cleanWebsite
          ? `${cleanWebsite}/verify-qms-doc`
          : `${companyLegalName} • Verified QMS Document`,
    signatureSettings: {
      ...DEFAULT_PDF_SIGNATURE_SETTINGS,
      ...(pdf.signatureSettings || {}),
    },
    lastUpdatedAt: nowIso,
  };
  erpStore.saveModuleData('pdf_header_settings', pdfHeaderSettings, createdAdmin);

  // 6. Build and save Security Policy (2FA kept disabled at initial launch until TOTP QR is paired)
  const sec = payload.security || {};
  const securitySettings: SecurityPolicyConfig = {
    jwtExpiry: String(sec.jwtExpiry ?? DEFAULT_SECURITY_POLICY.jwtExpiry),
    inactivityTimeout: String(sec.inactivityTimeout ?? DEFAULT_SECURITY_POLICY.inactivityTimeout),
    minPasswordLength: String(
      Math.max(4, Math.min(64, parseInt(String(sec.minPasswordLength ?? '8'), 10) || 8))
    ),
    requireSpecialChar:
      sec.requireSpecialChar !== undefined
        ? Boolean(sec.requireSpecialChar)
        : DEFAULT_SECURITY_POLICY.requireSpecialChar,
    requireNumbers:
      sec.requireNumbers !== undefined ? Boolean(sec.requireNumbers) : DEFAULT_SECURITY_POLICY.requireNumbers,
    maxFailedAttempts: String(
      Math.max(2, Math.min(20, parseInt(String(sec.maxFailedAttempts ?? '5'), 10) || 5))
    ),
    is2FaEnabled: false,
    enforceIpWhitelist: Boolean(sec.enforceIpWhitelist),
    ipList:
      Array.isArray(sec.ipList) && sec.ipList.length > 0
        ? sec.ipList
        : [...DEFAULT_SECURITY_POLICY.ipList],
    updatedAt: nowIso,
  };
  erpStore.saveModuleData('security_settings', securitySettings, createdAdmin);

  // 7. Mark initial setup complete
  const setupState: ErpSetupState = {
    setupCompleted: true,
    mode: 'production',
    completedAt: nowIso,
    completedBy: createdAdmin.name,
    companyName: companyLegalName,
    version: 1,
  };
  erpStore.saveModuleData(SETUP_STATE_MODULE_KEY, setupState, createdAdmin);

  // 8. Sign immediate JWT session for the new Super Admin
  const { token, jti } = signToken(createdAdmin);
  registerLoginSession({
    sessionId: jti,
    userId: createdAdmin.id,
    username: createdAdmin.username,
    userName: createdAdmin.name,
    role: createdAdmin.role,
    ipAddress: clientIp,
    userAgent,
  });
  UserStorageManager.touchLastActive(createdAdmin.id);

  erpStore.broadcast({
    type: 'SETUP_STATE_UPDATED',
    setupCompleted: true,
    mode: 'production',
    timestamp: nowIso,
  });

  const sanitizedUser = {
    ...UserStorageManager.sanitizeUser(createdAdmin),
    isSuperAdmin: true,
  };

  return {
    ok: true as const,
    status: 200,
    mode: 'production' as const,
    token,
    user: sanitizedUser,
    setupState,
    generalSettings,
    pdfHeaderSettings,
    securitySettings,
    appearanceSettings,
  };
}

export async function reopenSetupWizard(requester: UserSession) {
  await erpStore.waitForReady();
  const isSuper = Boolean(requester && (requester.isSuperAdmin || isAdminRole(requester.role)));
  if (!isSuper) {
    return {
      ok: false as const,
      status: 403,
      error: 'Forbidden: Only Super Admin can reopen the first-time setup wizard.',
    };
  }

  const nowIso = new Date().toISOString();
  const nextState: ErpSetupState = {
    setupCompleted: false,
    mode: null,
    reopenedAt: nowIso,
    reopenedBy: requester.name,
    version: 1,
  };
  erpStore.saveModuleData(SETUP_STATE_MODULE_KEY, nextState, requester);

  erpStore.broadcast({
    type: 'SETUP_STATE_UPDATED',
    setupCompleted: false,
    mode: null,
    timestamp: nowIso,
  });

  return {
    ok: true as const,
    status: 200,
    setupState: nextState,
  };
}
