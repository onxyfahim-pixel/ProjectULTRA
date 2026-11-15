'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  Plus,
  FileDown,
  Eye,
  Edit,
  Trash2,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Cpu,
  Layers,
  ArrowUpDown,
  RotateCcw,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Boxes,
  CheckSquare,
  Square,
  Clock,
} from 'lucide-react';
import { MachineMasterRecord, MachineCondition } from '@/lib/types/machine-maintenance';
import { printSingleMachineIdentitySheet } from './machine-maintenance-export-utils';

interface MachineMasterTableProps {
  machines: MachineMasterRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onOpenAdd: () => void;
  onOpenDetails: (machine: MachineMasterRecord) => void;
  onOpenEdit: (machine: MachineMasterRecord) => void;
  onDeleteRequest: (machine: MachineMasterRecord) => void;
  onOpenExportModal: (selected: MachineMasterRecord[]) => void;
}

export function MachineMasterTable({
  machines,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  onOpenAdd,
  onOpenDetails,
  onOpenEdit,
  onDeleteRequest,
  onOpenExportModal,
}: MachineMasterTableProps) {
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [conditionFilter, setConditionFilter] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [lineFilter, setLineFilter] = useState<string>('ALL');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Reset to first page when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, conditionFilter, unitFilter, floorFilter, sectionFilter, lineFilter, brandFilter, pageSize]);

  // Distinct Filter Options
  const distinctUnits = useMemo(() => {
    const set = new Set<string>();
    machines.forEach((m) => {
      if (m.unit) set.add(m.unit);
    });
    return Array.from(set).sort();
  }, [machines]);

  const distinctFloors = useMemo(() => {
    const set = new Set<string>();
    machines.forEach((m) => {
      if (m.floor) set.add(m.floor);
    });
    return Array.from(set).sort();
  }, [machines]);

  const distinctSections = useMemo(() => {
    const set = new Set<string>();
    machines.forEach((m) => {
      if (m.section) set.add(m.section);
    });
    return Array.from(set).sort();
  }, [machines]);

  const distinctLines = useMemo(() => {
    const set = new Set<string>();
    machines.forEach((m) => {
      if (m.line) set.add(m.line);
    });
    return Array.from(set).sort();
  }, [machines]);

  const distinctBrands = useMemo(() => {
    const set = new Set<string>();
    machines.forEach((m) => {
      if (m.brand) set.add(m.brand);
    });
    return Array.from(set).sort();
  }, [machines]);

  // Overall fleet quantities
  const totalFleetQuantity = useMemo(
    () => machines.reduce((sum, m) => sum + (m.quantity || 1), 0),
    [machines]
  );

  const operationalQuantity = useMemo(
    () =>
      machines
        .filter((m) => m.currentCondition === 'OPERATIONAL')
        .reduce((sum, m) => sum + (m.quantity || 1), 0),
    [machines]
  );

  const maintenanceQuantity = useMemo(
    () =>
      machines
        .filter((m) => m.currentCondition === 'UNDER_MAINTENANCE')
        .reduce((sum, m) => sum + (m.quantity || 1), 0),
    [machines]
  );

  const breakdownQuantity = useMemo(
    () =>
      machines
        .filter((m) => m.currentCondition === 'BREAKDOWN')
        .reduce((sum, m) => sum + (m.quantity || 1), 0),
    [machines]
  );

  const standbyQuantity = useMemo(
    () =>
      machines
        .filter((m) => m.currentCondition === 'STANDBY')
        .reduce((sum, m) => sum + (m.quantity || 1), 0),
    [machines]
  );

  // Filtered dataset
  const filteredMachines = useMemo(() => {
    return machines.filter((m) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        m.machineId.toLowerCase().includes(q) ||
        m.machineName.toLowerCase().includes(q) ||
        m.brand.toLowerCase().includes(q) ||
        m.model.toLowerCase().includes(q) ||
        m.serialNumber.toLowerCase().includes(q) ||
        m.line.toLowerCase().includes(q) ||
        m.section.toLowerCase().includes(q) ||
        m.unit.toLowerCase().includes(q) ||
        m.supplier.toLowerCase().includes(q);

      const matchesCondition = conditionFilter === 'ALL' || m.currentCondition === conditionFilter;
      const matchesUnit = unitFilter === 'ALL' || m.unit === unitFilter;
      const matchesFloor = floorFilter === 'ALL' || m.floor === floorFilter;
      const matchesSection = sectionFilter === 'ALL' || m.section === sectionFilter;
      const matchesLine = lineFilter === 'ALL' || m.line === lineFilter;
      const matchesBrand = brandFilter === 'ALL' || m.brand === brandFilter;

      return matchesSearch && matchesCondition && matchesUnit && matchesFloor && matchesSection && matchesLine && matchesBrand;
    });
  }, [machines, searchTerm, conditionFilter, unitFilter, floorFilter, sectionFilter, lineFilter, brandFilter]);

  // Total quantity for filtered dataset
  const filteredTotalQuantity = useMemo(
    () => filteredMachines.reduce((sum, m) => sum + (m.quantity || 1), 0),
    [filteredMachines]
  );

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredMachines.length / pageSize));
  const paginatedMachines = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMachines.slice(start, start + pageSize);
  }, [filteredMachines, currentPage, pageSize]);

  // Selection handlers
  const isAllCurrentPageSelected =
    paginatedMachines.length > 0 && paginatedMachines.every((m) => selectedIds.has(m.id));

  const handleToggleSelectPage = () => {
    if (isAllCurrentPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginatedMachines.forEach((m) => next.delete(m.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginatedMachines.forEach((m) => next.add(m.id));
        return next;
      });
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedMachines = useMemo(() => {
    return machines.filter((m) => selectedIds.has(m.id));
  }, [machines, selectedIds]);

  const selectedTotalQuantity = useMemo(() => {
    return selectedMachines.reduce((sum, m) => sum + (m.quantity || 1), 0);
  }, [selectedMachines]);

  const getConditionBadge = (cond: MachineCondition) => {
    switch (cond) {
      case 'OPERATIONAL':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            OPERATIONAL
          </span>
        );
      case 'UNDER_MAINTENANCE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            MAINTENANCE
          </span>
        );
      case 'BREAKDOWN':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            BREAKDOWN
          </span>
        );
      case 'STANDBY':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
            STANDBY
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {cond}
          </span>
        );
    }
  };

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredMachines.length);

  return (
    <div className="space-y-4">
      {/* Fleet Quantity Summary KPIs Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Total Physical Fleet Quantity */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Machines
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white leading-tight">
              {totalFleetQuantity}{' '}
              <span className="text-xs font-semibold text-slate-400">units</span>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">
              Across {machines.length} registry entries
            </div>
          </div>
        </div>

        {/* Operational Quantity */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Operational
            </div>
            <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 leading-tight">
              {operationalQuantity}{' '}
              <span className="text-xs font-semibold text-emerald-500/80">units</span>
            </div>
            <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">
              {totalFleetQuantity > 0 ? Math.round((operationalQuantity / totalFleetQuantity) * 100) : 100}% of fleet ready
            </div>
          </div>
        </div>

        {/* In Maintenance */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              In Maintenance
            </div>
            <div className="text-lg font-black text-amber-600 dark:text-amber-400 leading-tight">
              {maintenanceQuantity}{' '}
              <span className="text-xs font-semibold text-amber-500/80">units</span>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Scheduled servicing</div>
          </div>
        </div>

        {/* Breakdown */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Breakdown
            </div>
            <div className="text-lg font-black text-rose-600 dark:text-rose-400 leading-tight">
              {breakdownQuantity}{' '}
              <span className="text-xs font-semibold text-rose-500/80">units</span>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Requires repair ticket</div>
          </div>
        </div>

        {/* Standby Pool */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Standby Pool
            </div>
            <div className="text-lg font-black text-indigo-600 dark:text-indigo-400 leading-tight">
              {standbyQuantity}{' '}
              <span className="text-xs font-semibold text-indigo-500/80">units</span>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Floor spare backup</div>
          </div>
        </div>
      </div>

      {/* Search & Actions Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          {/* Search Bar */}
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Machine ID, name, brand, line, section, unit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Condition Filter */}
          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Conditions</option>
            <option value="OPERATIONAL">Operational</option>
            <option value="UNDER_MAINTENANCE">Under Maintenance</option>
            <option value="BREAKDOWN">Breakdown</option>
            <option value="STANDBY">Standby</option>
            <option value="DECOMMISSIONED">Decommissioned</option>
          </select>

          {/* Unit Filter */}
          {distinctUnits.length > 0 && (
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All Units ({distinctUnits.length})</option>
              {distinctUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          )}

          {/* Floor Filter */}
          {distinctFloors.length > 0 && (
            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All Floors ({distinctFloors.length})</option>
              {distinctFloors.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}

          {/* Section Filter */}
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Sections ({distinctSections.length})</option>
            {distinctSections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Line Filter */}
          {distinctLines.length > 0 && (
            <select
              value={lineFilter}
              onChange={(e) => setLineFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All Lines ({distinctLines.length})</option>
              {distinctLines.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          )}

          {/* Brand Filter */}
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Brands</option>
            {distinctBrands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {(searchTerm ||
            conditionFilter !== 'ALL' ||
            unitFilter !== 'ALL' ||
            floorFilter !== 'ALL' ||
            sectionFilter !== 'ALL' ||
            lineFilter !== 'ALL' ||
            brandFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setConditionFilter('ALL');
                setUnitFilter('ALL');
                setFloorFilter('ALL');
                setSectionFilter('ALL');
                setLineFilter('ALL');
                setBrandFilter('ALL');
              }}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Reset Filters"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={() => onOpenExportModal(selectedMachines)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <FileDown className="w-4 h-4 text-blue-600" />
              <span>
                Detailed Export {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
              </span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all cursor-pointer hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add Machine</span>
            </button>
          )}
        </div>
      </div>

      {/* Selected Batch Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 px-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs font-semibold text-blue-900 dark:text-blue-200 animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
            <span>
              <strong>{selectedIds.size}</strong> machine record(s) selected (
              <strong>{selectedTotalQuantity}</strong> total physical units)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenExportModal(selectedMachines)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer shadow-xs"
            >
              Export Selected ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 cursor-pointer"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <th className="p-3.5 pl-4 w-10">
                <input
                  type="checkbox"
                  checked={isAllCurrentPageSelected}
                  onChange={handleToggleSelectPage}
                  className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                  title={isAllCurrentPageSelected ? 'Deselect page' : 'Select page'}
                />
              </th>
              <th className="p-3.5 font-black text-slate-800 dark:text-slate-200">Machine ID</th>
              <th className="p-3.5">Machine Details</th>
              <th className="p-3.5">Brand &amp; Model</th>
              <th className="p-3.5">Serial No</th>
              <th className="p-3.5 text-center font-black text-blue-600 dark:text-blue-400">
                Qty (Units)
              </th>
              <th className="p-3.5">Location</th>
              <th className="p-3.5">Purchase Date</th>
              <th className="p-3.5">Supplier &amp; Warranty</th>
              <th className="p-3.5 text-center">Condition</th>
              <th className="p-3.5 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {paginatedMachines.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Cpu className="w-8 h-8 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                    <p className="text-sm font-semibold">No machine records found matching criteria</p>
                    <p className="text-xs text-slate-400">Try adjusting your search terms or filters</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedMachines.map((m) => {
                const isSelected = selectedIds.has(m.id);
                const qty = m.quantity || 1;
                return (
                  <tr
                    key={m.id}
                    className={`hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors group ${
                      isSelected ? 'bg-blue-50/30 dark:bg-blue-950/20' : ''
                    }`}
                  >
                    <td className="p-3.5 pl-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelectOne(m.id)}
                        className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                    </td>

                    {/* Machine ID */}
                    <td className="p-3.5 font-black text-blue-600 dark:text-blue-400 font-mono">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(m)}
                        className="hover:underline cursor-pointer text-left font-bold"
                      >
                        {m.machineId}
                      </button>
                    </td>

                    {/* Machine Name & Type */}
                    <td className="p-3.5 max-w-[200px]">
                      <div className="font-bold text-slate-900 dark:text-white truncate" title={m.machineName}>
                        {m.machineName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{m.machineType}</div>
                    </td>

                    {/* Brand & Model */}
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{m.brand}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{m.model}</div>
                    </td>

                    {/* Serial Number */}
                    <td className="p-3.5 font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                      {m.serialNumber}
                    </td>

                    {/* Quantity of Machines */}
                    <td className="p-3.5 text-center font-bold">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono text-xs border border-blue-200 dark:border-blue-800">
                        {qty} {qty === 1 ? 'unit' : 'units'}
                      </span>
                    </td>

                    {/* Floor Location */}
                    <td className="p-3.5">
                      <div className="text-slate-800 dark:text-slate-200 font-semibold truncate max-w-[160px]" title={`${m.section} • ${m.line}`}>
                        {m.section} &bull; <span className="text-blue-600 font-bold">{m.line}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[160px]" title={`${m.unit} • ${m.floor}`}>
                        {m.unit} &bull; {m.floor}
                      </div>
                    </td>

                    {/* Purchase Date */}
                    <td className="p-3.5 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                      {m.purchaseDate}
                    </td>

                    {/* Supplier & Warranty */}
                    <td className="p-3.5">
                      <div className="text-slate-800 dark:text-slate-200 truncate max-w-[150px]" title={m.supplier}>
                        {m.supplier}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Exp: {m.warrantyExpiryDate} ({m.warrantyStatus})
                      </div>
                    </td>

                    {/* Current Condition */}
                    <td className="p-3.5 text-center">
                      {getConditionBadge(m.currentCondition)}
                    </td>

                    {/* Row Actions */}
                    <td className="p-3.5 pr-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDetails(m)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onOpenEdit(m)}
                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                            title="Edit Machine"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => printSingleMachineIdentitySheet(m)}
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="Print Passport / Tag"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteRequest(m)}
                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                            title="Delete Machine"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 shadow-xs">
        {/* Left Side: Rows per page and summary */}
        <div className="flex flex-wrap items-center gap-3">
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

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <span>
            Showing <strong>{filteredMachines.length > 0 ? startIndex + 1 : 0}</strong> &ndash;{' '}
            <strong>{endIndex}</strong> of <strong>{filteredMachines.length}</strong> records
          </span>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <span className="text-blue-600 dark:text-blue-400 font-bold">
            Quantity in view: {filteredTotalQuantity} units
          </span>
        </div>

        {/* Right Side: Page navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Page indicator pills */}
          {Array.from({ length: totalPages }).map((_, i) => {
            const pageNum = i + 1;
            // Only show nearby pages if totalPages is large
            if (
              totalPages > 7 &&
              pageNum !== 1 &&
              pageNum !== totalPages &&
              Math.abs(pageNum - currentPage) > 1
            ) {
              if (pageNum === 2 || pageNum === totalPages - 1) {
                return (
                  <span key={pageNum} className="px-1 text-slate-400">
                    ...
                  </span>
                );
              }
              return null;
            }

            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  currentPage === pageNum
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
