import { isSafeWebhookUrl } from './webhook-url';

export type WhatsAppProvider = 'meta_cloud' | 'callmebot' | 'twilio' | 'custom_gateway';
export type WhatsAppSeverityFilter = 'urgent_only' | 'warning_and_urgent' | 'all';
export type MetaMessageMode = 'text' | 'template';

export interface WhatsAppDispatchConfig {
  provider: WhatsAppProvider;
  recipients: string; // Comma or newline separated E.164 phone numbers (e.g. 8801712345678)
  severityFilter?: WhatsAppSeverityFilter;
  // Meta WhatsApp Cloud API
  metaPhoneNumberId?: string;
  metaAccessToken?: string;
  metaMessageMode?: MetaMessageMode;
  metaTemplateName?: string;
  metaTemplateLanguage?: string;
  metaTemplateIncludeParams?: boolean;
  // CallMeBot (Free personal WhatsApp alerts)
  callmebotApiKey?: string;
  // Twilio WhatsApp
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioFromNumber?: string;
  // Custom Gateway (Ultramsg, Wati, Green-API, Evolution API, n8n)
  customGatewayUrl?: string;
  customGatewayToken?: string;
}

export interface WhatsAppAlertPayload {
  title: string;
  message: string;
  module: string;
  severity: string;
  companyName?: string;
}

export interface WhatsAppDeliveryResult {
  recipient: string;
  ok: boolean;
  status?: number;
  messageId?: string;
  error?: string;
}

/**
 * Strips non-digit characters (keeping international country code digits) and validates E.164 length (8-15 digits).
 */
export function normalizeWhatsAppPhone(raw: string): string | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^whatsapp:/i, '')
    .replace(/^\+/, '')
    .replace(/[\s\-().]/g, '');

  if (!/^\d{8,15}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Parses comma, semicolon, or newline separated WhatsApp recipient numbers into deduplicated E.164 digit strings.
 */
export function parseWhatsAppRecipients(raw: string): { valid: string[]; invalid: string[] } {
  const parts = String(raw || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const validSet = new Set<string>();
  const invalid: string[] = [];

  for (const part of parts) {
    const normalized = normalizeWhatsAppPhone(part);
    if (normalized) {
      validSet.add(normalized);
    } else {
      invalid.push(part);
    }
  }

  return { valid: Array.from(validSet), invalid };
}

/**
 * Evaluates whether an alert severity should be forwarded over WhatsApp.
 */
export function shouldDispatchWhatsAppSeverity(
  severity: string,
  filter: WhatsAppSeverityFilter = 'warning_and_urgent'
): boolean {
  const sev = String(severity || 'info').toLowerCase();
  if (filter === 'all') return true;
  if (filter === 'urgent_only') return sev === 'urgent';
  return sev === 'urgent' || sev === 'warning';
}

/**
 * Formats an ERP alert cleanly using WhatsApp bold/italic markdown syntax.
 */
export function formatWhatsAppAlertText(payload: WhatsAppAlertPayload): string {
  const sev = String(payload.severity || 'info').toUpperCase();
  const mod = String(payload.module || 'system').replace(/_/g, ' ').toUpperCase();
  const emoji =
    sev === 'URGENT' ? '🚨' : sev === 'WARNING' ? '⚠️' : sev === 'SUCCESS' ? '✅' : 'ℹ️';
  const brand = payload.companyName ? `${payload.companyName} — Garments ERP` : 'Garments ERP';

  const lines = [
    `${emoji} *[${sev}] [${mod}]*`,
    `*${payload.title}*`,
    payload.message,
    `_${brand}_`,
  ].filter(Boolean);

  return lines.join('\n').slice(0, 1400);
}

/**
 * Builds an official Meta WhatsApp Cloud API v22.0 message payload (free-form text or approved template).
 */
export function buildMetaCloudPayload(
  toDigits: string,
  alert: WhatsAppAlertPayload,
  cfg: WhatsAppDispatchConfig
): Record<string, any> {
  const mode: MetaMessageMode = cfg.metaMessageMode === 'template' ? 'template' : 'text';
  const bodyText = formatWhatsAppAlertText(alert);

  if (mode === 'template') {
    const templateName = String(cfg.metaTemplateName || 'hello_world').trim() || 'hello_world';
    const languageCode = String(cfg.metaTemplateLanguage || 'en_US').trim() || 'en_US';
    const template: Record<string, any> = {
      name: templateName,
      language: { code: languageCode },
    };

    if (cfg.metaTemplateIncludeParams && templateName !== 'hello_world') {
      template.components = [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: String(alert.severity || 'INFO').toUpperCase() },
            { type: 'text', text: String(alert.title || 'ERP Alert').slice(0, 200) },
            { type: 'text', text: String(alert.message || '').slice(0, 500) },
          ],
        },
      ];
    }

    return {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: toDigits,
      type: 'template',
      template,
    };
  }

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toDigits,
    type: 'text',
    text: {
      preview_url: false,
      body: bodyText,
    },
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a single WhatsApp message through the selected real provider.
 */
async function sendToSingleRecipient(
  toDigits: string,
  alert: WhatsAppAlertPayload,
  cfg: WhatsAppDispatchConfig
): Promise<WhatsAppDeliveryResult> {
  const textBody = formatWhatsAppAlertText(alert);

  try {
    if (cfg.provider === 'meta_cloud') {
      const phoneNumberId = String(cfg.metaPhoneNumberId || '').trim();
      const accessToken = String(cfg.metaAccessToken || '').trim();
      if (!/^\d{5,30}$/.test(phoneNumberId)) {
        return { recipient: toDigits, ok: false, error: 'Invalid Meta Phone Number ID (digits only).' };
      }
      if (!accessToken) {
        return { recipient: toDigits, ok: false, error: 'Meta Permanent/System Access Token is required.' };
      }

      const url = `https://graph.facebook.com/v22.0/${encodeURIComponent(phoneNumberId)}/messages`;
      const payload = buildMetaCloudPayload(toDigits, alert, cfg);
      const resp = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const json = await resp.json().catch(() => null);
      if (!resp.ok) {
        const metaErr =
          json?.error?.error_user_msg ||
          json?.error?.message ||
          `Meta Graph API returned HTTP ${resp.status}`;
        return { recipient: toDigits, ok: false, status: resp.status, error: String(metaErr).slice(0, 220) };
      }

      return {
        recipient: toDigits,
        ok: true,
        status: resp.status,
        messageId: json?.messages?.[0]?.id,
      };
    }

    if (cfg.provider === 'callmebot') {
      const apiKey = String(cfg.callmebotApiKey || '').trim();
      if (!apiKey) {
        return { recipient: toDigits, ok: false, error: 'CallMeBot API Key is required.' };
      }
      const params = new URLSearchParams({
        phone: toDigits,
        text: textBody,
        apikey: apiKey,
      });
      const url = `https://api.callmebot.com/whatsapp.php?${params.toString()}`;
      const resp = await fetchWithTimeout(url, { method: 'GET' });
      const bodyText = await resp.text().catch(() => '');
      const hasApiError = /error|invalid|wrong|apikey/i.test(bodyText) && !/message queued/i.test(bodyText);

      if (!resp.ok || hasApiError) {
        return {
          recipient: toDigits,
          ok: false,
          status: resp.status,
          error: bodyText ? bodyText.replace(/<[^>]+>/g, ' ').trim().slice(0, 180) : `HTTP ${resp.status}`,
        };
      }
      return { recipient: toDigits, ok: true, status: resp.status };
    }

    if (cfg.provider === 'twilio') {
      const accountSid = String(cfg.twilioAccountSid || '').trim();
      const authToken = String(cfg.twilioAuthToken || '').trim();
      const fromDigits = normalizeWhatsAppPhone(String(cfg.twilioFromNumber || ''));
      if (!/^AC[a-zA-Z0-9]{20,40}$/.test(accountSid)) {
        return { recipient: toDigits, ok: false, error: 'Invalid Twilio Account SID (must start with AC...).' };
      }
      if (!authToken) {
        return { recipient: toDigits, ok: false, error: 'Twilio Auth Token is required.' };
      }
      if (!fromDigits) {
        return { recipient: toDigits, ok: false, error: 'Valid Twilio WhatsApp From Number is required.' };
      }

      const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
      const form = new URLSearchParams({
        From: `whatsapp:+${fromDigits}`,
        To: `whatsapp:+${toDigits}`,
        Body: textBody,
      });
      const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

      const resp = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basicAuth}`,
        },
        body: form.toString(),
      });

      const json = await resp.json().catch(() => null);
      if (!resp.ok) {
        return {
          recipient: toDigits,
          ok: false,
          status: resp.status,
          error: String(json?.message || `Twilio returned HTTP ${resp.status}`).slice(0, 200),
        };
      }
      return { recipient: toDigits, ok: true, status: resp.status, messageId: json?.sid };
    }

    if (cfg.provider === 'custom_gateway') {
      const gatewayUrl = String(cfg.customGatewayUrl || '').trim();
      if (!gatewayUrl || !isSafeWebhookUrl(gatewayUrl)) {
        return {
          recipient: toDigits,
          ok: false,
          error: 'Invalid or blocked Custom Gateway URL. Must be a public http(s) endpoint.',
        };
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = String(cfg.customGatewayToken || '').trim();
      if (token) {
        headers.Authorization = token.toLowerCase().startsWith('bearer ') ? token : `Bearer ${token}`;
      }

      const resp = await fetchWithTimeout(gatewayUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: toDigits,
          phone: `+${toDigits}`,
          message: textBody,
          text: textBody,
          title: alert.title,
          body: alert.message,
          module: alert.module,
          severity: alert.severity,
          timestamp: new Date().toISOString(),
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return {
          recipient: toDigits,
          ok: false,
          status: resp.status,
          error: `Gateway returned HTTP ${resp.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`,
        };
      }
      return { recipient: toDigits, ok: true, status: resp.status };
    }

    return { recipient: toDigits, ok: false, error: `Unsupported WhatsApp provider: ${cfg.provider}` };
  } catch (err: any) {
    return {
      recipient: toDigits,
      ok: false,
      error: err?.name === 'AbortError' ? 'Request timed out (10s).' : err?.message || 'Delivery failed.',
    };
  }
}

/**
 * Strips sensitive WhatsApp & webhook secrets from notification_config for non-admin users.
 */
export function sanitizeNotificationConfigForNonAdmin(raw: any): any {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  return {
    ...raw,
    emailRecipients: '',
    smtpHost: '',
    ...(raw.smtpUser !== undefined ? { smtpUser: '' } : {}),
    ...(raw.smtpPass !== undefined ? { smtpPass: '' } : {}),
    ...(raw.smtpPassword !== undefined ? { smtpPassword: '' } : {}),
    webhookUrl: '',
    whatsappRecipients: '',
    whatsappMetaPhoneNumberId: '',
    whatsappMetaAccessToken: '',
    whatsappCallmebotApiKey: '',
    whatsappTwilioAccountSid: '',
    whatsappTwilioAuthToken: '',
    whatsappTwilioFromNumber: '',
    whatsappCustomGatewayUrl: '',
    whatsappCustomGatewayToken: '',
  };
}

/**
 * Dispatches an alert to up to 10 configured WhatsApp recipients in parallel.
 */
export async function dispatchWhatsAppAlert(
  alert: WhatsAppAlertPayload,
  cfg: WhatsAppDispatchConfig
): Promise<{
  success: boolean;
  deliveredCount: number;
  totalAttempted: number;
  invalidRecipients: string[];
  results: WhatsAppDeliveryResult[];
  error?: string;
}> {
  const { valid, invalid } = parseWhatsAppRecipients(cfg.recipients);
  if (valid.length === 0) {
    return {
      success: false,
      deliveredCount: 0,
      totalAttempted: 0,
      invalidRecipients: invalid,
      results: [],
      error:
        invalid.length > 0
          ? `No valid E.164 phone numbers found (invalid: ${invalid.join(', ')}). Include country code, e.g. 8801712345678.`
          : 'Enter at least one WhatsApp recipient phone number with country code (e.g. 8801712345678).',
    };
  }

  const targets = valid.slice(0, 10);
  const results = await Promise.all(targets.map((num) => sendToSingleRecipient(num, alert, cfg)));
  const deliveredCount = results.filter((r) => r.ok).length;
  const firstErr = results.find((r) => !r.ok)?.error;

  return {
    success: deliveredCount > 0,
    deliveredCount,
    totalAttempted: targets.length,
    invalidRecipients: invalid,
    results,
    ...(deliveredCount === 0 && firstErr ? { error: firstErr } : {}),
  };
}
