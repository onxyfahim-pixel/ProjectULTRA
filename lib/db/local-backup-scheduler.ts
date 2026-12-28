import fs from 'fs';
import os from 'os';
import path from 'path';
import { erpStore } from './store';

export type AutoSaveFrequency =
  | 'every_5m'
  | 'every_15m'
  | 'every_30m'
  | 'hourly'
  | 'every_6h'
  | 'every_12h'
  | 'daily'
  | 'custom';

export type BackupSaveMode = 'rolling_and_latest' | 'overwrite_latest';

export interface LocalBackupConfig {
  enabled: boolean;
  saveDirectory: string;
  frequency: AutoSaveFrequency;
  customIntervalMinutes: number;
  saveMode: BackupSaveMode;
  maxRetentionCount: number;
  lastSavedAt: string | null;
  lastSavedFile: string | null;
  lastSavedSizeKB: string | null;
  lastError: string | null;
  nextScheduledAt: string | null;
  totalAutoSaves: number;
  updatedAt: string | null;
}

export interface SavedBackupFileInfo {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  sizeKB: string;
  createdAt: string;
}

export interface DirectoryBrowseResult {
  currentPath: string;
  parentPath: string | null;
  directories: { name: string; fullPath: string }[];
  quickPaths: { label: string; fullPath: string }[];
  drives: string[];
}

const MODULE_KEY = 'local_backup_config';
const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
);
const DEFAULT_BACKUP_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'garments-erp-data', 'backups')
  : path.join(process.cwd(), 'data', 'backups');
const CONFIG_FILE = IS_SERVERLESS
  ? path.join('/tmp', 'garments-erp-data', '.local-backup-config.json')
  : path.join(process.cwd(), 'data', '.local-backup-config.json');

export function getIntervalMinutes(frequency: AutoSaveFrequency, customIntervalMinutes: number): number {
  switch (frequency) {
    case 'every_5m':
      return 5;
    case 'every_15m':
      return 15;
    case 'every_30m':
      return 30;
    case 'hourly':
      return 60;
    case 'every_6h':
      return 360;
    case 'every_12h':
      return 720;
    case 'daily':
      return 1440;
    case 'custom': {
      const n = Number(customIntervalMinutes);
      if (!Number.isFinite(n) || n < 1) return 30;
      return Math.min(10080, Math.max(1, Math.round(n)));
    }
    default:
      return 60;
  }
}

export function getFrequencyLabel(frequency: AutoSaveFrequency, customMinutes: number): string {
  switch (frequency) {
    case 'every_5m':
      return 'Every 5 minutes';
    case 'every_15m':
      return 'Every 15 minutes';
    case 'every_30m':
      return 'Every 30 minutes';
    case 'hourly':
      return 'Every 1 hour';
    case 'every_6h':
      return 'Every 6 hours';
    case 'every_12h':
      return 'Every 12 hours';
    case 'daily':
      return 'Daily (Every 24 hours)';
    case 'custom': {
      const mins = getIntervalMinutes('custom', customMinutes);
      if (mins >= 60 && mins % 60 === 0) {
        const hrs = mins / 60;
        return `Custom (Every ${hrs} ${hrs === 1 ? 'hour' : 'hours'})`;
      }
      return `Custom (Every ${mins} ${mins === 1 ? 'minute' : 'minutes'})`;
    }
    default:
      return 'Every 1 hour';
  }
}

function getAvailableDrives(): string[] {
  if (process.platform !== 'win32') {
    return ['/'];
  }
  const drives: string[] = [];
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    const root = `${letter}:\\`;
    try {
      if (fs.existsSync(root)) {
        drives.push(root);
      }
    } catch {
      // ignore inaccessible drive
    }
  }
  return drives.length > 0 ? drives : ['C:\\'];
}

function getQuickPaths(): { label: string; fullPath: string }[] {
  const home = os.homedir();
  const candidates = [
    { label: 'Project Backups', fullPath: DEFAULT_BACKUP_DIR },
    { label: 'Desktop', fullPath: path.join(home, 'Desktop') },
    { label: 'Documents', fullPath: path.join(home, 'Documents') },
    { label: 'Downloads', fullPath: path.join(home, 'Downloads') },
    { label: 'Home Folder', fullPath: home },
  ];
  return candidates.filter((c) => {
    try {
      return c.label === 'Project Backups' || fs.existsSync(c.fullPath);
    } catch {
      return false;
    }
  });
}

class LocalBackupScheduler {
  private config: LocalBackupConfig;
  private timer: NodeJS.Timeout | null = null;
  private isSaving = false;

  constructor() {
    this.config = this.loadConfig();
    if (process.env.NEXT_PHASE !== 'phase-production-build' && !IS_SERVERLESS) {
      this.rescheduleTimer();
    }
  }

  private getDefaultConfig(): LocalBackupConfig {
    return {
      enabled: false,
      saveDirectory: DEFAULT_BACKUP_DIR,
      frequency: 'hourly',
      customIntervalMinutes: 30,
      saveMode: 'rolling_and_latest',
      maxRetentionCount: 20,
      lastSavedAt: null,
      lastSavedFile: null,
      lastSavedSizeKB: null,
      lastError: null,
      nextScheduledAt: null,
      totalAutoSaves: 0,
      updatedAt: null,
    };
  }

  private loadConfig(): LocalBackupConfig {
    const defaults = this.getDefaultConfig();
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<LocalBackupConfig>;
        return {
          ...defaults,
          ...parsed,
          saveDirectory: parsed.saveDirectory?.trim() || defaults.saveDirectory,
        };
      }
    } catch {
      // fall through to module store
    }

    try {
      const fromStore = erpStore.getModuleData<Partial<LocalBackupConfig> | null>(MODULE_KEY, null);
      if (fromStore && typeof fromStore === 'object') {
        return {
          ...defaults,
          ...fromStore,
          saveDirectory: fromStore.saveDirectory?.trim() || defaults.saveDirectory,
        };
      }
    } catch {
      // ignore
    }

    return defaults;
  }

  private persistConfig(): void {
    try {
      const dir = path.dirname(CONFIG_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch {
      // ignore in read-only env
    }

    try {
      erpStore.saveModuleData(MODULE_KEY, this.config);
    } catch {
      // ignore
    }
  }

  public getConfig(): LocalBackupConfig {
    return { ...this.config };
  }

  public isServerlessEnvironment(): boolean {
    return IS_SERVERLESS;
  }

  public validateDirectory(rawPath: string): {
    valid: boolean;
    resolvedPath: string;
    exists: boolean;
    writable: boolean;
    fileCount: number;
    error?: string;
  } {
    const trimmed = (rawPath || '').trim();
    if (!trimmed) {
      return {
        valid: false,
        resolvedPath: '',
        exists: false,
        writable: false,
        fileCount: 0,
        error: 'Please enter a valid folder path on your PC.',
      };
    }

    const resolvedPath = path.resolve(trimmed);

    try {
      const existed = fs.existsSync(resolvedPath);
      if (!existed) {
        fs.mkdirSync(resolvedPath, { recursive: true });
      } else {
        const stat = fs.statSync(resolvedPath);
        if (!stat.isDirectory()) {
          return {
            valid: false,
            resolvedPath,
            exists: true,
            writable: false,
            fileCount: 0,
            error: 'The selected path is a file, not a folder. Please choose a directory.',
          };
        }
      }

      // Probe write permission
      const probeFile = path.join(resolvedPath, `.erp-write-probe-${Date.now()}.tmp`);
      fs.writeFileSync(probeFile, 'ok', 'utf-8');
      fs.unlinkSync(probeFile);

      const files = fs
        .readdirSync(resolvedPath)
        .filter((f) => f.endsWith('.json') && f.startsWith('erp-'));

      return {
        valid: true,
        resolvedPath,
        exists: true,
        writable: true,
        fileCount: files.length,
      };
    } catch (err: any) {
      return {
        valid: false,
        resolvedPath,
        exists: false,
        writable: false,
        fileCount: 0,
        error: err?.message || 'Unable to access or write to this folder path.',
      };
    }
  }

  public updateConfig(patch: Partial<LocalBackupConfig>): {
    ok: boolean;
    config: LocalBackupConfig;
    error?: string;
  } {
    const targetDir =
      typeof patch.saveDirectory === 'string' && patch.saveDirectory.trim()
        ? patch.saveDirectory.trim()
        : this.config.saveDirectory;

    const validation = this.validateDirectory(targetDir);
    if (!validation.valid) {
      return {
        ok: false,
        config: this.getConfig(),
        error: validation.error || 'Selected folder path is not writable.',
      };
    }

    const nextFrequency: AutoSaveFrequency = patch.frequency || this.config.frequency;
    const nextCustomMins =
      patch.customIntervalMinutes !== undefined
        ? Math.min(10080, Math.max(1, Math.round(Number(patch.customIntervalMinutes) || 30)))
        : this.config.customIntervalMinutes;
    const nextRetention =
      patch.maxRetentionCount !== undefined
        ? Math.min(200, Math.max(1, Math.round(Number(patch.maxRetentionCount) || 20)))
        : this.config.maxRetentionCount;

    this.config = {
      ...this.config,
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : this.config.enabled,
      saveDirectory: validation.resolvedPath,
      frequency: nextFrequency,
      customIntervalMinutes: nextCustomMins,
      saveMode: patch.saveMode === 'overwrite_latest' ? 'overwrite_latest' : 'rolling_and_latest',
      maxRetentionCount: nextRetention,
      lastError: null,
      updatedAt: new Date().toISOString(),
    };

    this.rescheduleTimer();
    this.persistConfig();

    return { ok: true, config: this.getConfig() };
  }

  private rescheduleTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    if (!this.config.enabled) {
      this.config.nextScheduledAt = null;
      return;
    }

    const minutes = getIntervalMinutes(this.config.frequency, this.config.customIntervalMinutes);
    const intervalMs = minutes * 60 * 1000;
    this.config.nextScheduledAt = new Date(Date.now() + intervalMs).toISOString();

    this.timer = setInterval(() => {
      void this.saveNow('auto', 'Auto-Save Scheduler');
    }, intervalMs);

    if (this.timer.unref) {
      this.timer.unref();
    }
  }

  public async saveNow(
    trigger: 'manual' | 'auto' = 'manual',
    performedBy = 'Host Administrator'
  ): Promise<{
    ok: boolean;
    fileName?: string;
    filePath?: string;
    sizeKB?: string;
    timestamp?: string;
    config: LocalBackupConfig;
    error?: string;
  }> {
    if (this.isSaving) {
      return {
        ok: false,
        config: this.getConfig(),
        error: 'A database save is already in progress. Please wait a moment.',
      };
    }

    this.isSaving = true;
    try {
      const validation = this.validateDirectory(this.config.saveDirectory);
      if (!validation.valid) {
        this.config.lastError = validation.error || 'Target folder is not writable.';
        this.persistConfig();
        return {
          ok: false,
          config: this.getConfig(),
          error: this.config.lastError,
        };
      }

      const targetDir = validation.resolvedPath;
      const now = new Date();
      const iso = now.toISOString();
      const safeStamp = iso.replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);

      const snapshot = {
        version: 2,
        backupCreatedAt: iso,
        backupTrigger: trigger,
        hostSystem: 'Garments ERP Host Center',
        databaseEngine: erpStore.isMysqlActive() ? 'MySQL Server 8.0+' : 'Local JSON Disk',
        saveDirectory: targetDir,
        inventory: erpStore.getInventory(),
        inspections: erpStore.getInspections(),
        productionOrders: erpStore.getProductionOrders(),
        productionRecords: erpStore.getProductionRecords(),
        buyerOrders: erpStore.getBuyerOrders(),
        auditLogs: erpStore.getAuditLogs(),
        attachments: erpStore.getHydratedAttachmentsForBackup(),
        modulesData: (erpStore as any).modulesData || {},
        stats: erpStore.getDashboardStats(),
      };

      const content = JSON.stringify(snapshot, null, 2);

      // Always write/update erp-database-latest.json atomically
      const latestFileName = 'erp-database-latest.json';
      const latestPath = path.join(targetDir, latestFileName);
      const tempLatest = `${latestPath}.tmp.${Date.now()}`;
      fs.writeFileSync(tempLatest, content, 'utf-8');
      try {
        fs.renameSync(tempLatest, latestPath);
      } catch {
        fs.copyFileSync(tempLatest, latestPath);
        try {
          fs.unlinkSync(tempLatest);
        } catch {
          // ignore
        }
      }

      let primaryFileName = latestFileName;
      let primaryFilePath = latestPath;

      if (this.config.saveMode === 'rolling_and_latest') {
        const stampedName = `erp-backup-${safeStamp}.json`;
        const stampedPath = path.join(targetDir, stampedName);
        fs.writeFileSync(stampedPath, content, 'utf-8');
        primaryFileName = stampedName;
        primaryFilePath = stampedPath;

        // Prune old timestamped backups beyond maxRetentionCount
        try {
          const stampedFiles = fs
            .readdirSync(targetDir)
            .filter((f) => /^erp-backup-.*\.json$/i.test(f))
            .map((f) => {
              const full = path.join(targetDir, f);
              return { name: f, full, mtime: fs.statSync(full).mtimeMs };
            })
            .sort((a, b) => b.mtime - a.mtime);

          const maxKeep = Math.max(1, this.config.maxRetentionCount || 20);
          if (stampedFiles.length > maxKeep) {
            for (const old of stampedFiles.slice(maxKeep)) {
              try {
                fs.unlinkSync(old.full);
              } catch {
                // ignore
              }
            }
          }
        } catch {
          // ignore prune errors
        }
      }

      const stats = fs.statSync(primaryFilePath);
      const sizeKB = (stats.size / 1024).toFixed(1);

      this.config.lastSavedAt = iso;
      this.config.lastSavedFile = primaryFileName;
      this.config.lastSavedSizeKB = sizeKB;
      this.config.lastError = null;
      if (trigger === 'auto') {
        this.config.totalAutoSaves = (this.config.totalAutoSaves || 0) + 1;
      }
      if (this.config.enabled) {
        const minutes = getIntervalMinutes(this.config.frequency, this.config.customIntervalMinutes);
        this.config.nextScheduledAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
      }
      this.persistConfig();

      try {
        erpStore.addAuditLog({
          action: trigger === 'auto' ? 'DATABASE_AUTOSAVE_COMPLETED' : 'DATABASE_SAVED_TO_PC',
          entity: 'SystemBackup',
          entityId: primaryFileName,
          performedBy,
          userRole: 'ADMIN',
          details: `Saved full database (${sizeKB} KB) to ${primaryFilePath}`,
        });
      } catch {
        // ignore audit log errors
      }

      return {
        ok: true,
        fileName: primaryFileName,
        filePath: primaryFilePath,
        sizeKB,
        timestamp: iso,
        config: this.getConfig(),
      };
    } catch (err: any) {
      this.config.lastError = err?.message || 'Failed to save database to target folder.';
      this.persistConfig();
      return {
        ok: false,
        config: this.getConfig(),
        error: this.config.lastError || undefined,
      };
    } finally {
      this.isSaving = false;
    }
  }

  public listSavedFiles(dirOverride?: string): SavedBackupFileInfo[] {
    const targetDir = path.resolve((dirOverride || this.config.saveDirectory || DEFAULT_BACKUP_DIR).trim());
    try {
      if (!fs.existsSync(targetDir)) return [];
      return fs
        .readdirSync(targetDir)
        .filter((f) => f.toLowerCase().endsWith('.json'))
        .map((fileName) => {
          const filePath = path.join(targetDir, fileName);
          const stats = fs.statSync(filePath);
          return {
            fileName,
            filePath,
            sizeBytes: stats.size,
            sizeKB: (stats.size / 1024).toFixed(1),
            createdAt: stats.mtime.toISOString(),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 30);
    } catch {
      return [];
    }
  }

  public browseDirectory(requestedPath?: string): DirectoryBrowseResult {
    const drives = getAvailableDrives();
    const quickPaths = getQuickPaths();

    let currentPath = requestedPath?.trim()
      ? path.resolve(requestedPath.trim())
      : path.resolve(this.config.saveDirectory || DEFAULT_BACKUP_DIR);

    if (!fs.existsSync(currentPath)) {
      currentPath = fs.existsSync(os.homedir()) ? os.homedir() : drives[0];
    }

    let parentPath: string | null = path.dirname(currentPath);
    if (parentPath === currentPath) {
      parentPath = null;
    }

    const directories: { name: string; fullPath: string }[] = [];
    try {
      const entries = fs.readdirSync(currentPath, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith('$') || entry.name === 'System Volume Information') continue;
        directories.push({
          name: entry.name,
          fullPath: path.join(currentPath, entry.name),
        });
      }
      directories.sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      // inaccessible folder
    }

    return {
      currentPath,
      parentPath,
      directories,
      quickPaths,
      drives,
    };
  }

  public createSubfolder(parentDir: string, folderName: string): { ok: boolean; fullPath?: string; error?: string } {
    const cleanName = (folderName || '').trim().replace(/[<>:"/\\|?*]/g, '');
    if (!cleanName) {
      return { ok: false, error: 'Please enter a valid folder name.' };
    }
    const target = path.join(path.resolve(parentDir), cleanName);
    try {
      fs.mkdirSync(target, { recursive: true });
      return { ok: true, fullPath: target };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to create folder.' };
    }
  }
}

const globalForLocalBackup = globalThis as unknown as {
  __erpLocalBackupScheduler?: LocalBackupScheduler;
};

if (!globalForLocalBackup.__erpLocalBackupScheduler) {
  globalForLocalBackup.__erpLocalBackupScheduler = new LocalBackupScheduler();
}

export const localBackupScheduler = globalForLocalBackup.__erpLocalBackupScheduler;
