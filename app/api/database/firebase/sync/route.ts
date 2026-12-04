import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/server-auth';
import { isAdminRole } from '@/lib/auth/jwt';
import { erpStore } from '@/lib/db/store';
import { firebaseSyncManager } from '@/lib/db/firebase-sync-manager';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    if (!isAdminRole(user.role) && !user.isSuperAdmin) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Super Admin / Admin privileges required.' },
        { status: 403 }
      );
    }

    await erpStore.waitForReady();
    const body = await req.json().catch(() => ({}));
    const direction = body?.direction === 'pull' ? 'pull' : 'push';

    if (direction === 'push') {
      const snapshot = erpStore.getOperationalSnapshotForCloudSync();
      const result = await firebaseSyncManager.pushFullSnapshot(snapshot);
      if (!result.ok) {
        return NextResponse.json(
          {
            success: false,
            error: result.error || 'Failed to push data to Firebase Firestore.',
            config: firebaseSyncManager.getSanitizedConfig(),
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        direction: 'push',
        modulesSynced: result.modulesSynced,
        recordsSynced: result.recordsSynced,
        durationMs: result.durationMs,
        message: `Pushed ${result.recordsSynced} records across ${result.modulesSynced} modules to Firebase Firestore in ${(result.durationMs / 1000).toFixed(1)}s.`,
        config: firebaseSyncManager.getSanitizedConfig(),
      });
    }

    // PULL & RESTORE FROM FIRESTORE
    const pulled = await firebaseSyncManager.pullFullSnapshot();
    if (!pulled.ok) {
      return NextResponse.json(
        {
          success: false,
          error: pulled.error || 'Failed to pull data from Firebase Firestore.',
          config: firebaseSyncManager.getSanitizedConfig(),
        },
        { status: 400 }
      );
    }

    await erpStore.applyCloudPullSnapshot(pulled, user);

    return NextResponse.json({
      success: true,
      direction: 'pull',
      modulesLoaded: pulled.modulesLoaded,
      recordsLoaded: pulled.recordsLoaded,
      durationMs: pulled.durationMs,
      message: `Pulled ${pulled.recordsLoaded} records across ${pulled.modulesLoaded} modules from Firebase Firestore in ${(pulled.durationMs / 1000).toFixed(1)}s.`,
      config: firebaseSyncManager.getSanitizedConfig(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Firebase sync failed.' },
      { status: 500 }
    );
  }
}
