'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Plus,
  FileDown,
  Eye,
  Edit,
  Trash2,
  Printer,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  PreventiveMaintenanceRecord,
  PMFrequency,
  PMStatus,
} from '@/lib/types/machine-maintenance';
import { printPreventiveMaintenanceChecklist } from './machine-maintenance-export-utils';

interface PreventiveMaintenanceTableProps {
  records: PreventiveMaintenanceRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onOpenAdd: () => void;
  onOpenDetails: (record: PreventiveMaintenanceRecord) => void;
  onOpenEdit: (record: PreventiveMaintenanceRecord) => void;
  onDeleteRequest: (record: PreventiveMaintenanceRecord) => void;
  onOpenExportModal: () => void;
}

export function PreventiveMaintenanceTable({
  records,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  onOpenAdd,
  onOpenDetails,
  onOpenEdit,
  onDeleteRequest,
  onOpenExportModal,
}: PreventiveMaintenanceTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [frequencyFilter, setFrequencyFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, frequencyFilter, statusFilter, pageSize]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        r.pmCode.toLowerCase().includes(q) ||
        r.machineId.toLowerCase().includes(q) ||
        r.machineName.toLowerCase().includes(q) ||
        r.assignedTechnician.toLowerCase().includes(q) ||
        r.location.line.toLowerCase().includes(q);

      const matchesFrequency = frequencyFilter === 'ALL' || r.frequency === frequencyFilter;
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;

      return matchesSearch && matchesFrequency && matchesStatus;
    });
  }, [records, searchTerm, frequencyFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  const overdueCount = records.filter((r) => r.status === 'OVERDUE').length;

  const getStatusBadge = (status: PMStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            COMPLETED
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
            <Clock className="w-3 h-3 animate-spin" />
            IN PROGRESS
          </span>
        );
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800 animate-pulse">
            <AlertTriangle className="w-3 h-3" />
            OVERDUE
          </span>
        );
      case 'DUE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            DUE NOW
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Overdue Alert Banner if any */}
      {overdueCount > 0 && (
        <div className="p-3.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 animate-bounce" />
            <span>
              Attention: {overdueCount} Preventive Maintenance inspection schedule(s) are currently OVERDUE on the factory floor!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('OVERDUE')}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black hover:bg-rose-700 cursor-pointer"
          >
            Filter Overdue
          </button>
        </div>
      )}

      {/* Search & Actions Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search PM code, machine ID, technician, line..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={frequencyFilter}
            onChange={(e) => setFrequencyFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Frequencies</option>
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="QUARTERLY">Quarterly</option>
            <option value="USAGE_BASED">Usage-Based (Hours)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="DUE">Due Now</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="OVERDUE">Overdue</option>
          </select>

          {(searchTerm || frequencyFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setFrequencyFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Reset Filters"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-emerald-600" />
              <span>Export &amp; Checklist</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all cursor-pointer hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule PM</span>
            </button>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <th className="p-3.5 pl-4 font-black text-slate-800 dark:text-slate-200">PM Code</th>
              <th className="p-3.5">Machine Details</th>
              <th className="p-3.5">Location</th>
              <th className="p-3.5">Frequency &amp; Milestone</th>
              <th className="p-3.5">Due Date</th>
              <th className="p-3.5">Completion Date</th>
              <th className="p-3.5">Assigned Technician</th>
              <th className="p-3.5 text-center">Status</th>
              <th className="p-3.5 text-center">Result</th>
              <th className="p-3.5 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {paginatedRecords.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                    <p className="text-sm font-semibold">No maintenance schedules match criteria</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRecords.map((r) => (
                <tr
                  key={r.id}
                  className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors group"
                >
                  <td className="p-3.5 pl-4 font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(r)}
                      className="hover:underline cursor-pointer text-left font-bold"
                    >
                      {r.pmCode}
                    </button>
                  </td>

                  <td className="p-3.5">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span className="font-mono text-blue-600">{r.machineId}</span>
                      <span className="text-slate-400 font-normal">&bull;</span>
                      <span className="truncate max-w-[140px]">{r.machineName}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">{r.machineType}</div>
                  </td>

                  <td className="p-3.5">
                    <div className="text-slate-800 dark:text-slate-200 font-semibold">
                      {r.location.section} &bull; <span className="text-blue-600 font-bold">{r.location.line}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {r.location.unit} &bull; {r.location.floor}
                    </div>
                  </td>

                  <td className="p-3.5">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {r.frequency}
                    </span>
                    {r.usageRunHoursThreshold && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {r.currentRunHours || 0} / {r.usageRunHoursThreshold} hrs
                      </div>
                    )}
                  </td>

                  <td className="p-3.5 font-mono text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                    {r.dueDate}
                  </td>

                  <td className="p-3.5 font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                    {r.completionDate || '-'}
                  </td>

                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {r.assignedTechnician}
                  </td>

                  <td className="p-3.5 text-center">
                    {getStatusBadge(r.status)}
                  </td>

                  <td className="p-3.5 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        r.overallResult === 'PASS'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                          : r.overallResult === 'PASS_WITH_REMARKS'
                          ? 'bg-blue-50 text-blue-700'
                          : r.overallResult === 'FAIL_NEEDS_REPAIR'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.overallResult}
                    </span>
                  </td>

                  <td className="p-3.5 pr-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(r)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        title="View & Execute 11-Pt Checklist"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onOpenEdit(r)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="Edit PM Schedule"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => printPreventiveMaintenanceChecklist(r)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        title="Print Official Checklist"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(r)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="Delete Schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
          <span>
            Showing <strong>{filteredRecords.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong> &ndash;{' '}
            <strong>{Math.min(currentPage * pageSize, filteredRecords.length)}</strong> of <strong>{filteredRecords.length}</strong> PM schedules
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i + 1}
              type="button"
              onClick={() => setCurrentPage(i + 1)}
              className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                currentPage === i + 1
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              {i + 1}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
