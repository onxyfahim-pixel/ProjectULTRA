import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/server-auth';

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    // Block loopback and link-local metadata endpoints
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const webhookUrl = String(body?.webhookUrl || '').trim();
    const channel = String(body?.channel || '').trim();
    const title = String(body?.title || 'Garments QMS ERP Alert').trim();
    const message = String(body?.message || '').trim();
    const moduleName = String(body?.module || 'system').replace(/_/g, ' ').toUpperCase();
    const severity = String(body?.severity || 'info').toUpperCase();

    if (!webhookUrl || !isSafeWebhookUrl(webhookUrl)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsafe webhook URL. Must be a public http(s) endpoint.' },
        { status: 400 }
      );
    }

    const emoji =
      severity === 'URGENT' ? '🚨' : severity === 'WARNING' ? '⚠️' : severity === 'SUCCESS' ? '✅' : 'ℹ️';

    // Compatible with Slack, Discord (via /slack or content), Microsoft Teams, and generic webhooks
    const payload = {
      text: `${emoji} *[${severity}] [${moduleName}]* ${title}\n${message}`,
      content: `${emoji} **[${severity}] [${moduleName}]** ${title}\n${message}`,
      channel: channel || undefined,
      username: 'Garments QMS ERP',
      title,
      message,
      module: moduleName,
      severity,
      timestamp: new Date().toISOString(),
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return NextResponse.json(
          {
            success: false,
            error: `Webhook endpoint returned HTTP ${resp.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({ success: true, status: resp.status });
    } catch (fetchErr: any) {
      clearTimeout(timeout);
      return NextResponse.json(
        { success: false, error: fetchErr?.name === 'AbortError' ? 'Webhook request timed out (8s).' : fetchErr?.message || 'Webhook delivery failed.' },
        { status: 502 }
      );
    }
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
