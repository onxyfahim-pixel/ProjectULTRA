'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  X,
  Filter,
  Download,
  CheckSquare,
  Square,
  MinusSquare,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  LayoutGrid,
  Table2,
  RotateCcw,
} from 'lucide-react';
import { useErpAuth } from '@/hooks/use-erp-auth';
import {
  exportRecordsToFastCsv,
  MAX_SAFE_PDF_ROWS,
} from '@/lib/utils/large-export-guard';

export type SortDirection = 'asc' | 'desc' | null;

export interface FilterOption {
  label: string;
  value: string;
}

export interface ColumnDef<T> {
  key?: string;
  accessorKey?: string;
  header: string;
  sortable?: boolean;
  filterOptions?: FilterOption[];
  accessor?: (item: T) => any;
  render?: (item: T, index: number) => React.ReactNode;
  cell?: (item: T, index: number) => React.ReactNode;
  width?: string;
  minWidth?: string;
  maxWidth?: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  wrap?: boolean;
}

export interface BatchAction<T> {
  label: string | ((selectedItems: T[]) => string);
  icon?: React.ReactNode;
  onClick: (selectedItems: T[]) => void;
  variant?: 'primary' | 'danger' | 'default' | 'success';
  disabled?: boolean;
}

interface SecondarySelectFilterItem {
  label: string;
  filterName?: string;
  value: string;
  resetValue: string;
  onReset?: () => void;
}

interface SecondarySelectMeta {
  activeFilters: SecondarySelectFilterItem[];
  defaultOptionTexts: string[];
  selectCount: number;
}

function getReactNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getReactNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getReactNodeText(node.props?.children);
  }
  return '';
}

function extractSecondarySelectMeta(node: React.ReactNode): SecondarySelectMeta {
  const result: SecondarySelectMeta = {
    activeFilters: [],
    defaultOptionTexts: [],
    selectCount: 0,
  };

  const walk = (child: React.ReactNode) => {
    React.Children.forEach(child, (el) => {
      if (!React.isValidElement<Record<string, any>>(el)) return;
      const elProps = el.props as Record<string, any>;

      if (el.type === 'select') {
        result.selectCount += 1;
        const val = elProps?.value !== undefined ? String(elProps.value) : '';
        let firstOptionText = '';
        let firstOptionVal = 'ALL';
        let selectedOptionText = '';

        React.Children.forEach(elProps?.children, (opt) => {
          if (!React.isValidElement<Record<string, any>>(opt)) return;
          const optProps = opt.props as Record<string, any>;
          if (opt.type === 'option') {
            const optVal = optProps?.value !== undefined ? String(optProps.value) : '';
            const optText = getReactNodeText(optProps?.children).trim();
            if (!firstOptionText && optText) {
              firstOptionText = optText;
              firstOptionVal = optVal;
            }
            if (optVal === val && optText) {
              selectedOptionText = optText;
            }
            if (optVal.toUpperCase() === 'ALL' && optText) {
              result.defaultOptionTexts.push(optText.toLowerCase());
              firstOptionVal = optVal;
            }
          }
        });

        if (firstOptionText) {
          const lower = firstOptionText.toLowerCase();
          if (!result.defaultOptionTexts.includes(lower)) {
            result.defaultOptionTexts.push(lower);
          }
        }

        const isDefault =
          !val ||
          val.toUpperCase() === 'ALL' ||
          val === firstOptionVal;

        if (!isDefault) {
          const cleanName = firstOptionText
            .replace(/^all\s+/i, '')
            .replace(/\s*\(.*\)$/, '')
            .trim();
          const onChangeFn = typeof elProps?.onChange === 'function' ? elProps.onChange : undefined;
          result.activeFilters.push({
            label: selectedOptionText || val,
            filterName: cleanName || undefined,
            value: val,
            resetValue: firstOptionVal,
            onReset: onChangeFn
              ? () => {
                  try {
                    onChangeFn({
                      target: { value: firstOptionVal },
                      currentTarget: { value: firstOptionVal },
                    });
                  } catch {}
                }
              : undefined,
          });
        }
        return;
      }

      if (elProps?.children) {
        walk(elProps.children);
      }
    });
  };

  walk(node);
  return result;
}

function isDuplicateOfSecondaryFilter(colHeader: string, defaultOptionTexts: string[]): boolean {
  if (!defaultOptionTexts.length) return false;
  const words = colHeader
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  if (words.length === 0) return false;

  return defaultOptionTexts.some((optText) =>
    words.some((w) => {
      const stem = w.length >= 5 ? w.slice(0, w.length - 1) : w;
      return optText.includes(w) || optText.includes(stem);
    })
  );
}

function isThumbnailOnlyColumn<T>(col: ColumnDef<T> | undefined): boolean {
  if (!col) return false;
  const signature = `${col.key || ''} ${col.accessorKey || ''} ${col.header}`.toLowerCase();
  const looksLikeMedia =
    /(^|[\s_/-])(image|img|photo|thumb|thumbnail|avatar|visual|preview|picture|defectimageurl|imageurl)([\s_/-]|$)/i.test(
      signature
    );
  const alsoHasTextIdentity = /(style|product|name|title|buyer|item|order|code|number)/i.test(
    `${col.accessorKey || ''} ${col.header}`
  );
  return looksLikeMedia && !alsoHasTextIdentity;
}

function isWideMobileColumn<T>(col: ColumnDef<T>): boolean {
  const sig = `${col.key || ''} ${col.accessorKey || ''} ${col.header}`.toLowerCase();
  return /(description|title|summary|location|anatomical|remarks|notes|address|scope|clause|objective|root[\s_-]?cause|capa|findings|subject|defect[\s_-]?name|document[\s_-]?name|course[\s_-]?name|item[\s_-]?name)/i.test(
    sig
  );
}

function computeMobileDetailLayout<T>(cols: ColumnDef<T>[]): Array<{ col: ColumnDef<T>; spanFull: boolean }> {
  const items = cols.map((col) => ({ col, spanFull: isWideMobileColumn(col) }));
  let halfRun = 0;

  for (let i = 0; i < items.length; i++) {
    if (items[i].spanFull) {
      if (halfRun % 2 === 1 && i > 0) {
        items[i - 1].spanFull = true;
      }
      halfRun = 0;
    } else {
      halfRun += 1;
    }
  }

  if (halfRun % 2 === 1 && items.length > 0) {
    items[items.length - 1].spanFull = true;
  }

  return items;
}

interface DataTableProps<T extends { id: string }> {
  id?: string;
  data: T[];
  columns: ColumnDef<T>[];
  title?: string;
  subtitle?: string;
  searchPlaceholder?: string;
  searchableKeys?: (keyof T | string)[];
  batchActions?: BatchAction<T>[];
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  emptyIcon?: React.ReactNode;
  isLoading?: boolean;
  defaultSortKey?: string;
  defaultSortDirection?: SortDirection;
  dense?: boolean;
  tableLayout?: 'auto' | 'fixed';
  minTableWidth?: string;
  onExport?: (items: T[]) => void;
  hideExport?: boolean;
  // RBAC Permission Props
  moduleKey?: string;
  canExport?: boolean;
  canDelete?: boolean;
}

export function DataTable<T extends { id: string }>({
  id = 'erp-data-table',
  data,
  columns,
  title,
  subtitle,
  searchPlaceholder = 'Filter & search records...',
  searchableKeys,
  batchActions = [],
  primaryAction,
  secondaryAction,
  emptyTitle,
  emptyMessage = 'No records found matching criteria',
  emptyActionLabel,
  onEmptyAction,
  emptyIcon,
  isLoading = false,
  defaultSortKey,
  defaultSortDirection = null,
  dense = true,
  tableLayout = 'auto',
  minTableWidth,
  onExport,
  hideExport = false,
  moduleKey,
  canExport: canExportProp,
  canDelete: canDeleteProp,
}: DataTableProps<T>) {
  // Auth & RBAC
  const { can, user } = useErpAuth();
  const isSuperAdmin = Boolean(user?.isSuperAdmin || user?.role === 'Super Admin' || user?.role === 'ADMIN');
  const effectiveCanExport =
    canExportProp !== undefined
      ? canExportProp
      : isSuperAdmin || !moduleKey || can(moduleKey, 'export');
  const showToolbarExport = !hideExport && effectiveCanExport;
  const effectiveCanDelete = canDeleteProp !== undefined
    ? canDeleteProp
    : isSuperAdmin || !moduleKey || can(moduleKey, 'delete');

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey || null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(defaultSortDirection);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [activeFilterDropdown, setActiveFilterDropdown] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  // Mobile presentation mode ('cards' by default on < md screens, switchable to 'table')
  const [mobileViewMode, setMobileViewMode] = useState<'cards' | 'table'>('cards');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [mobileSelectMode, setMobileSelectMode] = useState(false);

  // Lock body scroll & close mobile filter drawer on Escape
  useEffect(() => {
    if (!isMobileFilterOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileFilterOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileFilterOpen]);

  // Toggle sorting
  const handleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection('asc');
    } else if (sortDirection === 'asc') {
      setSortDirection('desc');
    } else if (sortDirection === 'desc') {
      setSortDirection(null);
      setSortKey(null);
    } else {
      setSortDirection('asc');
    }
  };

  // Set filter for a column
  const handleFilterChange = (columnKey: string, value: string) => {
    setColumnFilters((prev) => {
      const next = { ...prev };
      if (!value || value === 'ALL') {
        delete next[columnKey];
      } else {
        next[columnKey] = value;
      }
      return next;
    });
    setCurrentPage(1);
    setActiveFilterDropdown(null);
  };

  const secondarySelectMeta = useMemo(
    () => extractSecondarySelectMeta(secondaryAction),
    [secondaryAction]
  );

  // Clear all filters (including module-provided secondary <select> dropdowns)
  const handleClearFilters = () => {
    setSearchQuery('');
    setColumnFilters({});
    setSortKey(null);
    setSortDirection(null);
    setCurrentPage(1);
    secondarySelectMeta.activeFilters.forEach((f) => f.onReset?.());
  };

  // Filter and Sort Data
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      // 1. Column Header Filters
      for (const [colKey, filterVal] of Object.entries(columnFilters)) {
        const col = columns.find((c) => c.key === colKey);
        let rawVal = '';
        if (col?.accessor) {
          rawVal = String(col.accessor(item) ?? '');
        } else {
          rawVal = String((item as any)[colKey] ?? '');
        }
        if (rawVal !== filterVal) {
          return false;
        }
      }

      // 2. Global Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (searchableKeys && searchableKeys.length > 0) {
          return searchableKeys.some((k) => {
            const val = String((item as any)[k] ?? '').toLowerCase();
            return val.includes(q);
          });
        }
        // Fallback: search across all column keys
        return columns.some((col) => {
          const colKey = col.key || col.accessorKey || '';
          let rawVal = '';
          if (col.accessor) {
            rawVal = String(col.accessor(item) ?? '');
          } else if (colKey) {
            rawVal = String((item as any)[colKey] ?? '');
          }
          return rawVal.toLowerCase().includes(q);
        });
      }

      return true;
    });
  }, [data, columns, columnFilters, searchQuery, searchableKeys]);

  // Sorted Data
  const sortedData = useMemo(() => {
    if (!sortKey || !sortDirection) return filteredData;

    const col = columns.find((c) => (c.key || c.accessorKey) === sortKey);
    return [...filteredData].sort((a, b) => {
      let aVal = col?.accessor ? col.accessor(a) : (a as any)[sortKey];
      let bVal = col?.accessor ? col.accessor(b) : (b as any)[sortKey];

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
      }

      const strA = String(aVal ?? '').toLowerCase();
      const strB = String(bVal ?? '').toLowerCase();
      if (strA < strB) return sortDirection === 'asc' ? -1 : 1;
      if (strA > strB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortKey, sortDirection, columns]);

  // Paginated Data
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Multi-Select Logic
  const allCurrentPageSelected =
    paginatedData.length > 0 && paginatedData.every((item) => selectedIds.has(item.id));
  const someCurrentPageSelected =
    paginatedData.some((item) => selectedIds.has(item.id)) && !allCurrentPageSelected;

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allCurrentPageSelected) {
        paginatedData.forEach((item) => next.delete(item.id));
      } else {
        paginatedData.forEach((item) => next.add(item.id));
      }
      return next;
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedItems = useMemo(() => {
    return data.filter((item) => selectedIds.has(item.id));
  }, [data, selectedIds]);

  // Direct Fast UTF-8 BOM CSV export (handles 10,000 - 100,000+ rows in < 150ms via Blob)
  const handleDirectFastCsv = () => {
    const exportItems = selectedItems.length > 0 ? selectedItems : sortedData;
    if (exportItems.length === 0) return;

    const csvCols = columns
      .filter((col) => {
        const k = (col.key || col.accessorKey || '').toLowerCase();
        return k !== 'actions' && !col.header.toLowerCase().includes('action');
      })
      .map((col) => {
        const colKey = col.key || col.accessorKey || '';
        return {
          header: col.header,
          getValue: (item: T) =>
            col.accessor ? col.accessor(item) : colKey ? (item as any)[colKey] : '',
        };
      });

    exportRecordsToFastCsv(exportItems as Record<string, any>[], moduleKey || id || 'erp_export', csvCols);
  };

  // Export to CSV or Custom Export Modal
  const handleExportCsv = () => {
    const exportItems = selectedItems.length > 0 ? selectedItems : sortedData;
    if (exportItems.length === 0) return;

    if (onExport) {
      onExport(exportItems);
      return;
    }

    handleDirectFastCsv();
  };

  const activeFiltersCount =
    Object.keys(columnFilters).length +
    secondarySelectMeta.activeFilters.length +
    (searchQuery.trim() ? 1 : 0) +
    (sortKey ? 1 : 0);

  const renderColumnValue = (col: ColumnDef<T>, item: T, rowIdx: number) => {
    const colKey = col.key || col.accessorKey || '';
    if (col.render) return col.render(item, rowIdx);
    if (col.cell) return col.cell(item, rowIdx);
    if (col.accessor) return col.accessor(item);
    return colKey ? (item as any)[colKey] : '';
  };

  const actionColumn = useMemo(
    () =>
      columns.find(
        (c) =>
          (c.key || '').toLowerCase() === 'actions' ||
          c.header.trim().toLowerCase() === 'actions'
      ),
    [columns]
  );

  const dataColumns = useMemo(
    () => columns.filter((c) => c !== actionColumn),
    [columns, actionColumn]
  );

  const hasLeadingThumbnailCol = useMemo(
    () => dataColumns.length > 1 && isThumbnailOnlyColumn(dataColumns[0]),
    [dataColumns]
  );

  const heroMediaCol = hasLeadingThumbnailCol ? dataColumns[0] : undefined;
  const primaryMobileCol = hasLeadingThumbnailCol ? dataColumns[1] : dataColumns[0];
  const remainingAfterHero = useMemo(
    () => (hasLeadingThumbnailCol ? dataColumns.slice(2) : dataColumns.slice(1)),
    [dataColumns, hasLeadingThumbnailCol]
  );

  const badgeMobileCol = useMemo(
    () =>
      remainingAfterHero.find((c) =>
        /status|grade|severity|stage|rating|verdict|result|tier|priority/i.test(
          `${c.key || ''} ${c.accessorKey || ''} ${c.header}`
        )
      ),
    [remainingAfterHero]
  );

  const detailMobileCols = useMemo(
    () => remainingAfterHero.filter((c) => c !== badgeMobileCol),
    [remainingAfterHero, badgeMobileCol]
  );

  const mobileDetailLayout = useMemo(
    () => computeMobileDetailLayout(detailMobileCols),
    [detailMobileCols]
  );

  const filterableColumns = useMemo(
    () => columns.filter((c) => c.filterOptions && c.filterOptions.length > 0),
    [columns]
  );
  const sortableColumns = useMemo(
    () => columns.filter((c) => c.sortable),
    [columns]
  );

  const mobileColumnFiltersToShow = useMemo(
    () =>
      filterableColumns.filter(
        (col) => !isDuplicateOfSecondaryFilter(col.header, secondarySelectMeta.defaultOptionTexts)
      ),
    [filterableColumns, secondarySelectMeta.defaultOptionTexts]
  );

  const hasMobileFilterControls = Boolean(
    secondaryAction || mobileColumnFiltersToShow.length > 0 || sortableColumns.length > 0
  );

  const activeMobileFilterCount =
    secondarySelectMeta.activeFilters.length +
    Object.keys(columnFilters).length +
    (sortKey ? 1 : 0);

  const showMobileCheckboxes = mobileSelectMode || selectedIds.size > 0;
  const exportCount = selectedItems.length > 0 ? selectedItems.length : sortedData.length;

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  }, [currentPage, totalPages]);

  return (
    <div id={id} className="erp-table bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Header & Controls Bar */}
      <div className="p-3 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Optional Title Bar (if title or subtitle exists) */}
        {(title || subtitle) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              {title && <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h2>}
              {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
            </div>
          </div>
        )}

        {/* MOBILE COMPACT 2-ROW TOOLBAR (< md only) */}
        <div className="md:hidden space-y-2">
          {/* Mobile Row 1: Search Input + Slide-Up Filter Sheet Trigger */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id={`${id}-mobile-search-input`}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full h-9 pl-8 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {hasMobileFilterControls && (
              <button
                type="button"
                id={`${id}-mobile-filter-btn`}
                onClick={() => setIsMobileFilterOpen(true)}
                className={`h-9 px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  activeMobileFilterCount > 0
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>Filters</span>
                {activeMobileFilterCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold inline-flex items-center justify-center">
                    {activeMobileFilterCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Mobile Active Filter Chips (Removable pills + Clear all) */}
          {activeMobileFilterCount > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              {secondarySelectMeta.activeFilters.map((f, idx) => (
                <button
                  key={`sec-${idx}-${f.value}`}
                  type="button"
                  onClick={() => (f.onReset ? f.onReset() : setIsMobileFilterOpen(true))}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 cursor-pointer"
                >
                  <span className="truncate max-w-[160px]">
                    {f.filterName ? `${f.filterName}: ` : ''}
                    {f.label}
                  </span>
                  <X className="w-3 h-3 shrink-0" />
                </button>
              ))}

              {Object.entries(columnFilters).map(([colKey, val]) => {
                const col = columns.find((c) => (c.key || c.accessorKey) === colKey);
                const optLabel =
                  col?.filterOptions?.find((o) => o.value === val)?.label || val;
                return (
                  <button
                    key={`col-${colKey}`}
                    type="button"
                    onClick={() => handleFilterChange(colKey, 'ALL')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 cursor-pointer"
                  >
                    <span className="truncate max-w-[150px]">
                      {col?.header ? `${col.header}: ` : ''}
                      {optLabel}
                    </span>
                    <X className="w-3 h-3 shrink-0" />
                  </button>
                );
              })}

              {sortKey && (
                <button
                  type="button"
                  onClick={() => {
                    setSortKey(null);
                    setSortDirection(null);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 cursor-pointer"
                >
                  <span>
                    Sort:{' '}
                    {columns.find((c) => (c.key || c.accessorKey) === sortKey)?.header || sortKey}{' '}
                    {sortDirection === 'desc' ? '↓' : '↑'}
                  </span>
                  <X className="w-3 h-3 shrink-0" />
                </button>
              )}
            </div>
          )}

          {/* Mobile Row 2: Compact View Toggle, Optional Select Mode, Export + Primary Add CTA */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Compact Cards / Table Segmented Toggle */}
              <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileViewMode('cards')}
                  className={`inline-flex items-center justify-center p-1.5 rounded-md transition-colors cursor-pointer ${
                    mobileViewMode === 'cards'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                  title="Card View"
                  aria-label="Card View"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileViewMode('table')}
                  className={`inline-flex items-center justify-center p-1.5 rounded-md transition-colors cursor-pointer ${
                    mobileViewMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                  title="Table View"
                  aria-label="Table View"
                >
                  <Table2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Select Mode Toggle (only when batch actions exist in Cards view) */}
              {mobileViewMode === 'cards' && paginatedData.length > 0 && batchActions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (showMobileCheckboxes) {
                      setMobileSelectMode(false);
                      setSelectedIds(new Set());
                    } else {
                      setMobileSelectMode(true);
                    }
                  }}
                  className={`h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer ${
                    showMobileCheckboxes
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                  title={showMobileCheckboxes ? 'Exit batch selection' : 'Select records for batch actions'}
                >
                  <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>{showMobileCheckboxes ? 'Done' : 'Select'}</span>
                </button>
              )}

              {/* Compact Mobile Export Button */}
              {showToolbarExport && (
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    id={`${id}-mobile-export-btn`}
                    onClick={handleExportCsv}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                    title={`Export ${exportCount} records`}
                    aria-label={`Export ${exportCount} records`}
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>{exportCount}</span>
                  </button>
                  {onExport && exportCount > MAX_SAFE_PDF_ROWS && (
                    <button
                      type="button"
                      onClick={handleDirectFastCsv}
                      className="h-8 px-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      title="Instant Fast CSV export optimized for 10,000+ records"
                    >
                      <span>CSV</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {primaryAction && (
              <div className="max-w-full flex flex-wrap items-center gap-1.5 [&_button]:px-2.5 [&_button]:py-1.5 [&_button]:text-[11px] [&_button]:h-8">
                {primaryAction}
              </div>
            )}
          </div>

          {/* Mobile Select-All Helper Strip (Only visible when user turns on Select mode) */}
          {mobileViewMode === 'cards' && showMobileCheckboxes && paginatedData.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleSelectAll}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  allCurrentPageSelected
                    ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {allCurrentPageSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  {allCurrentPageSelected
                    ? `Deselect Page (${paginatedData.length})`
                    : `Select Page (${paginatedData.length})`}
                </span>
              </button>

              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {selectedIds.size} selected
              </span>
            </div>
          )}
        </div>

        {/* DESKTOP UNIFIED COMMAND TOOLBAR (md+ — Option A) */}
        <div className="hidden md:block space-y-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
            {/* Left / Center: Sleek Search + Uniform Filter Dropdowns + Reset */}
            <div className="flex flex-wrap items-center gap-2 flex-1 [&_select]:h-9 [&_select]:rounded-xl [&_select]:border-slate-200 [&_select]:dark:border-slate-700 [&_select]:text-xs [&_select]:font-medium">
              <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id={`${id}-search-input`}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full h-9 pl-9 pr-8 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {secondaryAction}

              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  id={`${id}-clear-filters-btn`}
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 rounded-xl transition-colors shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Right side: Subtle Record Counter Pill, Export (when not duplicated in header), Primary Action */}
            <div className="flex items-center flex-wrap gap-2 justify-between sm:justify-start lg:justify-end">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100/80 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                  {sortedData.length === data.length
                    ? `${data.length} ${data.length === 1 ? 'record' : 'records'}`
                    : `${sortedData.length} / ${data.length} records`}
                </span>

                {showToolbarExport && (
                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      id={`${id}-export-btn`}
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
                      title="Export Records"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" />
                      <span>Export ({exportCount})</span>
                    </button>
                    {onExport && exportCount > MAX_SAFE_PDF_ROWS && (
                      <button
                        type="button"
                        onClick={handleDirectFastCsv}
                        className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl hover:bg-emerald-100 transition-colors shrink-0 cursor-pointer"
                        title="Instant Fast CSV export optimized for 10,000+ records"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Fast CSV</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {primaryAction}
            </div>
          </div>

          {/* Option A: Removable Active Filter Chips Strip (appears cleanly whenever any filter is applied) */}
          {activeFiltersCount > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mr-1">
                Active filters:
              </span>

              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="w-3 h-3 shrink-0" />
                </button>
              )}

              {secondarySelectMeta.activeFilters.map((f, idx) => (
                <button
                  key={`desk-sec-${idx}-${f.value}`}
                  type="button"
                  onClick={() => f.onReset?.()}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  <span>
                    {f.filterName ? `${f.filterName}: ` : ''}
                    {f.label}
                  </span>
                  {f.onReset && <X className="w-3 h-3 shrink-0" />}
                </button>
              ))}

              {Object.entries(columnFilters).map(([colKey, val]) => {
                const col = columns.find((c) => (c.key || c.accessorKey) === colKey);
                const optLabel =
                  col?.filterOptions?.find((o) => o.value === val)?.label || val;
                return (
                  <button
                    key={`desk-col-${colKey}`}
                    type="button"
                    onClick={() => handleFilterChange(colKey, 'ALL')}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    <span>
                      {col?.header ? `${col.header}: ` : ''}
                      {optLabel}
                    </span>
                    <X className="w-3 h-3 shrink-0" />
                  </button>
                );
              })}

              {sortKey && (
                <button
                  type="button"
                  onClick={() => {
                    setSortKey(null);
                    setSortDirection(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 hover:bg-indigo-100 transition-colors cursor-pointer"
                >
                  <span>
                    Sort: {columns.find((c) => (c.key || c.accessorKey) === sortKey)?.header || sortKey}{' '}
                    {sortDirection === 'desc' ? '↓' : '↑'}
                  </span>
                  <X className="w-3 h-3 shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={handleClearFilters}
                className="ml-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Selected Batch Actions Bar */}
        {selectedIds.size > 0 && (
          <div className="mt-3 p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-blue-600 text-white">
                {selectedIds.size} Selected
              </span>
              <span className="text-xs text-blue-900 font-medium">
                Choose a batch operation to apply across all selected garments records:
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {batchActions
                .filter((action) => {
                  const resolvedLabel =
                    typeof action.label === 'function' ? action.label(selectedItems) : action.label;
                  const labelLower = resolvedLabel.toLowerCase();
                  if ((action.variant === 'danger' || labelLower.includes('delete') || labelLower.includes('remove')) && !effectiveCanDelete) {
                    return false;
                  }
                  if (labelLower.includes('export') && !effectiveCanExport) {
                    return false;
                  }
                  return true;
                })
                .map((action, idx) => {
                  const resolvedLabel =
                    typeof action.label === 'function' ? action.label(selectedItems) : action.label;
                  return (
                  <button
                    key={idx}
                    id={`${id}-batch-action-${idx}`}
                    disabled={action.disabled}
                    onClick={() => action.onClick(selectedItems)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors disabled:opacity-50 cursor-pointer ${action.variant === 'primary'
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : action.variant === 'danger'
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : action.variant === 'success'
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                      }`}
                  >
                    {action.icon}
                    <span>{resolvedLabel}</span>
                  </button>
                  );
                })}

              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 font-medium"
              >
                Deselect All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Card List View (< md when mobileViewMode === 'cards') */}
      {mobileViewMode === 'cards' && (
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {isLoading ? (
            <div className="px-4 py-12 text-center text-slate-500">
              <div className="inline-flex items-center gap-2 text-xs">
                <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <span>Synchronizing QMS live dataset...</span>
              </div>
            </div>
          ) : paginatedData.length === 0 ? (
            <div className="px-4 py-12 text-center text-slate-500">
              {data.length === 0 ? (
                <div className="max-w-sm mx-auto flex flex-col items-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/60 dark:to-indigo-950/60 border border-blue-100 dark:border-blue-800/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs">
                    {emptyIcon ?? <SlidersHorizontal className="w-6 h-6" />}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {emptyTitle || emptyMessage}
                    </p>
                    {emptyTitle && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {emptyMessage}
                      </p>
                    )}
                  </div>
                  {onEmptyAction && emptyActionLabel && (
                    <button
                      type="button"
                      onClick={onEmptyAction}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      <span>+ {emptyActionLabel}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="max-w-xs mx-auto space-y-2 text-xs">
                  <SlidersHorizontal className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700 dark:text-slate-200">{emptyMessage}</p>
                  {activeFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Reset search filters to see all records
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-2.5 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/40">
              {paginatedData.map((item, rowIdx) => {
                const isSelected = selectedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-all space-y-2.5 ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 shadow-2xs'
                    }`}
                  >
                    {/* Card Top Hero Row: Optional Checkbox + Paired Thumbnail/Primary Identity + Non-Overlapping Status/Badge */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-[175px] flex-1 overflow-hidden">
                        {showMobileCheckboxes && (
                          <button
                            type="button"
                            onClick={() => toggleSelectRow(item.id)}
                            aria-label="Select record"
                            className="mt-0.5 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer shrink-0"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-blue-600" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                            )}
                          </button>
                        )}

                        {heroMediaCol && (
                          <div className="shrink-0">
                            {renderColumnValue(heroMediaCol, item, rowIdx)}
                          </div>
                        )}

                        {primaryMobileCol && (
                          <div className="min-w-0 flex-1 overflow-hidden text-xs [&_.max-w-\[140px\]]:max-w-none [&_span]:max-w-full">
                            {renderColumnValue(primaryMobileCol, item, rowIdx)}
                          </div>
                        )}
                      </div>

                      {badgeMobileCol && (
                        <div className="shrink-0 max-w-full flex flex-wrap items-center justify-end gap-1 [&>*]:max-w-full">
                          {renderColumnValue(badgeMobileCol, item, rowIdx)}
                        </div>
                      )}
                    </div>

                    {/* Smart Zero-Orphan Metadata Grid */}
                    {mobileDetailLayout.length > 0 && (
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                        {mobileDetailLayout.map(({ col, spanFull }, colIdx) => {
                          const colKey = col.key || col.accessorKey || `mcol-${colIdx}`;
                          const val = renderColumnValue(col, item, rowIdx);
                          return (
                            <div
                              key={colKey}
                              className={`min-w-0 ${
                                spanFull
                                  ? 'col-span-2 bg-slate-50/70 dark:bg-slate-800/40 rounded-lg px-2.5 py-2 border border-slate-100 dark:border-slate-800/80'
                                  : ''
                              }`}
                            >
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate mb-0.5">
                                {col.header}
                              </div>
                              <div
                                className={`text-xs text-slate-700 dark:text-slate-200 break-words [&>*]:!text-left ${
                                  spanFull
                                    ? '[&_.truncate]:whitespace-normal [&_.truncate]:overflow-visible [&_.max-w-xs]:max-w-none [&_.max-w-sm]:max-w-none [&_.max-w-\[140px\]]:max-w-none'
                                    : ''
                                }`}
                              >
                                {val === null || val === undefined || val === '' ? '—' : val}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Card Footer Actions */}
                    {actionColumn && (
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1.5 flex-wrap [&_button]:min-h-[32px]">
                        {renderColumnValue(actionColumn, item, rowIdx)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Responsive Table Wrapper (Always visible on md+, optional on mobile via toggle) */}
      <div className={`${mobileViewMode === 'cards' ? 'hidden md:block' : 'block'} overflow-x-auto min-h-[300px] relative`}>
        <table
          className={`w-full text-left border-collapse text-xs ${tableLayout === 'fixed' ? 'table-fixed' : 'table-auto'}`}
        >
          {tableLayout === 'fixed' && (
            <colgroup>
              <col style={{ width: dense ? '36px' : '44px' }} />
              {columns.map((col, idx) => (
                <col
                  key={col.key || col.accessorKey || `col-group-${idx}`}
                  style={{ width: col.width }}
                />
              ))}
            </colgroup>
          )}
          {/* Table Header with integrated sorting, filtering, and multi-select */}
          <thead className="bg-slate-50/90 backdrop-blur-xs border-b border-slate-200 sticky top-0 z-10">
            <tr>
              {/* Multi-select Header Checkbox */}
              <th className={`${dense ? 'w-8 px-2 py-2' : 'w-10 px-3 py-3'} text-center`}>
                <button
                  id={`${id}-select-all-btn`}
                  onClick={toggleSelectAll}
                  aria-label="Select all visible records"
                  className="text-slate-500 hover:text-blue-600 transition-colors focus:outline-hidden"
                >
                  {allCurrentPageSelected ? (
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                  ) : someCurrentPageSelected ? (
                    <MinusSquare className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </th>

              {/* Column Headers */}
              {columns.map((col, colIdx) => {
                const colKey = col.key || col.accessorKey || `col-${colIdx}`;
                const isSorted = sortKey === colKey;
                const hasActiveFilter = Boolean(columnFilters[colKey]);

                return (
                  <th
                    key={colKey}
                    style={{
                      ...(col.width ? { width: col.width } : {}),
                      ...(col.minWidth ? { minWidth: col.minWidth } : {}),
                      ...(col.maxWidth ? { maxWidth: col.maxWidth } : {}),
                    }}
                    className={`${dense ? 'px-2 py-2 text-[11px]' : 'px-2.5 py-2.5 text-xs'} font-semibold text-slate-700 leading-snug ${col.align === 'center'
                      ? 'text-center'
                      : col.align === 'right'
                        ? 'text-right'
                        : 'text-left'
                      } ${col.className || ''}`}
                  >
                    <div className="flex items-center gap-1.5 group relative">
                      {/* Sortable Header Button */}
                      {col.sortable ? (
                        <button
                          id={`${id}-sort-${colKey}`}
                          onClick={() => handleSort(colKey)}
                          className={`inline-flex items-center gap-1 hover:text-blue-600 transition-colors focus:outline-hidden ${isSorted ? 'text-blue-700 font-bold' : ''
                            }`}
                          title={`Sort by ${col.header} (${isSorted ? sortDirection : 'click to sort'
                            })`}
                        >
                          <span>{col.header}</span>
                          <span className="shrink-0">
                            {isSorted ? (
                              sortDirection === 'asc' ? (
                                <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                              ) : (
                                <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                            )}
                          </span>
                        </button>
                      ) : (
                        <span>{col.header}</span>
                      )}

                      {/* Header Filter Dropdown (Multi-select / categorical filter per column) */}
                      {col.filterOptions && col.filterOptions.length > 0 && (
                        <div className="relative inline-block text-left">
                          <button
                            id={`${id}-filter-trigger-${colKey}`}
                            onClick={() =>
                              setActiveFilterDropdown(
                                activeFilterDropdown === colKey ? null : colKey
                              )
                            }
                            className={`p-1 rounded-sm transition-colors ${hasActiveFilter
                              ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-400'
                              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
                              }`}
                            title={`Filter by ${col.header}`}
                          >
                            <Filter className="w-3 h-3" />
                          </button>

                          {/* Filter Dropdown Popup */}
                          {activeFilterDropdown === colKey && (
                            <div className="absolute left-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100">
                              <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 flex items-center justify-between">
                                <span>Filter {col.header}</span>
                                <button
                                  onClick={() => setActiveFilterDropdown(null)}
                                  className="text-slate-400 hover:text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="max-h-56 overflow-y-auto py-1">
                                <button
                                  onClick={() => handleFilterChange(colKey, 'ALL')}
                                  className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${!hasActiveFilter
                                    ? 'text-blue-600 font-semibold bg-blue-50/50'
                                    : 'text-slate-700'
                                    }`}
                                >
                                  <span>All ({data.length})</span>
                                  {!hasActiveFilter && <span className="text-blue-600">✓</span>}
                                </button>

                                {col.filterOptions.map((opt) => {
                                  const isSelected = columnFilters[colKey] === opt.value;
                                  const matchCount = data.filter((item) => {
                                    let raw = col.accessor
                                      ? col.accessor(item)
                                      : (item as any)[colKey];
                                    return String(raw) === opt.value;
                                  }).length;

                                  return (
                                    <button
                                      key={opt.value}
                                      onClick={() => handleFilterChange(colKey, opt.value)}
                                      className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${isSelected
                                        ? 'text-blue-600 font-semibold bg-blue-50/50'
                                        : 'text-slate-700'
                                        }`}
                                    >
                                      <span className="truncate mr-2">{opt.label}</span>
                                      <span className="text-[10px] text-slate-400">
                                        ({matchCount})
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-12 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span>Synchronizing QMS live dataset...</span>
                  </div>
                </td>
              </tr>
            ) : paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-14 text-center text-slate-500">
                  {data.length === 0 ? (
                    <div className="max-w-md mx-auto flex flex-col items-center space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/60 dark:to-indigo-950/60 border border-blue-100 dark:border-blue-800/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs">
                        {emptyIcon ?? <SlidersHorizontal className="w-7 h-7" />}
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          {emptyTitle || emptyMessage}
                        </p>
                        {emptyTitle && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {emptyMessage}
                          </p>
                        )}
                      </div>
                      {onEmptyAction && emptyActionLabel && (
                        <button
                          type="button"
                          onClick={onEmptyAction}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <span>+ {emptyActionLabel}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="max-w-xs mx-auto space-y-2">
                      <SlidersHorizontal className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-700 dark:text-slate-200">{emptyMessage}</p>
                      {activeFiltersCount > 0 && (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Reset search filters to see all records
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              paginatedData.map((item, rowIdx) => {
                const isSelected = selectedIds.has(item.id);
                return (
                  <tr
                    key={item.id}
                    id={`${id}-row-${item.id}`}
                    className={`transition-colors ${isSelected
                      ? 'bg-blue-50/60 hover:bg-blue-50'
                      : 'hover:bg-slate-50/80 bg-white'
                      }`}
                  >
                    {/* Multi-Select Row Checkbox */}
                    <td className={`${dense ? 'px-2 py-1.5' : 'px-3 py-3'} text-center`}>
                      <button
                        id={`${id}-select-row-${item.id}`}
                        onClick={() => toggleSelectRow(item.id)}
                        className="text-slate-400 hover:text-blue-600 transition-colors focus:outline-hidden"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 hover:text-slate-400" />
                        )}
                      </button>
                    </td>

                    {/* Column Cells */}
                    {columns.map((col, colIdx) => {
                      const colKey = col.key || col.accessorKey || `col-${colIdx}`;
                      const keepNoWrap =
                        col.wrap === false ||
                        col.className?.includes('whitespace-nowrap') ||
                        colKey === 'actions' ||
                        col.align === 'right';
                      return (
                        <td
                          key={colKey}
                          style={{
                            ...(col.width ? { width: col.width } : {}),
                            ...(col.minWidth ? { minWidth: col.minWidth } : {}),
                            ...(col.maxWidth ? { maxWidth: col.maxWidth } : {}),
                          }}
                          className={`${dense ? 'px-2 py-1.5' : 'px-2.5 py-2'} text-slate-700 align-middle ${keepNoWrap
                            ? 'whitespace-nowrap'
                            : 'whitespace-normal break-words'
                            } ${col.align === 'center'
                              ? 'text-center'
                              : col.align === 'right'
                                ? 'text-right'
                                : 'text-left'
                            } ${col.className || ''}`}
                        >
                          {col.render
                            ? col.render(item, rowIdx)
                            : col.cell
                              ? col.cell(item, rowIdx)
                              : col.accessor
                                ? col.accessor(item)
                                : (item as any)[colKey]}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3 sm:px-5 sm:py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-xs">
        <div className="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-3 text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span>Rows:</span>
            <select
              id={`${id}-pagesize-select`}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
          <span>
            Page <span className="font-semibold text-slate-800 dark:text-slate-200">{currentPage}</span> of{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">{totalPages}</span>
            <span className="md:hidden text-slate-400"> · {sortedData.length} items</span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            id={`${id}-prev-page-btn`}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Page indicator pills */}
          {visiblePageNumbers.map((pageNum) => (
            <button
              type="button"
              key={pageNum}
              onClick={() => setCurrentPage(pageNum)}
              className={`w-7 h-7 rounded-md font-medium transition-colors cursor-pointer ${currentPage === pageNum
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            id={`${id}-next-page-btn`}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* MOBILE SLIDE-UP FILTER & SORT BOTTOM SHEET (< md only, rendered via Portal) */}
      {isMobileFilterOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] md:hidden bg-slate-950/50 backdrop-blur-2xs flex items-end animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-label="Filter and Sort Records"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsMobileFilterOpen(false);
            }}
          >
            <div className="w-full bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 shadow-2xl max-h-[84vh] flex flex-col pb-[env(safe-area-inset-bottom)] animate-in slide-in-from-bottom-4 duration-200">
              {/* Drag Handle */}
              <div className="pt-3 pb-1 flex justify-center shrink-0">
                <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>

              {/* Drawer Header (Option C: Title + Reset All + Close) */}
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Filter &amp; Sort
                  </h3>
                  {activeMobileFilterCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold border border-blue-200 dark:border-blue-800">
                      {activeMobileFilterCount} active
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {activeFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Reset All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsMobileFilterOpen(false)}
                    aria-label="Close filter sheet"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Filter Controls */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
                {/* Module-Provided Filters (secondaryAction) */}
                {secondaryAction && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Filters
                    </div>
                    <div className="[&>div]:flex [&>div]:flex-col [&>div]:items-stretch [&>div]:gap-2.5 [&>div]:w-full [&>div>div]:w-fit [&_select]:w-full [&_select]:max-w-none [&_select]:h-10 [&_select]:px-3 [&_select]:text-xs [&_select]:rounded-xl [&_select]:bg-slate-50 dark:[&_select]:bg-slate-800 [&_select]:border-slate-200 dark:[&_select]:border-slate-700">
                      {secondaryAction}
                    </div>
                  </div>
                )}

                {/* Deduplicated Column Filters */}
                {mobileColumnFiltersToShow.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {secondaryAction ? 'Additional Filters' : 'Column Filters'}
                    </div>
                    <div className="space-y-2.5">
                      {mobileColumnFiltersToShow.map((col, idx) => {
                        const colKey = col.key || col.accessorKey || `mfilter-${idx}`;
                        const currentFilter = columnFilters[colKey] || 'ALL';
                        return (
                          <div key={colKey} className="space-y-1">
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {col.header}
                            </label>
                            <select
                              aria-label={`Filter by ${col.header}`}
                              value={currentFilter}
                              onChange={(e) => handleFilterChange(colKey, e.target.value)}
                              className={`w-full h-10 px-3 rounded-xl text-xs font-medium border transition-colors ${
                                currentFilter !== 'ALL'
                                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-semibold'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <option value="ALL">All {col.header}</option>
                              {col.filterOptions?.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sort Order */}
                {sortableColumns.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Sort By
                    </label>
                    <select
                      aria-label="Sort records"
                      value={sortKey ? `${sortKey}:${sortDirection || 'asc'}` : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          setSortKey(null);
                          setSortDirection(null);
                          return;
                        }
                        const [k, dir] = val.split(':');
                        setSortKey(k);
                        setSortDirection((dir as SortDirection) || 'asc');
                      }}
                      className="w-full h-10 px-3 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <option value="">Default Order</option>
                      {sortableColumns.map((col, idx) => {
                        const k = col.key || col.accessorKey || `col-${idx}`;
                        return (
                          <React.Fragment key={k}>
                            <option value={`${k}:asc`}>{col.header} (A–Z / Low–High)</option>
                            <option value={`${k}:desc`}>{col.header} (Z–A / High–Low)</option>
                          </React.Fragment>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {/* Sticky Drawer Footer */}
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2.5 shrink-0">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:bg-slate-100"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="flex-1 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  Apply Filters ({sortedData.length} {sortedData.length === 1 ? 'Result' : 'Results'})
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
