import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/server-auth';
import {
  localBackupScheduler,
  AutoSaveFrequency,
  BackupSaveMode,
} from '@/lib/db/local-backup-scheduler';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const config = localBackupScheduler.getConfig();
    const files = localBackupScheduler.listSavedFiles(config.saveDirectory);
    const browseRoot = localBackupScheduler.browseDirectory(config.saveDirectory);

    return NextResponse.json({
      success: true,
      config,
      files,
      isServerless: localBackupScheduler.isServerlessEnvironment(),
      quickPaths: browseRoot.quickPaths,
      drives: browseRoot.drives,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to read PC save location settings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'save_config');

    if (action === 'browse') {
      const result = localBackupScheduler.browseDirectory(
        typeof body.path === 'string' ? body.path : undefined
      );
      return NextResponse.json({ success: true, ...result });
    }

    if (action === 'create_folder') {
      const parentPath = typeof body.parentPath === 'string' ? body.parentPath : '';
      const folderName = typeof body.folderName === 'string' ? body.folderName : '';
      const created = localBackupScheduler.createSubfolder(parentPath, folderName);
      if (!created.ok) {
        return NextResponse.json({ success: false, error: created.error }, { status: 400 });
      }
      const browse = localBackupScheduler.browseDirectory(created.fullPath);
      return NextResponse.json({
        success: true,
        createdPath: created.fullPath,
        ...browse,
      });
    }

    if (action === 'test_path') {
      const validation = localBackupScheduler.validateDirectory(
        typeof body.saveDirectory === 'string' ? body.saveDirectory : ''
      );
      return NextResponse.json({
        success: validation.valid,
        ...validation,
      });
    }

    if (action === 'save_now') {
      // If user also passed a saveDirectory override in the form, save config first if changed
      if (typeof body.saveDirectory === 'string' && body.saveDirectory.trim()) {
        const current = localBackupScheduler.getConfig();
        if (body.saveDirectory.trim() !== current.saveDirectory) {
          const updated = localBackupScheduler.updateConfig({
            saveDirectory: body.saveDirectory.trim(),
          });
          if (!updated.ok) {
            return NextResponse.json({ success: false, error: updated.error }, { status: 400 });
          }
        }
      }

      const result = await localBackupScheduler.saveNow(
        'manual',
        auth.user?.name || 'Host Administrator'
      );
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error, config: result.config },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Database saved to ${result.filePath} (${result.sizeKB} KB)`,
        fileName: result.fileName,
        filePath: result.filePath,
        sizeKB: result.sizeKB,
        timestamp: result.timestamp,
        config: result.config,
        files: localBackupScheduler.listSavedFiles(result.config.saveDirectory),
      });
    }

    // Default: save_config
    const validFrequencies: AutoSaveFrequency[] = [
      'every_5m',
      'every_15m',
      'every_30m',
      'hourly',
      'every_6h',
      'every_12h',
      'daily',
      'custom',
    ];
    const frequency: AutoSaveFrequency = validFrequencies.includes(body.frequency)
      ? body.frequency
      : 'hourly';
    const saveMode: BackupSaveMode =
      body.saveMode === 'overwrite_latest' ? 'overwrite_latest' : 'rolling_and_latest';

    const updated = localBackupScheduler.updateConfig({
      enabled: Boolean(body.enabled),
      saveDirectory: typeof body.saveDirectory === 'string' ? body.saveDirectory : undefined,
      frequency,
      customIntervalMinutes:
        body.customIntervalMinutes !== undefined ? Number(body.customIntervalMinutes) : undefined,
      saveMode,
      maxRetentionCount:
        body.maxRetentionCount !== undefined ? Number(body.maxRetentionCount) : undefined,
    });

    if (!updated.ok) {
      return NextResponse.json(
        { success: false, error: updated.error, config: updated.config },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: updated.config.enabled
        ? `PC save location & auto-save schedule active (${updated.config.saveDirectory})`
        : `PC save location updated (${updated.config.saveDirectory}). Auto-save is paused.`,
      config: updated.config,
      files: localBackupScheduler.listSavedFiles(updated.config.saveDirectory),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update PC save location.' },
      { status: 500 }
    );
  }
}
