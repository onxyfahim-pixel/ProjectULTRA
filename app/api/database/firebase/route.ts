import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/server-auth';
import { isAdminRole } from '@/lib/auth/jwt';
import { firebaseSyncManager, FirebaseSyncConfig } from '@/lib/db/firebase-sync-manager';

function requireAdmin(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.errorResponse) return { errorResponse: auth.errorResponse };
  const user = auth.user;
  if (!isAdminRole(user.role) && !user.isSuperAdmin) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Super Admin / Admin privileges required.' },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    return NextResponse.json({
      success: true,
      config: firebaseSyncManager.getSanitizedConfig(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to read Firebase config.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const action = body?.action || 'save';

    // Support pasting full Firebase Service Account JSON directly
    let parsedSa: { project_id?: string; client_email?: string; private_key?: string } = {};
    if (typeof body?.serviceAccountJson === 'string' && body.serviceAccountJson.trim()) {
      try {
        parsedSa = JSON.parse(body.serviceAccountJson.trim());
      } catch {
        return NextResponse.json(
          { success: false, error: 'Invalid Service Account JSON format.' },
          { status: 400 }
        );
      }
    }

    const patch: Partial<FirebaseSyncConfig> = {
      enabled: body?.enabled !== undefined ? Boolean(body.enabled) : undefined,
      autoSync: body?.autoSync !== undefined ? Boolean(body.autoSync) : undefined,
      authMode: body?.authMode === 'web_api_key' ? 'web_api_key' : 'service_account',
      projectId: parsedSa.project_id || body?.projectId,
      workspaceId: body?.workspaceId,
      clientEmail: parsedSa.client_email || body?.clientEmail,
      privateKey: parsedSa.private_key || body?.privateKey,
      apiKey: body?.apiKey,
    };

    if (action === 'test') {
      const result = await firebaseSyncManager.testConnection(patch);
      return NextResponse.json({
        success: result.ok,
        ...result,
        config: firebaseSyncManager.getSanitizedConfig(),
      });
    }

    const updated = firebaseSyncManager.updateConfig(patch);
    return NextResponse.json({
      success: true,
      message: 'Firebase Firestore configuration saved securely.',
      config: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to process Firebase request.' },
      { status: 500 }
    );
  }
}
