import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import {
  getCloudConfigFromStore,
  saveCloudConfigToStore,
  sanitizeCloudConfigForClient,
  testS3CompatibleStorage,
} from '@/lib/services/cloud-integration-server';
import { erpStore } from '@/lib/db/store';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const providerId = body.providerId as 'aws' | 'gcp' | 'azure' | 'r2';
    const stored = getCloudConfigFromStore();
    const storedProvider = stored?.providers?.find((p) => p.id === providerId);

    const endpoint = body.endpoint ?? storedProvider?.endpoint ?? '';
    const region = body.region ?? storedProvider?.region ?? 'us-east-1';
    const bucket = body.bucket ?? storedProvider?.bucket ?? '';
    const accessKeyId = body.accessKeyId ?? storedProvider?.accessKeyId;
    const incomingSecret =
      body.secretAccessKey && body.secretAccessKey !== '••••••••'
        ? body.secretAccessKey
        : undefined;
    const secretAccessKey = incomingSecret || storedProvider?.secretAccessKey;

    const result = await testS3CompatibleStorage({
      endpoint,
      region,
      bucket,
      accessKeyId,
      secretAccessKey,
    });

    // Persist updated status & credentials if stored config exists
    let updatedClientData = null;
    if (stored) {
      const updatedProviders = stored.providers.map((p) =>
        p.id === providerId
          ? {
              ...p,
              endpoint,
              region,
              bucket,
              accessKeyId,
              secretAccessKey,
              status: result.success ? ('connected' as const) : ('unconfigured' as const),
              lastCheckedAt: new Date().toISOString(),
            }
          : p
      );
      const saved = saveCloudConfigToStore({ providers: updatedProviders });
      updatedClientData = sanitizeCloudConfigForClient(saved);
    }

    erpStore.addAuditLog({
      action: result.success ? 'CLOUD_HANDSHAKE_OK' : 'CLOUD_HANDSHAKE_FAILED',
      entity: 'CloudIntegration',
      entityId: providerId || 'storage',
      moduleName: 'Cloud Integration',
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: result.message,
    });

    return NextResponse.json({
      success: result.success,
      status: result.status,
      latencyMs: result.latencyMs,
      message: result.message,
      data: updatedClientData,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
