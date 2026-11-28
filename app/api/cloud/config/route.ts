import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import {
  getCloudConfigFromStore,
  sanitizeCloudConfigForClient,
  saveCloudConfigToStore,
} from '@/lib/services/cloud-integration-server';
import { erpStore } from '@/lib/db/store';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const cfg = getCloudConfigFromStore();
    return NextResponse.json({
      success: true,
      data: cfg ? sanitizeCloudConfigForClient(cfg) : null,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const payload = body.data || body;
    const saved = saveCloudConfigToStore({
      providers: payload.providers,
      webhooks: payload.webhooks,
      apiKeys: payload.apiKeys,
      newRawKey: body.newRawKey,
    });

    erpStore.addAuditLog({
      action: 'CLOUD_CONFIG_UPDATED',
      entity: 'CloudIntegration',
      entityId: 'global',
      moduleName: 'Cloud Integration',
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: 'Updated Cloud Integration storage, webhook, or API key settings.',
    });

    return NextResponse.json({
      success: true,
      data: sanitizeCloudConfigForClient(saved),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}
