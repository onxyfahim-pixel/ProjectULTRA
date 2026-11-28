import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import { erpStore } from '@/lib/db/store';
import {
  getCloudConfigFromStore,
  saveCloudConfigToStore,
  sanitizeCloudConfigForClient,
  uploadBackupToS3Compatible,
} from '@/lib/services/cloud-integration-server';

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

    const snapshot = {
      version: 2,
      backupCreatedAt: new Date().toISOString(),
      hostSystem: 'Garments QMS ERP Host Center',
      databaseEngine: erpStore.isMysqlActive() ? 'MySQL Server 8.0+' : 'Local JSON Disk',
      inventory: erpStore.getInventory(),
      inspections: erpStore.getInspections(),
      productionOrders: erpStore.getProductionOrders(),
      productionRecords: erpStore.getProductionRecords(),
      buyerOrders: erpStore.getBuyerOrders(),
      auditLogs: erpStore.getAuditLogs(),
      modulesData: (erpStore as any).modulesData || {},
      stats: erpStore.getDashboardStats(),
    };

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const objectKey = `backups/erp-backup-${timestamp}.json`;

    const result = await uploadBackupToS3Compatible({
      endpoint,
      region,
      bucket,
      accessKeyId,
      secretAccessKey,
      objectKey,
      body: JSON.stringify(snapshot),
    });

    let updatedClientData = null;
    if (result.success && stored) {
      const updatedProviders = stored.providers.map((p) =>
        p.id === providerId
          ? {
              ...p,
              status: 'connected' as const,
              lastBackupAt: new Date().toISOString(),
              lastBackupKey: objectKey,
            }
          : p
      );
      const saved = saveCloudConfigToStore({ providers: updatedProviders });
      updatedClientData = sanitizeCloudConfigForClient(saved);
    }

    erpStore.addAuditLog({
      action: result.success ? 'CLOUD_BACKUP_UPLOADED' : 'CLOUD_BACKUP_FAILED',
      entity: 'CloudIntegration',
      entityId: providerId || 'backup',
      moduleName: 'Cloud Integration',
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: result.message,
    });

    return NextResponse.json({
      success: result.success,
      status: result.status,
      latencyMs: result.latencyMs,
      key: result.key,
      sizeKB: (result.sizeBytes / 1024).toFixed(1),
      message: result.message,
      data: updatedClientData,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
