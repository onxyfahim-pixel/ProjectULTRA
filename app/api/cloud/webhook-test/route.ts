import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import {
  dispatchWebhook,
  getCloudConfigFromStore,
  saveCloudConfigToStore,
} from '@/lib/services/cloud-integration-server';
import { erpStore } from '@/lib/db/store';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const url = String(body.url || '').trim();
    const event = String(body.event || 'inspection.batch_completed').trim();
    const webhookId = body.webhookId as string | undefined;

    const result = await dispatchWebhook({
      url,
      event,
      payload: {
        test: true,
        triggeredBy: auth.user.name,
        sampleRecordId: 'QMS-TEST-001',
        factoryHost: 'Garments QMS ERP',
      },
    });

    if (webhookId) {
      const stored = getCloudConfigFromStore();
      if (stored) {
        const nextWebhooks = stored.webhooks.map((w) =>
          w.id === webhookId
            ? {
                ...w,
                lastPing: result.success
                  ? `Just now (HTTP ${result.status} • ${result.latencyMs}ms)`
                  : `Failed (${result.status ? `HTTP ${result.status}` : 'Network Error'})`,
              }
            : w
        );
        saveCloudConfigToStore({ webhooks: nextWebhooks });
      }
    }

    erpStore.addAuditLog({
      action: result.success ? 'WEBHOOK_TEST_DELIVERED' : 'WEBHOOK_TEST_FAILED',
      entity: 'CloudIntegration',
      entityId: webhookId || url,
      moduleName: 'Cloud Integration',
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: `${url} -> ${result.message}`,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
