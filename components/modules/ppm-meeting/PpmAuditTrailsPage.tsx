'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  Filter,
  Download,
  Calendar,
  User,
  Clock,
  History,
  FileSpreadsheet,
  ArrowRight,
  Eye,
  GitCommit,
  RefreshCw,
  Sparkles,
  Layers,
  AlertCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { AuditLog } from '@/lib/types/erp';
import {
  getStoredAuditLogs,
  exportAuditLogsToCsv,
  AUDIT_LOGS_UPDATED_EVENT,
} from '@/lib/services/audit-trail-service';

export function PpmAuditTrailsPage() {
  const [logs, setLogs] = useState<AuditLog[]>(() => {
    const all = getStoredAuditLogs();
    return all.filter(
      (l) =>
        l.entity === 'PpmMeeting' ||
        l.entity === 'PpmMeetingRecord' ||
        (l.moduleName && l.moduleName.toLowerCase().includes('ppm'))
    );
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [loading, setLoading] = useState(false);

  // Sync with live audit events and API
  const refreshLogs = async () => {
    setLoading(true);
    try {
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      const res = await fetch('/api/audit-logs', {
        headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.logs)) {
          const ppmLogs = data.logs.filter(
            (l: AuditLog) =>
              l.entity === 'PpmMeeting' ||
              l.entity === 'PpmMeetingRecord' ||
              (l.moduleName && l.moduleName.toLowerCase().includes('ppm'))
          );
          setLogs(ppmLogs);
          return;
        }
      }
    } catch {}
    // Fallback to local
    const local = getStoredAuditLogs();
    const ppmLocal = local.filter(
      (l) =>
        l.entity === 'PpmMeeting' ||
        l.entity === 'PpmMeetingRecord' ||
        (l.moduleName && l.moduleName.toLowerCase().includes('ppm'))
    );
    setLogs(ppmLocal);
    setLoading(false);
  };

  useEffect(() => {
    const handleUpdate = () => {
      const all = getStoredAuditLogs();
      const ppmLogs = all.filter(
        (l) =>
          l.entity === 'PpmMeeting' ||
          l.entity === 'PpmMeetingRecord' ||
          (l.moduleName && l.moduleName.toLowerCase().includes('ppm'))
      );
      setLogs(ppmLogs);
    };

    window.addEventListener(AUDIT_LOGS_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(AUDIT_LOGS_UPDATED_EVENT, handleUpdate);
  }, []);

  // Filtered Logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const code = (log.entityCode || log.entityId || '').toLowerCase();
        const user = (log.performedBy || '').toLowerCase();
        const role = (log.userRole || '').toLowerCase();
        const details = (log.details || '').toLowerCase();
        return (
          code.includes(q) ||
          user.includes(q) ||
          role.includes(q) ||
          details.includes(q)
        );
      }
      return true;
    });
  }, [logs, actionFilter, searchQuery]);

  // Statistics
  const createCount = logs.filter((l) => l.action === 'CREATE').length;
  const updateCount = logs.filter((l) => l.action === 'UPDATE' || l.action === 'EDIT').length;
  const deleteCount = logs.filter((l) => l.action === 'DELETE').length;
  const viewCount = logs.filter((l) => l.action === 'VIEW').length;

  const handleExportCsv = () => {
    try {
      const csv = exportAuditLogsToCsv(filteredLogs);
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `PPM_AuditTrail_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {}
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'CREATE':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'UPDATE':
      case 'EDIT':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'DELETE':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      case 'VIEW':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
      default:
        return 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Statistics */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                AUDIT-TRAIL
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                PPM Meeting Compliance
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              PPM Meeting Management Audit Trail &amp; Integrity Logs
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
              Permanent chronological record of every Pre-Production Meeting creation, schedule revision, checklist sign-off, action item deadline update, and record deletion. Backed by MySQL with full non-repudiation.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={refreshLogs}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Audit CSV
            </button>
          </div>
        </div>

        {/* Audit Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block">
              Total Logged Events
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {logs.length}
            </span>
          </div>
          <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/60 dark:border-emerald-900/40 text-center">
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider block">
              Creations
            </span>
            <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">
              {createCount}
            </span>
          </div>
          <div className="p-3 bg-blue-50/50 dark:bg-blue-950/20 rounded-xl border border-blue-200/60 dark:border-blue-900/40 text-center">
            <span className="text-[10px] text-blue-700 dark:text-blue-400 font-bold uppercase tracking-wider block">
              Modifications
            </span>
            <span className="text-lg font-black text-blue-700 dark:text-blue-400">
              {updateCount}
            </span>
          </div>
          <div className="p-3 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200/60 dark:border-rose-900/40 text-center">
            <span className="text-[10px] text-rose-700 dark:text-rose-400 font-bold uppercase tracking-wider block">
              Deletions
            </span>
            <span className="text-lg font-black text-rose-700 dark:text-rose-400">
              {deleteCount}
            </span>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 text-center col-span-2 sm:col-span-1">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block">
              Views Tracked
            </span>
            <span className="text-lg font-black text-slate-700 dark:text-slate-300">
              {viewCount}
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by meeting code, user name, role, or change note..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {['ALL', 'CREATE', 'UPDATE', 'DELETE', 'VIEW'].map((act) => (
            <button
              key={act}
              onClick={() => setActionFilter(act)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                actionFilter === act
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {act === 'ALL' ? 'All Activities' : act}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Logs List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-slate-400 dark:text-slate-500">
            <History className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-semibold">No audit events match current filters</p>
            <p className="text-xs mt-1">Audit logs will appear here when meetings are created, modified, or signed off.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredLogs.map((log) => {
              const dateStr = new Date(log.timestamp).toLocaleString();
              const hasChanges = Array.isArray(log.changes) && log.changes.length > 0;

              return (
                <div
                  key={log.id}
                  className="p-4 sm:p-5 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${getActionBadge(
                            log.action
                          )}`}
                        >
                          {log.action}
                        </span>
                        <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {log.entityCode || log.entityId}
                        </span>
                        <span className="text-[11px] text-slate-400">•</span>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          {log.performedBy || 'System User'}
                          <span className="text-[10px] font-mono text-slate-400">
                            ({log.userRole || 'Auditor'})
                          </span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {log.details || `Performed ${log.action} on ${log.entityCode || log.entityId}`}
                      </p>

                      {/* Field-level change diffs */}
                      {hasChanges && (
                        <div className="mt-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                            Field Modifications ({log.changes!.length})
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            {log.changes!.map((diff, i) => (
                              <div
                                key={i}
                                className="flex items-center gap-2 p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]"
                              >
                                <span className="font-semibold text-slate-600 dark:text-slate-400 shrink-0">
                                  {diff.fieldLabel || diff.field}:
                                </span>
                                <span className="line-through text-rose-500 truncate max-w-[100px]">
                                  {diff.oldValue !== null && diff.oldValue !== undefined
                                    ? String(diff.oldValue)
                                    : 'null'}
                                </span>
                                <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="font-bold text-emerald-600 dark:text-emerald-400 truncate max-w-[100px]">
                                  {diff.newValue !== null && diff.newValue !== undefined
                                    ? String(diff.newValue)
                                    : 'null'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1 sm:justify-end">
                        <Clock className="w-3 h-3" />
                        {dateStr}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        Log ID: {log.id.slice(0, 16)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
