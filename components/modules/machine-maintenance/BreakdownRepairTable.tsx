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
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Wrench,
  DollarSign,
  Flame,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  BreakdownRepairRecord,
  FaultCategory,
  BreakdownPriority,
  RepairStatus,
} from '@/lib/types/machine-maintenance';
import { printBreakdownWorkOrder } from './machine-maintenance-export-utils';

interface BreakdownRepairTableProps {
  records: BreakdownRepairRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onOpenReport: () => void;
  onOpenDetails: (record: BreakdownRepairRecord) => void;
  onOpenEdit: (record: BreakdownRepairRecord) => void;
  onDeleteRequest: (record: BreakdownRepairRecord) => void;
  onOpenExportModal: () => void;
}

export function BreakdownRepairTable({
  records,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  onOpenReport,
  onOpenDetails,
  onOpenEdit,
  onDeleteRequest,
  onOpenExportModal,
}: BreakdownRepairTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, categoryFilter, priorityFilter, statusFilter, pageSize]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        r.breakdownTicket.toLowerCase().includes(q) ||
        r.machineId.toLowerCase().includes(q) ||
        r.machineName.toLowerCase().includes(q) ||
        r.faultDescription.toLowerCase().includes(q) ||
        r.assignedMechanic.toLowerCase().includes(q) ||
        r.location.line.toLowerCase().includes(q);

      const matchesCat = categoryFilter === 'ALL' || r.faultCategory === categoryFilter;
      const matchesPri = priorityFilter === 'ALL' || r.priority === priorityFilter;
      const matchesSt = statusFilter === 'ALL' || r.repairStatus === statusFilter;

      return matchesSearch && matchesCat && matchesPri && matchesSt;
    });
  }, [records, searchTerm, categoryFilter, priorityFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  const activeLineStops = records.filter(
    (r) => r.priority === 'CRITICAL_LINE_STOP' && r.repairStatus !== 'VERIFIED_CLOSED'
  );

  const getPriorityBadge = (pri: BreakdownPriority) => {
    switch (pri) {
      case 'CRITICAL_LINE_STOP':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse">
            <Flame className="w-3 h-3" />
            LINE STOP
          </span>
        );
      case 'HIGH':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
            HIGH
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            MEDIUM
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            LOW
          </span>
        );
    }
  };

  const getStatusBadge = (st: RepairStatus) => {
    switch (st) {
      case 'VERIFIED_CLOSED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            CLOSED
          </span>
        );
      case 'IN_REPAIR':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
            <Clock className="w-3 h-3 animate-spin" />
            IN REPAIR
          </span>
        );
      case 'WAITING_SPARE_PARTS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            WAITING PARTS
          </span>
        );
      case 'REPAIRED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
            REPAIRED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
            {st}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Critical Line Stop Alert */}
      {activeLineStops.length > 0 && (
        <div className="p-3.5 px-4 rounded-2xl bg-rose-600 text-white shadow-lg shadow-rose-600/30 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-2.5">
            <Flame className="w-5 h-5 text-white" />
            <div>
              <strong className="text-xs uppercase tracking-wider">
                Emergency Alert: {activeLineStops.length} Active Production Line Stop(s)
              </strong>
              <div className="text-[11px] opacity-90">
                Machines: {activeLineStops.map((s) => `${s.machineId} (${s.location.line})`).join(', ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPriorityFilter('CRITICAL_LINE_STOP')}
            className="px-3 py-1.5 rounded-xl bg-white text-rose-700 text-xs font-black shadow-xs hover:bg-rose-50 cursor-pointer"
          >
            Isolate Line Stops
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search ticket #, machine ID, fault description, mechanic..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            <option value="MECHANICAL">Mechanical</option>
            <option value="ELECTRICAL">Electrical</option>
            <option value="PNEUMATIC">Pneumatic</option>
            <option value="ELECTRONIC_SENSOR">Electronic / Sensor</option>
            <option value="OPERATOR_ERROR">Operator Error</option>
            <option value="FABRIC_JAM">Fabric Jam</option>
            <option value="OTHER">Other</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option value="ALL">All Priorities</option>
            <option value="CRITICAL_LINE_STOP">Critical Line Stop</option>
            <option value="HIGH">High Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="LOW">Low Priority</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="REPORTED">Reported</option>
            <option value="IN_REPAIR">In Repair</option>
            <option value="WAITING_SPARE_PARTS">Waiting Spare Parts</option>
            <option value="REPAIRED">Repaired</option>
            <option value="VERIFIED_CLOSED">Verified Closed</option>
          </select>

          {(searchTerm || categoryFilter !== 'ALL' || priorityFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setCategoryFilter('ALL');
                setPriorityFilter('ALL');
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
              <FileDown className="w-4 h-4 text-rose-600" />
              <span>Export Work Orders</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={onOpenReport}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-rose-500/20 transition-all cursor-pointer hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Report Breakdown</span>
            </button>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <th className="p-3.5 pl-4 font-black text-slate-800 dark:text-slate-200">Ticket #</th>
              <th className="p-3.5">Machine Details</th>
              <th className="p-3.5">Location</th>
              <th className="p-3.5">Category &amp; Priority</th>
              <th className="p-3.5">Fault Description</th>
              <th className="p-3.5">Downtime Duration</th>
              <th className="p-3.5">Assigned Mechanic</th>
              <th className="p-3.5">Cost (USD)</th>
              <th className="p-3.5 text-center">Status</th>
              <th className="p-3.5 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Wrench className="w-8 h-8 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                    <p className="text-sm font-semibold">No breakdown incident records found</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRecords.map((bd) => (
                <tr
                  key={bd.id}
                  className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors group"
                >
                  <td className="p-3.5 pl-4 font-black text-rose-600 dark:text-rose-400 font-mono">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(bd)}
                      className="hover:underline cursor-pointer text-left font-bold"
                    >
                      {bd.breakdownTicket}
                    </button>
                  </td>

                  <td className="p-3.5">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span className="font-mono text-blue-600">{bd.machineId}</span>
                      <span className="text-slate-400 font-normal">&bull;</span>
                      <span className="truncate max-w-[130px]">{bd.machineName}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">{bd.machineType}</div>
                  </td>

                  <td className="p-3.5">
                    <div className="text-slate-800 dark:text-slate-200 font-semibold">
                      {bd.location.section} &bull; <span className="text-blue-600 font-bold">{bd.location.line}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {bd.location.unit} &bull; {bd.location.floor}
                    </div>
                  </td>

                  <td className="p-3.5">
                    <div>{getPriorityBadge(bd.priority)}</div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-1">
                      {bd.faultCategory}
                    </div>
                  </td>

                  <td className="p-3.5 max-w-[220px]">
                    <div className="truncate text-slate-800 dark:text-slate-200 font-medium" title={bd.faultDescription}>
                      {bd.faultDescription}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Reported by: {bd.reportedBy}
                    </div>
                  </td>

                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">
                    {bd.downtimeMinutes ? (
                      <div>
                        <span>{bd.downtimeMinutes} min</span>
                        <div className="text-[10px] text-slate-400 font-mono">
                          ({(bd.downtimeMinutes / 60).toFixed(1)} hrs)
                        </div>
                      </div>
                    ) : (
                      <span className="text-rose-600 font-bold animate-pulse">Running Now...</span>
                    )}
                  </td>

                  <td className="p-3.5">
                    <div className="font-bold text-slate-900 dark:text-white">{bd.assignedMechanic}</div>
                    {bd.mechanicPhone && (
                      <div className="text-[10px] text-slate-400 font-mono">{bd.mechanicPhone}</div>
                    )}
                  </td>

                  <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400">
                    ${(bd.totalCostUSD || 0).toFixed(2)}
                  </td>

                  <td className="p-3.5 text-center">
                    {getStatusBadge(bd.repairStatus)}
                  </td>

                  <td className="p-3.5 pr-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(bd)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        title="View Work Order"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onOpenEdit(bd)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="Edit / Add Parts"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => printBreakdownWorkOrder(bd)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        title="Print Work Order"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(bd)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="Delete Ticket"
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
            <strong>{Math.min(currentPage * pageSize, filteredRecords.length)}</strong> of <strong>{filteredRecords.length}</strong> breakdown tickets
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
                  ? 'bg-rose-600 text-white shadow-xs'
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
