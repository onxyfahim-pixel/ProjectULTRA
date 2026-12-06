'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FolderOpen,
  HardDrive,
  Clock,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FolderPlus,
  ArrowUp,
  Folder,
  RefreshCw,
  ShieldCheck,
  FileJson,
  X,
  Play,
} from 'lucide-react';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';

type AutoSaveFrequency =
  | 'every_5m'
  | 'every_15m'
  | 'every_30m'
  | 'hourly'
  | 'every_6h'
  | 'every_12h'
  | 'daily'
  | 'custom';

type BackupSaveMode = 'rolling_and_latest' | 'overwrite_latest';

interface LocalBackupConfig {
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

interface SavedFileItem {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  sizeKB: string;
  createdAt: string;
}

interface BrowseState {
  currentPath: string;
  parentPath: string | null;
  directories: { name: string; fullPath: string }[];
  quickPaths: { label: string; fullPath: string }[];
  drives: string[];
}

const FREQUENCY_OPTIONS: { value: AutoSaveFrequency; label: string }[] = [
  { value: 'every_5m', label: 'Every 5 Minutes' },
  { value: 'every_15m', label: 'Every 15 Minutes' },
  { value: 'every_30m', label: 'Every 30 Minutes' },
  { value: 'hourly', label: 'Every 1 Hour (Recommended)' },
  { value: 'every_6h', label: 'Every 6 Hours' },
  { value: 'every_12h', label: 'Every 12 Hours' },
  { value: 'daily', label: 'Daily (Every 24 Hours)' },
  { value: 'custom', label: 'Custom Time Interval (Minutes)' },
];

export function LocalBackupLocationPanel() {
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingNow, setSavingNow] = useState(false);
  const [testingPath, setTestingPath] = useState(false);
  const [isServerless, setIsServerless] = useState(false);

  const [enabled, setEnabled] = useState(false);
  const [saveDirectory, setSaveDirectory] = useState('');
  const [frequency, setFrequency] = useState<AutoSaveFrequency>('hourly');
  const [customIntervalMinutes, setCustomIntervalMinutes] = useState<number>(30);
  const [saveMode, setSaveMode] = useState<BackupSaveMode>('rolling_and_latest');
  const [maxRetentionCount, setMaxRetentionCount] = useState<number>(20);

  const [statusMeta, setStatusMeta] = useState<LocalBackupConfig | null>(null);
  const [savedFiles, setSavedFiles] = useState<SavedFileItem[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // PC Folder Browser Modal state
  const [isBrowserOpen, setIsBrowserOpen] = useState(false);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseState, setBrowseState] = useState<BrowseState | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/database/save-location', {
        headers: getClientAuthHeaders(false),
      });
      const json = await res.json();
      if (res.ok && json.success && json.config) {
        const cfg: LocalBackupConfig = json.config;
        setEnabled(Boolean(cfg.enabled));
        setSaveDirectory(cfg.saveDirectory || '');
        setFrequency(cfg.frequency || 'hourly');
        setCustomIntervalMinutes(cfg.customIntervalMinutes || 30);
        setSaveMode(cfg.saveMode || 'rolling_and_latest');
        setMaxRetentionCount(cfg.maxRetentionCount || 20);
        setStatusMeta(cfg);
        setSavedFiles(Array.isArray(json.files) ? json.files : []);
        setIsServerless(Boolean(json.isServerless));
      }
    } catch {
      // ignore initial fetch error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const browseFolder = async (targetPath?: string) => {
    setBrowseLoading(true);
    try {
      const res = await fetch('/api/database/save-location', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'browse',
          path: targetPath ?? saveDirectory,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBrowseState({
          currentPath: json.currentPath,
          parentPath: json.parentPath,
          directories: json.directories || [],
          quickPaths: json.quickPaths || [],
          drives: json.drives || [],
        });
      }
    } catch {
      // ignore
    } finally {
      setBrowseLoading(false);
    }
  };

  const handleOpenBrowser = () => {
    setIsBrowserOpen(true);
    void browseFolder(saveDirectory);
  };

  const handleCreateSubfolder = async () => {
    if (!browseState?.currentPath || !newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      const res = await fetch('/api/database/save-location', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'create_folder',
          parentPath: browseState.currentPath,
          folderName: newFolderName.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNewFolderName('');
        setBrowseState({
          currentPath: json.currentPath,
          parentPath: json.parentPath,
          directories: json.directories || [],
          quickPaths: json.quickPaths || [],
          drives: json.drives || [],
        });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Could not create folder.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Could not create folder.' });
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleTestPath = async () => {
    if (!saveDirectory.trim()) {
      setFeedback({ type: 'error', text: 'Please enter or browse a folder path on your PC.' });
      return;
    }
    setTestingPath(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/save-location', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'test_path',
          saveDirectory: saveDirectory.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSaveDirectory(json.resolvedPath || saveDirectory.trim());
        setFeedback({
          type: 'success',
          text: `Folder verified & writable: ${json.resolvedPath} (${json.fileCount || 0} existing backup files)`,
        });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Folder is not accessible or not writable.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to verify folder path.' });
    } finally {
      setTestingPath(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/save-location', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'save_config',
          enabled,
          saveDirectory: saveDirectory.trim(),
          frequency,
          customIntervalMinutes: Number(customIntervalMinutes) || 30,
          saveMode,
          maxRetentionCount: Number(maxRetentionCount) || 20,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setStatusMeta(json.config);
        setSaveDirectory(json.config.saveDirectory);
        setSavedFiles(Array.isArray(json.files) ? json.files : []);
        setFeedback({ type: 'success', text: json.message || 'PC save location & auto-save settings saved.' });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Failed to save PC backup settings.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to save PC backup settings.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveDatabaseNow = async () => {
    setSavingNow(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/save-location', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'save_now',
          saveDirectory: saveDirectory.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setStatusMeta(json.config);
        setSavedFiles(Array.isArray(json.files) ? json.files : []);
        setFeedback({
          type: 'success',
          text: json.message || `Database saved to ${json.filePath}`,
        });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Failed to save database to PC folder.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to save database to PC folder.' });
    } finally {
      setSavingNow(false);
    }
  };

  const formatDateTime = (iso: string | null | undefined) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              PC Database Save Location &amp; Auto-Save Schedule
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Save complete ERP database snapshots to any folder, drive (D:\, E:\, USB), or NAS path on this PC automatically
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              statusMeta?.enabled
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                statusMeta?.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            />
            {statusMeta?.enabled ? 'Auto-Save Active' : 'Manual Only'}
          </span>
          <button
            type="button"
            onClick={loadConfig}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Refresh save location status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isServerless && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
          Running in cloud demo mode (Netlify/Vercel). On a local Host PC installation, you can point this to any local drive (e.g. <code className="font-mono font-bold">D:\ERP_Backups</code> or USB drive) for automatic scheduled saves.
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl flex items-start gap-2.5 text-xs font-semibold border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : feedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 break-all">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <form onSubmit={handleSaveConfig} className="space-y-4">
        {/* Target PC Folder Path */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            Database Save Folder Location (Any Path on PC)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <FolderOpen className="w-4 h-4 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={saveDirectory}
                onChange={(e) => setSaveDirectory(e.target.value)}
                placeholder="e.g. D:\GarmentsERP_Backups or C:\Users\Admin\Documents\ERP_DB"
                className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenBrowser}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Folder className="w-3.5 h-3.5" />
              Browse PC
            </button>

            <button
              type="button"
              onClick={handleTestPath}
              disabled={testingPath}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              {testingPath ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              )}
              Test Path
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Folder is created automatically if it does not exist yet. Supports local drives, external USB drives, or synced folders (OneDrive / Google Drive).
          </p>
        </div>

        {/* Auto-Save Toggle + Frequency + Save Mode */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
          {/* Enable Auto-Save Switch */}
          <div className="md:col-span-4 flex items-center justify-between md:flex-col md:items-start md:justify-center gap-2 pr-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                Auto-Save Database
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Automatically save snapshots on schedule
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                enabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Frequency Selector */}
          <div className="md:col-span-4 space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Auto-Save Frequency Time
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as AutoSaveFrequency)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {frequency === 'custom' && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  max={10080}
                  value={customIntervalMinutes}
                  onChange={(e) => setCustomIntervalMinutes(Math.max(1, Number(e.target.value) || 1))}
                  className="w-24 px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
                <span className="text-[11px] font-semibold text-slate-500">minutes (1 – 10,080)</span>
              </div>
            )}
          </div>

          {/* Save Mode & Retention */}
          <div className="md:col-span-4 space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              File Retention Mode
            </label>
            <select
              value={saveMode}
              onChange={(e) => setSaveMode(e.target.value as BackupSaveMode)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              <option value="rolling_and_latest">Timestamped History + Latest</option>
              <option value="overwrite_latest">Single Overwrite (Latest Only)</option>
            </select>

            {saveMode === 'rolling_and_latest' && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] font-semibold text-slate-500">Keep last</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={maxRetentionCount}
                  onChange={(e) => setMaxRetentionCount(Math.max(1, Math.min(200, Number(e.target.value) || 20)))}
                  className="w-16 px-2 py-1 text-xs font-mono font-bold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
                <span className="text-[11px] font-semibold text-slate-500">files</span>
              </div>
            )}
          </div>
        </div>

        {/* Status Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Last Saved</div>
            <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
              {formatDateTime(statusMeta?.lastSavedAt)}
            </div>
            {statusMeta?.lastSavedSizeKB && (
              <div className="text-[10px] font-mono text-slate-500 truncate">
                {statusMeta.lastSavedFile} ({statusMeta.lastSavedSizeKB} KB)
              </div>
            )}
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Next Auto-Save</div>
            <div className="font-bold text-indigo-700 dark:text-indigo-300 mt-0.5 truncate">
              {statusMeta?.enabled ? formatDateTime(statusMeta?.nextScheduledAt) : 'Paused (Manual Mode)'}
            </div>
            <div className="text-[10px] text-slate-500">
              {statusMeta?.totalAutoSaves || 0} scheduled saves completed
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Files in Target Folder</div>
            <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">
              {savedFiles.length} backup file{savedFiles.length === 1 ? '' : 's'}
            </div>
            <div className="text-[10px] text-slate-500 truncate" title={statusMeta?.saveDirectory}>
              {statusMeta?.saveDirectory || 'Not set'}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Location &amp; Schedule
          </button>

          <button
            type="button"
            onClick={handleSaveDatabaseNow}
            disabled={savingNow}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingNow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Save Database to PC Now
          </button>
        </div>
      </form>

      {/* Saved Files Preview in Target Location */}
      {savedFiles.length > 0 && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Recent Database Files in Selected PC Folder
          </div>
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
            {savedFiles.slice(0, 8).map((file) => (
              <div
                key={file.fileName}
                className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-white dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileJson className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {file.fileName}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-500">
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{file.sizeKB} KB</span>
                  <span className="hidden sm:inline">{formatDateTime(file.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PC Folder Browser Modal */}
      {isBrowserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-indigo-600" />
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Choose PC Folder for Database Saves
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsBrowserOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {/* Drives & Quick Shortcuts */}
              {browseState && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {browseState.drives.map((drive) => (
                    <button
                      key={drive}
                      type="button"
                      onClick={() => browseFolder(drive)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-mono font-bold hover:bg-indigo-100 cursor-pointer"
                    >
                      <HardDrive className="w-3 h-3" />
                      {drive}
                    </button>
                  ))}
                  {browseState.quickPaths.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => browseFolder(qp.fullPath)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Current Path + Up Button */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!browseState?.parentPath || browseLoading}
                  onClick={() => browseState?.parentPath && browseFolder(browseState.parentPath)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  Up
                </button>
                <div className="flex-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-100 truncate">
                  {browseState?.currentPath || 'Loading...'}
                </div>
              </div>

              {/* Create New Subfolder */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Create new folder here (e.g. ERP_Backups)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleCreateSubfolder}
                  disabled={!newFolderName.trim() || creatingFolder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-40 shrink-0"
                >
                  {creatingFolder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderPlus className="w-3.5 h-3.5" />}
                  New Folder
                </button>
              </div>

              {/* Subdirectory List */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                {browseLoading ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Reading PC folders...
                  </div>
                ) : browseState && browseState.directories.length > 0 ? (
                  browseState.directories.map((dir) => (
                    <button
                      key={dir.fullPath}
                      type="button"
                      onClick={() => browseFolder(dir.fullPath)}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                    >
                      <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="truncate">{dir.name}</span>
                    </button>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No subfolders inside this directory. You can select this folder directly or create a new one above.
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-500 truncate">
                Selected: {browseState?.currentPath || ''}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsBrowserOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (browseState?.currentPath) {
                      setSaveDirectory(browseState.currentPath);
                    }
                    setIsBrowserOpen(false);
                  }}
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  Select This Folder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
