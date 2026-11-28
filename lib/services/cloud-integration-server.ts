import crypto from 'crypto';
import { erpStore } from '@/lib/db/store';

export interface ServerCloudProvider {
  id: 'aws' | 'gcp' | 'azure' | 'r2';
  name: string;
  badge: string;
  iconColor: string;
  bucket: string;
  region: string;
  endpoint: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  hasSecret?: boolean;
  status: 'connected' | 'unconfigured' | 'testing';
  isAutoBackup: boolean;
  autoSyncPhotos: boolean;
  lastCheckedAt?: string;
  lastBackupAt?: string;
  lastBackupKey?: string;
}

export interface ServerWebhookEndpoint {
  id: string;
  name: string;
  system: 'SAP' | 'Oracle NetSuite' | 'FastReact' | 'Custom';
  url: string;
  events: string[];
  status: 'active' | 'paused';
  lastPing: string;
  secret?: string;
}

export interface ServerApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  role: string;
  created: string;
  lastUsed: string;
  keyHash?: string;
}

export interface CloudIntegrationConfig {
  providers: ServerCloudProvider[];
  webhooks: ServerWebhookEndpoint[];
  apiKeys: ServerApiKeyItem[];
  updatedAt?: string;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function getCloudConfigFromStore(): CloudIntegrationConfig | null {
  const raw = erpStore.getModuleData<CloudIntegrationConfig | null>('cloud_integration', null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  return raw;
}

export function sanitizeCloudConfigForClient(cfg: CloudIntegrationConfig): CloudIntegrationConfig {
  return {
    ...cfg,
    providers: (cfg.providers || []).map((p) => {
      const { secretAccessKey, ...rest } = p;
      return {
        ...rest,
        hasSecret: Boolean(secretAccessKey || p.hasSecret),
      };
    }),
    webhooks: (cfg.webhooks || []).map(({ secret: _sec, ...rest }) => rest),
    apiKeys: (cfg.apiKeys || []).map(({ keyHash: _hash, ...rest }) => rest),
  };
}

export function saveCloudConfigToStore(
  incoming: Partial<CloudIntegrationConfig> & { newRawKey?: { id: string; rawKey: string } }
): CloudIntegrationConfig {
  const existing = getCloudConfigFromStore();

  const mergedProviders: ServerCloudProvider[] = (incoming.providers || existing?.providers || []).map((p) => {
    const prev = existing?.providers?.find((ep) => ep.id === p.id);
    const incomingSecret =
      p.secretAccessKey && p.secretAccessKey !== '••••••••' ? p.secretAccessKey : undefined;
    const finalSecret = incomingSecret || prev?.secretAccessKey;
    return {
      ...p,
      accessKeyId: p.accessKeyId !== undefined ? p.accessKeyId : prev?.accessKeyId,
      secretAccessKey: finalSecret,
      hasSecret: Boolean(finalSecret),
    };
  });

  const mergedWebhooks: ServerWebhookEndpoint[] = (incoming.webhooks || existing?.webhooks || []).map((w) => {
    const prev = existing?.webhooks?.find((ew) => ew.id === w.id);
    return {
      ...w,
      secret: w.secret || prev?.secret,
    };
  });

  const mergedApiKeys: ServerApiKeyItem[] = (incoming.apiKeys || existing?.apiKeys || []).map((k) => {
    const prev = existing?.apiKeys?.find((ek) => ek.id === k.id);
    let keyHash = k.keyHash || prev?.keyHash;
    if (incoming.newRawKey && incoming.newRawKey.id === k.id && incoming.newRawKey.rawKey) {
      keyHash = hashApiKey(incoming.newRawKey.rawKey);
    }
    return {
      ...k,
      keyHash,
    };
  });

  const finalConfig: CloudIntegrationConfig = {
    providers: mergedProviders,
    webhooks: mergedWebhooks,
    apiKeys: mergedApiKeys,
    updatedAt: new Date().toISOString(),
  };

  erpStore.saveModuleData('cloud_integration', finalConfig);
  return finalConfig;
}

export function verifyApiKeyToken(rawKey: string): { id: string; name: string; role: string } | null {
  if (!rawKey || !rawKey.startsWith('ultra_live_')) return null;
  const cfg = getCloudConfigFromStore();
  if (!cfg || !Array.isArray(cfg.apiKeys)) return null;

  const incomingHash = hashApiKey(rawKey);
  const incomingBuf = Buffer.from(incomingHash, 'hex');

  const match = cfg.apiKeys.find((k) => {
    if (!k.keyHash) return false;
    try {
      const storedBuf = Buffer.from(k.keyHash, 'hex');
      if (storedBuf.length !== incomingBuf.length) return false;
      return crypto.timingSafeEqual(storedBuf, incomingBuf);
    } catch {
      return false;
    }
  });

  if (!match) return null;

  // Update lastUsed timestamp in store
  match.lastUsed = new Date().toISOString();
  erpStore.saveModuleData('cloud_integration', cfg);

  return {
    id: match.id,
    name: match.name,
    role: match.role,
  };
}

function normalizeS3Region(regionInput: string): string {
  if (!regionInput) return 'us-east-1';
  const trimmed = regionInput.trim();
  if (trimmed.toLowerCase().includes('automatic') || trimmed.toLowerCase().includes('global')) {
    return 'auto';
  }
  // Extract code like "ap-southeast-1" from "ap-southeast-1 (Singapore)"
  const parenMatch = trimmed.match(/^([a-z0-9-]+)\s*\(/i);
  if (parenMatch) return parenMatch[1];
  return trimmed.split(/\s+/)[0] || 'us-east-1';
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function buildAwsSigV4Headers(params: {
  method: 'HEAD' | 'PUT' | 'GET';
  url: URL;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  payload: Buffer | string;
  contentType?: string;
}): Record<string, string> {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const service = 's3';
  const payloadHash = sha256Hex(params.payload);

  const canonicalHeadersObj: Record<string, string> = {
    host: params.url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.contentType) {
    canonicalHeadersObj['content-type'] = params.contentType;
  }

  const sortedKeys = Object.keys(canonicalHeadersObj).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${canonicalHeadersObj[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    params.method,
    params.url.pathname || '/',
    params.url.searchParams.toString(),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${params.region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const out: Record<string, string> = {
    Authorization: authorization,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
  };
  if (params.contentType) {
    out['Content-Type'] = params.contentType;
  }
  return out;
}

export async function testS3CompatibleStorage(params: {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId?: string;
  secretAccessKey?: string;
}): Promise<{ success: boolean; status: number; latencyMs: number; message: string }> {
  const start = Date.now();

  if (!params.endpoint || !params.bucket) {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      message: 'Endpoint URL and Bucket name are required.',
    };
  }
  if (!params.accessKeyId || !params.secretAccessKey) {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      message: 'Access Key ID and Secret Access Key are required to authenticate.',
    };
  }
  if (params.endpoint.includes('*')) {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      message: 'Replace the wildcard (*) in the endpoint URL with your real Cloudflare Account ID.',
    };
  }

  let targetUrl: URL;
  try {
    const cleanEndpoint = params.endpoint.replace(/\/+$/, '');
    targetUrl = new URL(`${cleanEndpoint}/${encodeURIComponent(params.bucket.trim())}`);
  } catch {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      message: 'Invalid endpoint URL format.',
    };
  }

  try {
    const region = normalizeS3Region(params.region);
    const headers = buildAwsSigV4Headers({
      method: 'HEAD',
      url: targetUrl,
      region,
      accessKeyId: params.accessKeyId.trim(),
      secretAccessKey: params.secretAccessKey.trim(),
      payload: '',
    });

    const res = await fetch(targetUrl.toString(), {
      method: 'HEAD',
      headers,
      signal: AbortSignal.timeout(10000),
    });
    const latencyMs = Date.now() - start;

    if (res.ok) {
      return {
        success: true,
        status: res.status,
        latencyMs,
        message: `Connected to bucket "${params.bucket}" (HTTP ${res.status} OK in ${latencyMs} ms).`,
      };
    }

    return {
      success: false,
      status: res.status,
      latencyMs,
      message: `Cloud provider rejected handshake with HTTP ${res.status} (${res.statusText || 'Check credentials, region, or bucket permissions'}).`,
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return {
      success: false,
      status: 0,
      latencyMs,
      message: err?.name === 'TimeoutError'
        ? 'Connection timed out after 10s.'
        : `Network error: ${err?.message || 'Unable to reach cloud endpoint.'}`,
    };
  }
}

export async function uploadBackupToS3Compatible(params: {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  objectKey: string;
  body: string;
}): Promise<{ success: boolean; status: number; latencyMs: number; key: string; sizeBytes: number; message: string }> {
  const start = Date.now();
  const payloadBuf = Buffer.from(params.body, 'utf8');

  if (!params.endpoint || !params.bucket || !params.accessKeyId || !params.secretAccessKey) {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      key: params.objectKey,
      sizeBytes: payloadBuf.byteLength,
      message: 'Endpoint, bucket, Access Key ID, and Secret Access Key are required.',
    };
  }
  if (params.endpoint.includes('*')) {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      key: params.objectKey,
      sizeBytes: payloadBuf.byteLength,
      message: 'Replace the wildcard (*) in the endpoint URL with your real Account ID.',
    };
  }

  let targetUrl: URL;
  try {
    const cleanEndpoint = params.endpoint.replace(/\/+$/, '');
    const encodedKey = params.objectKey
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    targetUrl = new URL(`${cleanEndpoint}/${encodeURIComponent(params.bucket.trim())}/${encodedKey}`);
  } catch {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      key: params.objectKey,
      sizeBytes: payloadBuf.byteLength,
      message: 'Invalid endpoint URL format.',
    };
  }

  try {
    const region = normalizeS3Region(params.region);
    const headers = buildAwsSigV4Headers({
      method: 'PUT',
      url: targetUrl,
      region,
      accessKeyId: params.accessKeyId.trim(),
      secretAccessKey: params.secretAccessKey.trim(),
      payload: payloadBuf,
      contentType: 'application/json',
    });

    const res = await fetch(targetUrl.toString(), {
      method: 'PUT',
      headers,
      body: payloadBuf,
      signal: AbortSignal.timeout(30000),
    });
    const latencyMs = Date.now() - start;

    if (res.ok) {
      return {
        success: true,
        status: res.status,
        latencyMs,
        key: params.objectKey,
        sizeBytes: payloadBuf.byteLength,
        message: `Uploaded ${params.objectKey} (${(payloadBuf.byteLength / 1024).toFixed(1)} KB) in ${latencyMs} ms.`,
      };
    }

    const errText = await res.text().catch(() => '');
    return {
      success: false,
      status: res.status,
      latencyMs,
      key: params.objectKey,
      sizeBytes: payloadBuf.byteLength,
      message: `Upload failed with HTTP ${res.status}: ${errText.slice(0, 180) || res.statusText}`,
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return {
      success: false,
      status: 0,
      latencyMs,
      key: params.objectKey,
      sizeBytes: payloadBuf.byteLength,
      message: `Network error during upload: ${err?.message || 'Connection failed'}`,
    };
  }
}

export async function dispatchWebhook(params: {
  url: string;
  event: string;
  payload: Record<string, any>;
  secret?: string;
}): Promise<{
  success: boolean;
  status: number;
  latencyMs: number;
  responsePreview?: string;
  message: string;
}> {
  const start = Date.now();
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(params.url);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Only HTTP/HTTPS URLs are allowed');
    }
  } catch (err: any) {
    return {
      success: false,
      status: 400,
      latencyMs: 0,
      message: `Invalid webhook URL: ${err?.message || 'Malformed URL'}`,
    };
  }

  const timestamp = new Date().toISOString();
  const bodyStr = JSON.stringify({
    event: params.event,
    timestamp,
    source: 'Garments QMS ERP',
    data: params.payload,
  });

  const hmacKey = params.secret || 'qms-erp-webhook-default';
  const signature = crypto.createHmac('sha256', hmacKey).update(bodyStr).digest('hex');

  try {
    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Garments-QMS-ERP-Webhook/1.0',
        'X-QMS-Event': params.event,
        'X-QMS-Timestamp': timestamp,
        'X-QMS-Signature': `sha256=${signature}`,
      },
      body: bodyStr,
      signal: AbortSignal.timeout(10000),
    });

    const latencyMs = Date.now() - start;
    const text = await res.text().catch(() => '');
    const preview = text.trim().slice(0, 180);

    return {
      success: res.ok,
      status: res.status,
      latencyMs,
      responsePreview: preview || undefined,
      message: res.ok
        ? `Delivered ${params.event} (HTTP ${res.status} • ${latencyMs} ms)`
        : `Endpoint returned HTTP ${res.status} (${res.statusText || 'Error'}) in ${latencyMs} ms`,
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return {
      success: false,
      status: 0,
      latencyMs,
      message: err?.name === 'TimeoutError'
        ? 'Webhook request timed out after 10s.'
        : `Delivery failed: ${err?.message || 'Network error'}`,
    };
  }
}
