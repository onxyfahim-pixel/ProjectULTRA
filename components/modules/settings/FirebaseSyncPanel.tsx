'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  Save,
  Zap,
  Upload,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import { clearBrowserErpDataCaches } from '@/lib/db/client-reset-utils';
import { useErpFeedback } from '@/components/ui/ErpFeedbackProvider';

interface SanitizedConfig {
  enabled: boolean;
  autoSync: boolean;
  authMode: 'service_account' | 'web_api_key';
  projectId: string;
  workspaceId: string;
  clientEmail: string;
  hasPrivateKey: boolean;
  hasApiKey: boolean;
  isConfigured: boolean;
  fromEnv: boolean;
  lastSyncedAt: string | null;
  lastSyncDirection: 'push' | 'pull' | 'auto' | null;
  lastSyncRecords: number;
  lastError: string | null;
}

interface FirebaseSyncPanelProps {
  onAfterPull?: () => void;
}

export function FirebaseSyncPanel({ onAfterPull }: FirebaseSyncPanelProps) {
  const { confirmAction } = useErpFeedback();
  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<SanitizedConfig | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [authMode, setAuthMode] = useState<'service_account' | 'web_api_key'>('service_account');
  const [projectId, setProjectId] = useState('');
  const [workspaceId, setWorkspaceId] = useState('main-factory');
  const [clientEmail, setClientEmail] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showSecrets, setShowSecrets] = useState(false);
  const [showNetlifyGuide, setShowNetlifyGuide] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/database/firebase', {
        headers: getClientAuthHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.config) {
          const c: SanitizedConfig = json.config;
          setConfig(c);
          setEnabled(c.enabled);
          setAutoSync(c.autoSync);
          setAuthMode(c.authMode);
          setProjectId(c.projectId || '');
          setWorkspaceId(c.workspaceId || 'main-factory');
          setClientEmail(c.clientEmail || '');
        }
      }
    } catch {
      // ignore initial fetch errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleUploadServiceAccountJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
          setFeedback({
            type: 'error',
            text: 'JSON file is missing project_id, client_email, or private_key.',
          });
          return;
        }
        setAuthMode('service_account');
        setProjectId(parsed.project_id);
        setClientEmail(parsed.client_email);
        setPrivateKey(parsed.private_key);
        setEnabled(true);
        setFeedback({
          type: 'info',
          text: `Loaded Service Account for project "${parsed.project_id}". Click Save Config or Test Connection.`,
        });
      } catch {
        setFeedback({ type: 'error', text: 'Invalid JSON file selected.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/firebase', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'save',
          enabled,
          autoSync,
          authMode,
          projectId,
          workspaceId,
          clientEmail,
          privateKey: privateKey.trim() || undefined,
          apiKey: apiKey.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setConfig(json.config);
        setPrivateKey('');
        setApiKey('');
        setFeedback({
          type: 'success',
          text: json.message || 'Firebase Firestore configuration saved.',
        });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Failed to save Firebase config.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Network error saving config.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/firebase', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({
          action: 'test',
          enabled,
          autoSync,
          authMode,
          projectId,
          workspaceId,
          clientEmail,
          privateKey: privateKey.trim() || undefined,
          apiKey: apiKey.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.config) setConfig(json.config);
      if (res.ok && json.ok) {
        setFeedback({ type: 'success', text: json.message });
      } else {
        setFeedback({ type: 'error', text: json.message || json.error || 'Connection test failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Connection test failed.' });
    } finally {
      setTesting(false);
    }
  };

  const handlePushToFirebase = async () => {
    setPushing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/firebase/sync', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({ direction: 'push' }),
      });
      const json = await res.json();
      if (json.config) setConfig(json.config);
      if (res.ok && json.success) {
        setFeedback({ type: 'success', text: json.message });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Push to Firebase failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Push to Firebase failed.' });
    } finally {
      setPushing(false);
    }
  };

  const handlePullFromFirebase = async () => {
    const confirmed = await confirmAction({
      title: 'Pull & Restore from Firebase Firestore?',
      message:
        'This will pull all per-record module documents from your Firestore workspace and hydrate your local ERP database.',
      confirmLabel: 'Pull from Firestore',
    });
    if (!confirmed) return;

    setPulling(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/database/firebase/sync', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({ direction: 'pull' }),
      });
      const json = await res.json();
      if (json.config) setConfig(json.config);
      if (res.ok && json.success) {
        clearBrowserErpDataCaches('defaults');
        setFeedback({ type: 'success', text: json.message });
        onAfterPull?.();
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
        window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
        window.dispatchEvent(new CustomEvent('erp_inspection_records_updated'));
      } else {
        setFeedback({ type: 'error', text: json.error || 'Pull from Firebase failed.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Pull from Firebase failed.' });
    } finally {
      setPulling(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-amber-200/80 dark:border-amber-900/50 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-5 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border-b border-amber-200/60 dark:border-amber-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/20">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                Firebase Firestore Cloud Database Sync
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                  config?.isConfigured && config?.enabled
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                {config?.isConfigured && config?.enabled
                  ? config.autoSync
                    ? '✓ Firestore Auto-Sync Active'
                    : '✓ Firestore Connected (Manual)'
                  : 'Not Configured'}
              </span>
              {config?.fromEnv && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  ENV Managed
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Per-record cloud sync (<code className="font-mono text-[11px]">erp_workspaces/&#123;id&#125;/modules/&#123;key&#125;/records/&#123;docId&#125;</code>) — built for Netlify &amp; multi-device live operations.
            </p>
          </div>
        </div>

        {config?.lastSyncedAt && (
          <div className="text-right text-[11px] text-slate-500 shrink-0">
            <div className="font-semibold text-slate-700 dark:text-slate-300">
              Last Sync ({config.lastSyncDirection || 'sync'})
            </div>
            <div className="font-mono text-[10px]">
              {new Date(config.lastSyncedAt).toLocaleString()}
              {config.lastSyncRecords ? ` • ${config.lastSyncRecords} recs` : ''}
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : feedback.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Mode & Toggles Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
          <div className="inline-flex p-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setAuthMode('service_account')}
              className={`px-3 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                authMode === 'service_account'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Service Account (Recommended)
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('web_api_key')}
              className={`px-3 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                authMode === 'web_api_key'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Web API Key
            </button>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>Enable Firestore</span>
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>Auto-Sync Every Save / Delete</span>
            </label>
          </div>
        </div>

        {/* Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Firebase Project ID <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder="e.g. garments-qms-erp-prod"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Factory Workspace ID
            </label>
            <input
              type="text"
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              placeholder="main-factory"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
            />
          </div>

          {authMode === 'service_account' ? (
            <>
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50">
                <div className="text-[11px] text-amber-900 dark:text-amber-200 font-medium">
                  Upload your downloaded Firebase Service Account <code className="font-mono font-bold">.json</code> key file to auto-fill Project ID, Client Email &amp; Private Key.
                </div>
                <div>
                  <input
                    ref={jsonFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleUploadServiceAccountJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => jsonFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import Service Account JSON</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Service Account Client Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="firebase-adminsdk-xxx@project.iam.gserviceaccount.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Private Key (PEM) {config?.hasPrivateKey && <span className="text-emerald-600 font-mono">(Saved ✓)</span>}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowSecrets((v) => !v)}
                    className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showSecrets ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showSecrets ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  placeholder={
                    config?.hasPrivateKey
                      ? '•••••••• (leave blank to keep existing key)'
                      : '-----BEGIN PRIVATE KEY-----...'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                />
              </div>
            </>
          ) : (
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Firebase Web API Key {config?.hasApiKey && <span className="text-emerald-600 font-mono">(Saved ✓)</span>}
                </label>
                <button
                  type="button"
                  onClick={() => setShowSecrets((v) => !v)}
                  className="text-[10px] font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
                >
                  {showSecrets ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showSecrets ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                type={showSecrets ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={config?.hasApiKey ? '•••••••• (leave blank to keep saved key)' : 'AIzaSy...'}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Config'}</span>
            </button>

            <button
              type="button"
              onClick={handleTest}
              disabled={testing || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? 'Testing...' : 'Test Connection'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePushToFirebase}
              disabled={pushing || pulling || !config?.isConfigured}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs disabled:opacity-40 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{pushing ? 'Pushing Records...' : 'Push Local → Firestore'}</span>
            </button>

            <button
              type="button"
              onClick={handlePullFromFirebase}
              disabled={pulling || pushing || !config?.isConfigured}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-40 cursor-pointer"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              <span>{pulling ? 'Pulling Records...' : 'Pull Firestore → Local'}</span>
            </button>
          </div>
        </div>

        {/* Netlify Environment Variables Helper */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowNetlifyGuide((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Netlify Production Deployment — Environment Variables Guide</span>
            </span>
            {showNetlifyGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showNetlifyGuide && (
            <div className="px-3.5 pb-3 pt-1 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5 border-t border-slate-200 dark:border-slate-700">
              <p>
                For permanent cloud persistence on <strong>Netlify</strong> (without committing keys to GitHub), add these environment variables in <em>Site Configuration → Environment Variables</em>:
              </p>
              <pre className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-[10.5px] overflow-x-auto">
{`FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"
FIREBASE_WORKSPACE_ID=main-factory
FIREBASE_AUTO_SYNC=true`}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
