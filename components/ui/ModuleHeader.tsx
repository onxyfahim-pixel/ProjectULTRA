'use client';

import React from 'react';
import { LayoutDashboard, Table2, ArrowRight } from 'lucide-react';

export type ModuleViewMode = 'summary' | 'list' | 'buyer' | string;

export interface ModuleTabOption {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number | string;
}

export interface ModuleHeaderProps {
  id?: string;
  className?: string;
  title: string;
  subtitle?: string;
  moduleCode?: string;
  badge?: string;
  activeView: ModuleViewMode;
  onViewChange: (view: any) => void;
  summaryLabel?: string;
  listLabel?: string;
  summaryCount?: number | string;
  listCount?: number | string;
  customTabs?: ModuleTabOption[];
  actions?: React.ReactNode;
  layout?: 'auto' | 'inline' | 'stacked';
}

/**
 * Option A — Frameless Executive Module Header
 * Clean title + crisp right-aligned actions sitting directly on the workspace canvas,
 * paired with a full-width underline tab bar below (zero stacked card bloat, zero noisy subtitles).
 */
export function ModuleHeader({
  id = 'module-header',
  className = '',
  title,
  activeView,
  onViewChange,
  summaryLabel = 'Summary',
  listLabel = 'List',
  summaryCount,
  listCount,
  customTabs,
  actions,
}: ModuleHeaderProps) {
  const tabsToRender: ModuleTabOption[] =
    customTabs && customTabs.length > 0
      ? customTabs
      : [
          {
            id: 'summary',
            label: summaryLabel,
            icon: LayoutDashboard,
            count: summaryCount,
          },
          {
            id: 'list',
            label: listLabel,
            icon: Table2,
            count: listCount,
          },
        ];

  return (
    <div id={id} className={`w-full space-y-3 ${className}`}>
      {/* Row 1: Frameless Bold Title + Clean Right Action Cluster */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
          {title}
        </h2>

        {actions && (
          <div className="flex items-center flex-wrap gap-2 shrink-0 justify-end">
            {actions}
          </div>
        )}
      </div>

      {/* Row 2: Full-Width Clean Underline Tab Bar */}
      <div className="border-b border-slate-200/90 dark:border-slate-800">
        <div
          id={`${id}-tabs`}
          className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar -mb-px"
          role="tablist"
        >
          {tabsToRender.map((tab) => {
            const isActive = activeView === tab.id;
            const IconComp = tab.icon;
            return (
              <button
                key={tab.id}
                id={`${id}-${tab.id}-btn`}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onViewChange(tab.id)}
                className={`relative inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-[13px] transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap border-b-2 ${
                  isActive
                    ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400 font-bold'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700 font-medium'
                }`}
              >
                {IconComp && (
                  <IconComp
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                )}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full font-semibold leading-none shrink-0 ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700/80'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SwitchToListBanner({
  label = 'View Detailed Records in Data List',
  onSwitchToList,
  recordCount,
}: {
  label?: string;
  onSwitchToList: () => void;
  recordCount?: number;
}) {
  return (
    <div className="px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="text-xs text-slate-700 dark:text-slate-300">
        <span className="font-bold text-slate-900 dark:text-white">Full Register Ready — </span>
        <span className="text-slate-500 dark:text-slate-400">
          {recordCount
            ? `Showing summary analytics across all ${recordCount} records.`
            : 'Switch to full list to filter, search, and perform bulk actions.'}
        </span>
      </div>
      <button
        type="button"
        onClick={onSwitchToList}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-2xs shrink-0 cursor-pointer"
      >
        <span>{label}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
