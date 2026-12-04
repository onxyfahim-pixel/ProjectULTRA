import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type FirebaseAuthMode = 'service_account' | 'web_api_key';

export interface FirebaseSyncConfig {
  enabled: boolean;
  autoSync: boolean;
  authMode: FirebaseAuthMode;
  projectId: string;
  workspaceId: string;
  clientEmail?: string;
  privateKey?: string;
  apiKey?: string;
  lastSyncedAt?: string | null;
  lastSyncDirection?: 'push' | 'pull' | 'auto' | null;
  lastSyncRecords?: number;
  lastError?: string | null;
}

export interface SanitizedFirebaseSyncConfig {
  enabled: boolean;
  autoSync: boolean;
  authMode: FirebaseAuthMode;
  projectId: string;
  workspaceId: string;
  clientEmail: string;
  hasPrivateKey: boolean;
  hasApiKey: boolean;
  isConfigured: boolean;
  fromEnv: boolean;
  lastSyncedAt: string | null;
  lastSyncDirection: 'push' | 'pull' | 'auto' | null;
  lastSyncRecords: number;
  lastError: string | null;
}

export const SYNCABLE_MODULE_KEYS = [
  'buyer_orders',
  'erp_buyers_list',
  'sub_suppliers',
  'customer_complaints',
  'inventory_receive_records',
  'inventory_issue_records',
  'incoming_qc_lots',
  'production_floors',
  'production_units',
  'production_sections',
  'production_lines',
  'production_defects',
  'production_records',
  'ppm_meetings',
  'defects_library',
  'testing_records',
  'calibration_devices',
  'kpi_metrics',
  'quality_goals',
  'audit_records',
  'audit_types',
  'audit_questions',
  'capa_records',
  'root_cause_cases',
  'risk_assessment',
  'traceability_records',
  'factory_certificates',
  'controlled_documents',
  'sop_library',
  'quality_manual_chapters',
  'procedure_library',
  'process_flow_library',
  'organogram_nodes',
  'job_descriptions',
  'training_courses',
  'training_exams',
  'training_evaluations',
  'training_annual_schedule',
  'meeting_minutes',
  'factory_events',
  'communication_notices',
  'texpedia_posts',
  'machine_master',
  'preventive_maintenance',
  'breakdown_repairs',
] as const;

const EXCLUDED_SECRET_MODULE_KEYS = new Set([
  'erp_users_list',
  'erp_active_sessions',
  'erp_totp_root_secret',
  'firebase_sync_config',
  '_is_zero_state',
  'system_zero_state',
  '_zero_reset_at',
  '_zero_reset_by',
]);

const CONFIG_FILE_PATH = path.join(process.cwd(), 'data', '.firebase-sync-config.json');

// =========================================================================
// FIRESTORE REST VALUE ENCODER / DECODER
// =========================================================================

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function toFirestoreValue(val: any): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    if (Number.isInteger(val) && Math.abs(val) <= Number.MAX_SAFE_INTEGER) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined) continue;
      fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(fv: any): any {
  if (!fv || typeof fv !== 'object') return null;
  if ('nullValue' in fv) return null;
  if ('booleanValue' in fv) return Boolean(fv.booleanValue);
  if ('integerValue' in fv) return Number(fv.integerValue);
  if ('doubleValue' in fv) return Number(fv.doubleValue);
  if ('stringValue' in fv) return String(fv.stringValue);
  if ('timestampValue' in fv) return String(fv.timestampValue);
  if ('arrayValue' in fv) {
    const vals = fv.arrayValue?.values;
    return Array.isArray(vals) ? vals.map((item: any) => fromFirestoreValue(item)) : [];
  }
  if ('mapValue' in fv) {
    const fields = fv.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function encodeDocument(payload: Record<string, any>): { fields: Record<string, FirestoreValue> } {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v === undefined) continue;
    fields[k] = toFirestoreValue(v);
  }
  return { fields };
}

function decodeDocument(doc: any): Record<string, any> | null {
  if (!doc || !doc.fields) return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

function sanitizeDocId(raw: string): string {
  return encodeURIComponent(String(raw || '').trim().replace(/\//g, '_'))
    .replace(/\./g, '%2E')
    .slice(0, 180);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

// =========================================================================
// FIREBASE FIRESTORE SYNC MANAGER
// =========================================================================

class FirebaseFirestoreSyncManager {
  private config: FirebaseSyncConfig;
  private cachedAccessToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor() {
    this.config = this.loadInitialConfig();
  }

  private loadEnvConfig(): Partial<FirebaseSyncConfig> {
    const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
    const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
    const rawKey = (process.env.FIREBASE_PRIVATE_KEY || '').trim();
    const privateKey = rawKey ? rawKey.replace(/\\n/g, '\n') : '';
    const apiKey = (process.env.FIREBASE_API_KEY || '').trim();
    const workspaceId = (process.env.FIREBASE_WORKSPACE_ID || 'main-factory').trim();
    const autoSyncEnv = process.env.FIREBASE_AUTO_SYNC;

    if (!projectId) return {};

    const authMode: FirebaseAuthMode =
      clientEmail && privateKey ? 'service_account' : 'web_api_key';

    return {
      enabled: true,
      autoSync: autoSyncEnv ? autoSyncEnv.toLowerCase() !== 'false' : true,
      authMode,
      projectId,
      workspaceId,
      clientEmail: clientEmail || undefined,
      privateKey: privateKey || undefined,
      apiKey: apiKey || undefined,
    };
  }

  private loadInitialConfig(): FirebaseSyncConfig {
    const defaults: FirebaseSyncConfig = {
      enabled: false,
      autoSync: false,
      authMode: 'service_account',
      projectId: '',
      workspaceId: 'main-factory',
      lastSyncedAt: null,
      lastSyncDirection: null,
      lastSyncRecords: 0,
      lastError: null,
    };

    try {
      if (fs.existsSync(CONFIG_FILE_PATH)) {
        const raw = fs.readFileSync(CONFIG_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...defaults, ...parsed };
        }
      }
    } catch {
      // ignore read errors on serverless environments
    }

    const envCfg = this.loadEnvConfig();
    return { ...defaults, ...envCfg };
  }

  private persistConfigToDisk(): void {
    try {
      const dir = path.dirname(CONFIG_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(this.config, null, 2), 'utf8');
    } catch {
      // Netlify / read-only serverless filesystems will gracefully keep config in memory
    }
  }

  public isConfigured(cfg: FirebaseSyncConfig = this.config): boolean {
    if (!cfg.projectId?.trim()) return false;
    if (cfg.authMode === 'service_account') {
      return Boolean(cfg.clientEmail?.trim() && cfg.privateKey?.trim());
    }
    return Boolean(cfg.apiKey?.trim());
  }

  public isAutoSyncEnabled(): boolean {
    return Boolean(this.config.enabled && this.config.autoSync && this.isConfigured());
  }

  public getSanitizedConfig(): SanitizedFirebaseSyncConfig {
    const envCfg = this.loadEnvConfig();
    return {
      enabled: Boolean(this.config.enabled),
      autoSync: Boolean(this.config.autoSync),
      authMode: this.config.authMode || 'service_account',
      projectId: this.config.projectId || '',
      workspaceId: this.config.workspaceId || 'main-factory',
      clientEmail: this.config.clientEmail || '',
      hasPrivateKey: Boolean(this.config.privateKey && this.config.privateKey.trim().length > 20),
      hasApiKey: Boolean(this.config.apiKey && this.config.apiKey.trim().length > 5),
      isConfigured: this.isConfigured(),
      fromEnv: Boolean(envCfg.projectId && envCfg.projectId === this.config.projectId),
      lastSyncedAt: this.config.lastSyncedAt || null,
      lastSyncDirection: this.config.lastSyncDirection || null,
      lastSyncRecords: this.config.lastSyncRecords || 0,
      lastError: this.config.lastError || null,
    };
  }

  public updateConfig(patch: Partial<FirebaseSyncConfig>): SanitizedFirebaseSyncConfig {
    const normalizedPrivateKey =
      patch.privateKey !== undefined && patch.privateKey.trim() !== ''
        ? patch.privateKey.replace(/\\n/g, '\n').trim()
        : this.config.privateKey;

    const normalizedApiKey =
      patch.apiKey !== undefined && patch.apiKey.trim() !== ''
        ? patch.apiKey.trim()
        : this.config.apiKey;

    this.config = {
      ...this.config,
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : this.config.enabled,
      autoSync: patch.autoSync !== undefined ? Boolean(patch.autoSync) : this.config.autoSync,
      authMode: patch.authMode || this.config.authMode || 'service_account',
      projectId:
        patch.projectId !== undefined ? patch.projectId.trim() : this.config.projectId,
      workspaceId:
        patch.workspaceId !== undefined
          ? patch.workspaceId.trim().replace(/[^a-zA-Z0-9_-]/g, '-') || 'main-factory'
          : this.config.workspaceId || 'main-factory',
      clientEmail:
        patch.clientEmail !== undefined ? patch.clientEmail.trim() : this.config.clientEmail,
      privateKey: normalizedPrivateKey,
      apiKey: normalizedApiKey,
      lastError: null,
    };

    // Reset cached OAuth token whenever credentials change
    this.cachedAccessToken = null;
    this.tokenExpiresAt = 0;
    this.persistConfigToDisk();
    return this.getSanitizedConfig();
  }

  // Obtain OAuth2 Bearer token via Service Account RS256 JWT (zero external deps!)
  private async getServiceAccountAccessToken(cfg: FirebaseSyncConfig): Promise<string> {
    if (this.cachedAccessToken && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.cachedAccessToken;
    }

    if (!cfg.clientEmail || !cfg.privateKey) {
      throw new Error('Firebase Service Account client_email and private_key are required.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claimSet = base64UrlEncode(
      JSON.stringify({
        iss: cfg.clientEmail,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );

    const unsignedJwt = `${header}.${claimSet}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsignedJwt);
    signer.end();
    const signature = base64UrlEncode(signer.sign(cfg.privateKey));
    const assertion = `${unsignedJwt}.${signature}`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });

    const tokenJson = await tokenRes.json().catch(() => null);
    if (!tokenRes.ok || !tokenJson?.access_token) {
      throw new Error(
        tokenJson?.error_description ||
          tokenJson?.error ||
          `Google OAuth2 token exchange failed (HTTP ${tokenRes.status}).`
      );
    }

    this.cachedAccessToken = tokenJson.access_token;
    this.tokenExpiresAt = Date.now() + (Number(tokenJson.expires_in) || 3500) * 1000;
    return tokenJson.access_token;
  }

  private async buildFirestoreRequest(
    docRelativePath: string,
    queryParams?: Record<string, string>,
    overrideConfig?: FirebaseSyncConfig
  ): Promise<{ url: string; headers: Record<string, string> }> {
    const cfg = overrideConfig || this.config;
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/(default)/documents/${docRelativePath}`;

    const qs = new URLSearchParams(queryParams || {});
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (cfg.authMode === 'service_account') {
      const accessToken = await this.getServiceAccountAccessToken(cfg);
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (cfg.apiKey) {
      qs.set('key', cfg.apiKey);
    }

    const qsStr = qs.toString();
    return {
      url: qsStr ? `${base}?${qsStr}` : base,
      headers,
    };
  }

  private workspacePrefix(cfg: FirebaseSyncConfig = this.config): string {
    const ws = (cfg.workspaceId || 'main-factory').trim() || 'main-factory';
    return `erp_workspaces/${encodeURIComponent(ws)}`;
  }

  public async testConnection(overridePatch?: Partial<FirebaseSyncConfig>): Promise<{
    ok: boolean;
    latencyMs: number;
    projectId: string;
    workspaceId: string;
    authMode: FirebaseAuthMode;
    message: string;
  }> {
    const started = Date.now();
    const testCfg: FirebaseSyncConfig = {
      ...this.config,
      ...overridePatch,
      privateKey:
        overridePatch?.privateKey && overridePatch.privateKey.trim()
          ? overridePatch.privateKey.replace(/\\n/g, '\n').trim()
          : this.config.privateKey,
      apiKey:
        overridePatch?.apiKey && overridePatch.apiKey.trim()
          ? overridePatch.apiKey.trim()
          : this.config.apiKey,
    };

    if (!this.isConfigured(testCfg)) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        projectId: testCfg.projectId || '',
        workspaceId: testCfg.workspaceId || 'main-factory',
        authMode: testCfg.authMode,
        message:
          testCfg.authMode === 'service_account'
            ? 'Please provide Project ID, Client Email, and Private Key (or paste Service Account JSON).'
            : 'Please provide Project ID and Firebase Web API Key.',
      };
    }

    try {
      const healthPath = `${this.workspacePrefix(testCfg)}/meta/health`;
      const { url, headers } = await this.buildFirestoreRequest(healthPath, undefined, testCfg);
      const body = encodeDocument({
        status: 'CONNECTED',
        checkedAt: new Date().toISOString(),
        workspaceId: testCfg.workspaceId || 'main-factory',
      });

      const res = await fetch(url, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(body),
      });

      const latencyMs = Date.now() - started;
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const errMsg =
          errJson?.error?.message || `Firestore returned HTTP ${res.status}. Check project ID & Firestore rules.`;
        this.config.lastError = errMsg;
        return {
          ok: false,
          latencyMs,
          projectId: testCfg.projectId,
          workspaceId: testCfg.workspaceId,
          authMode: testCfg.authMode,
          message: errMsg,
        };
      }

      this.config.lastError = null;
      return {
        ok: true,
        latencyMs,
        projectId: testCfg.projectId,
        workspaceId: testCfg.workspaceId,
        authMode: testCfg.authMode,
        message: `Connected to Firestore project "${testCfg.projectId}" (workspace: ${testCfg.workspaceId}) in ${latencyMs}ms.`,
      };
    } catch (err: any) {
      const msg = err?.message || 'Failed to connect to Firebase Firestore.';
      this.config.lastError = msg;
      return {
        ok: false,
        latencyMs: Date.now() - started,
        projectId: testCfg.projectId,
        workspaceId: testCfg.workspaceId,
        authMode: testCfg.authMode,
        message: msg,
      };
    }
  }

  public async upsertRecord(moduleKey: string, record: Record<string, any>): Promise<void> {
    if (!this.isConfigured() || EXCLUDED_SECRET_MODULE_KEYS.has(moduleKey)) return;
    const rawId =
      record?.id ||
      record?.sku ||
      record?.orderNumber ||
      record?.inspectionCode ||
      record?.meetingCode ||
      `rec-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const docId = sanitizeDocId(String(rawId));
    const docPath = `${this.workspacePrefix()}/modules/${encodeURIComponent(
      moduleKey
    )}/records/${docId}`;
    const { url, headers } = await this.buildFirestoreRequest(docPath);

    const payload = {
      ...record,
      id: String(rawId),
      _syncedAt: new Date().toISOString(),
    };

    const res = await fetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(encodeDocument(payload)),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      throw new Error(errJson?.error?.message || `Firestore upsert failed (${res.status})`);
    }
  }

  public async deleteRecord(moduleKey: string, recordId: string): Promise<void> {
    if (!this.isConfigured() || EXCLUDED_SECRET_MODULE_KEYS.has(moduleKey) || !recordId) return;
    const docId = sanitizeDocId(recordId);
    const docPath = `${this.workspacePrefix()}/modules/${encodeURIComponent(
      moduleKey
    )}/records/${docId}`;
    const { url, headers } = await this.buildFirestoreRequest(docPath);
    const res = await fetch(url, { method: 'DELETE', headers });
    if (!res.ok && res.status !== 404) {
      const errJson = await res.json().catch(() => null);
      throw new Error(errJson?.error?.message || `Firestore delete failed (${res.status})`);
    }
  }

  public async listModuleRecords(moduleKey: string): Promise<Record<string, any>[]> {
    if (!this.isConfigured() || EXCLUDED_SECRET_MODULE_KEYS.has(moduleKey)) return [];
    const colPath = `${this.workspacePrefix()}/modules/${encodeURIComponent(moduleKey)}/records`;
    const records: Record<string, any>[] = [];
    let pageToken: string | undefined = undefined;

    do {
      const qp: Record<string, string> = { pageSize: '300' };
      if (pageToken) qp.pageToken = pageToken;
      const { url, headers } = await this.buildFirestoreRequest(colPath, qp);
      const res = await fetch(url, { method: 'GET', headers });
      if (res.status === 404) break;
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error?.message || `Firestore list failed for ${moduleKey} (${res.status})`);
      }
      const json = await res.json();
      if (Array.isArray(json.documents)) {
        for (const doc of json.documents) {
          const decoded = decodeDocument(doc);
          if (decoded) {
            delete decoded._syncedAt;
            records.push(decoded);
          }
        }
      }
      pageToken = json.nextPageToken;
    } while (pageToken);

    return records;
  }

  // Non-blocking background auto-sync helper called by ErpDataStore on every mutation
  public scheduleAutoSyncRecords(
    moduleKey: string,
    upserts: Record<string, any>[],
    deletes: string[] = []
  ): void {
    if (!this.isAutoSyncEnabled() || EXCLUDED_SECRET_MODULE_KEYS.has(moduleKey)) return;

    void (async () => {
      try {
        await runWithConcurrency(upserts, 8, async (rec) => {
          await this.upsertRecord(moduleKey, rec);
        });
        await runWithConcurrency(deletes, 8, async (id) => {
          await this.deleteRecord(moduleKey, id);
        });
        this.config.lastSyncedAt = new Date().toISOString();
        this.config.lastSyncDirection = 'auto';
        this.config.lastError = null;
        this.persistConfigToDisk();
      } catch (err: any) {
        this.config.lastError = err?.message || 'Auto-sync error';
        console.warn(`[Firebase Auto-Sync] ${moduleKey}:`, this.config.lastError);
      }
    })();
  }

  public async pushFullSnapshot(snapshot: {
    buyerOrders: any[];
    inventory: any[];
    inspections: any[];
    productionRecords: any[];
    modulesData: Record<string, any>;
  }): Promise<{
    ok: boolean;
    modulesSynced: number;
    recordsSynced: number;
    durationMs: number;
    error?: string;
  }> {
    const started = Date.now();
    if (!this.isConfigured()) {
      return {
        ok: false,
        modulesSynced: 0,
        recordsSynced: 0,
        durationMs: 0,
        error: 'Firebase Firestore is not configured yet.',
      };
    }

    try {
      const moduleArrays: Record<string, any[]> = {
        buyer_orders: snapshot.buyerOrders || [],
        inventory_items: snapshot.inventory || [],
        qms_inspections: snapshot.inspections || [],
        production_records: snapshot.productionRecords || [],
      };

      for (const [k, v] of Object.entries(snapshot.modulesData || {})) {
        if (EXCLUDED_SECRET_MODULE_KEYS.has(k)) continue;
        if (Array.isArray(v)) {
          if (k === 'buyer_orders' || k === 'production_records') continue;
          moduleArrays[k] = v;
        }
      }

      let modulesSynced = 0;
      let recordsSynced = 0;

      for (const [modKey, arr] of Object.entries(moduleArrays)) {
        if (arr.length === 0) continue;
        modulesSynced += 1;
        await runWithConcurrency(arr, 10, async (rec) => {
          if (rec && typeof rec === 'object') {
            await this.upsertRecord(modKey, rec);
            recordsSynced += 1;
          }
        });
      }

      // Write workspace summary metadata doc
      const metaPath = `${this.workspacePrefix()}/meta/summary`;
      const { url, headers } = await this.buildFirestoreRequest(metaPath);
      await fetch(url, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(
          encodeDocument({
            lastPushedAt: new Date().toISOString(),
            modulesSynced,
            recordsSynced,
            moduleKeys: Object.keys(moduleArrays).filter((k) => moduleArrays[k].length > 0),
          })
        ),
      });

      this.config.lastSyncedAt = new Date().toISOString();
      this.config.lastSyncDirection = 'push';
      this.config.lastSyncRecords = recordsSynced;
      this.config.lastError = null;
      this.persistConfigToDisk();

      return {
        ok: true,
        modulesSynced,
        recordsSynced,
        durationMs: Date.now() - started,
      };
    } catch (err: any) {
      const msg = err?.message || 'Failed to push snapshot to Firestore.';
      this.config.lastError = msg;
      return {
        ok: false,
        modulesSynced: 0,
        recordsSynced: 0,
        durationMs: Date.now() - started,
        error: msg,
      };
    }
  }

  public async pullFullSnapshot(): Promise<{
    ok: boolean;
    buyerOrders: any[];
    inventory: any[];
    inspections: any[];
    productionRecords: any[];
    modulesData: Record<string, any>;
    modulesLoaded: number;
    recordsLoaded: number;
    durationMs: number;
    error?: string;
  }> {
    const started = Date.now();
    if (!this.isConfigured()) {
      return {
        ok: false,
        buyerOrders: [],
        inventory: [],
        inspections: [],
        productionRecords: [],
        modulesData: {},
        modulesLoaded: 0,
        recordsLoaded: 0,
        durationMs: 0,
        error: 'Firebase Firestore is not configured yet.',
      };
    }

    try {
      // Discover module keys from meta/summary if available, merged with standard list
      const allKeys = new Set<string>([
        'buyer_orders',
        'inventory_items',
        'qms_inspections',
        'production_records',
        ...SYNCABLE_MODULE_KEYS,
      ]);

      try {
        const metaPath = `${this.workspacePrefix()}/meta/summary`;
        const { url, headers } = await this.buildFirestoreRequest(metaPath);
        const metaRes = await fetch(url, { method: 'GET', headers });
        if (metaRes.ok) {
          const metaDoc = decodeDocument(await metaRes.json());
          if (Array.isArray(metaDoc?.moduleKeys)) {
            metaDoc.moduleKeys.forEach((k: string) => allKeys.add(k));
          }
        }
      } catch {
        // proceed with default module list
      }

      const modulesData: Record<string, any> = {};
      let buyerOrders: any[] = [];
      let inventory: any[] = [];
      let inspections: any[] = [];
      let productionRecords: any[] = [];
      let modulesLoaded = 0;
      let recordsLoaded = 0;

      await runWithConcurrency(Array.from(allKeys), 6, async (modKey) => {
        const rows = await this.listModuleRecords(modKey);
        if (rows.length > 0) {
          modulesLoaded += 1;
          recordsLoaded += rows.length;
        }
        if (modKey === 'buyer_orders') {
          buyerOrders = rows;
          modulesData.buyer_orders = rows;
        } else if (modKey === 'inventory_items') {
          inventory = rows;
        } else if (modKey === 'qms_inspections') {
          inspections = rows;
        } else if (modKey === 'production_records') {
          productionRecords = rows;
          modulesData.production_records = rows;
        } else {
          modulesData[modKey] = rows;
        }
      });

      this.config.lastSyncedAt = new Date().toISOString();
      this.config.lastSyncDirection = 'pull';
      this.config.lastSyncRecords = recordsLoaded;
      this.config.lastError = null;
      this.persistConfigToDisk();

      return {
        ok: true,
        buyerOrders,
        inventory,
        inspections,
        productionRecords,
        modulesData,
        modulesLoaded,
        recordsLoaded,
        durationMs: Date.now() - started,
      };
    } catch (err: any) {
      const msg = err?.message || 'Failed to pull snapshot from Firestore.';
      this.config.lastError = msg;
      return {
        ok: false,
        buyerOrders: [],
        inventory: [],
        inspections: [],
        productionRecords: [],
        modulesData: {},
        modulesLoaded: 0,
        recordsLoaded: 0,
        durationMs: Date.now() - started,
        error: msg,
      };
    }
  }
}

const globalForFirebase = globalThis as unknown as {
  firebaseSyncManager?: FirebaseFirestoreSyncManager;
};

if (!globalForFirebase.firebaseSyncManager) {
  globalForFirebase.firebaseSyncManager = new FirebaseFirestoreSyncManager();
}

export const firebaseSyncManager = globalForFirebase.firebaseSyncManager;
