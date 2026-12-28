import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { isAdminRole } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';
import { isSafeWebhookUrl } from '@/lib/notifications/webhook-url';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    await erpStore.waitForReady();

    const body = await req.json();
    const isTest = Boolean(body?.isTest);
    const savedConfig = erpStore.getModuleData<any>('notification_config', null);

    let webhookUrl = '';
    let channel = '';

    if (isTest) {
      // Only Super Admin / Admin can send ad-hoc test payloads to a custom URL
      if (!isAdminRole(user.role) && !user.isSuperAdmin) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Only Super Admin can test custom webhook URLs.' },
          { status: 403 }
        );
      }
      webhookUrl = String(body?.webhookUrl || savedConfig?.webhookUrl || '').trim();
      channel = String(body?.channel || savedConfig?.webhookChannel || '').trim();
    } else {
      // Operational alert dispatch ALWAYS uses the server-saved Super Admin webhook config
      if (!savedConfig || !savedConfig.webhookEnabled || !savedConfig.webhookUrl) {
        return NextResponse.json(
          { success: false, error: 'Webhook dispatch is disabled or not configured by Super Admin.' },
          { status: 400 }
        );
      }
      webhookUrl = String(savedConfig.webhookUrl).trim();
      channel = String(savedConfig.webhookChannel || '').trim();
    }

    const title = String(body?.title || 'Garments QMS ERP Alert').trim().slice(0, 220);
    const message = String(body?.message || '').trim().slice(0, 800);
    const moduleName = String(body?.module || 'system').replace(/_/g, ' ').toUpperCase();
    const severity = String(body?.severity || 'info').toUpperCase();

    if (!webhookUrl || !isSafeWebhookUrl(webhookUrl)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or blocked webhook URL. Must be a public http(s) endpoint.' },
        { status: 400 }
      );
    }

    const emoji =
      severity === 'URGENT' ? '🚨' : severity === 'WARNING' ? '⚠️' : severity === 'SUCCESS' ? '✅' : 'ℹ️';

    // Compatible with Slack, Discord, Microsoft Teams, and generic webhooks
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
        {
          success: false,
          error:
            fetchErr?.name === 'AbortError'
              ? 'Webhook request timed out (8s).'
              : fetchErr?.message || 'Webhook delivery failed.',
        },
        { status: 502 }
      );
    }
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
