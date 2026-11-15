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

export function ModuleHeader({
  id = 'module-header',
  className = '',
  title,
  subtitle,
  moduleCode,
  badge,
  activeView,
  onViewChange,
  summaryLabel = 'Summary',
  listLabel = 'List',
  summaryCount,
  listCount,
  customTabs,
  actions,
  layout = 'auto',
}: ModuleHeaderProps) {
  const tabsToRender: ModuleTabOption[] = customTabs && customTabs.length > 0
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

  const isStacked = layout === 'stacked' || (layout === 'auto' && tabsToRender.length > 3);

  if (isStacked) {
    return (
      <div id={id} className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3.5 ${className}`}>
        {/* Top: Title, Subtitle, Badges & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            {(moduleCode || badge) && (
              <div className="flex items-center gap-2 flex-wrap">
                {moduleCode && (
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                    {moduleCode}
                  </span>
                )}
                {badge && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shrink-0">
                    {badge}
                  </span>
                )}
              </div>
            )}
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {actions && (
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              {actions}
            </div>
          )}
        </div>

        {/* Bottom: Fluent Tab Navigation Row */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div
            id={`${id}-tabs`}
            className="flex items-center p-1 bg-slate-100/90 dark:bg-slate-800/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xs gap-1 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700"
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs border border-slate-200/80 dark:border-slate-700 font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {IconComp && <IconComp className="w-3.5 h-3.5 shrink-0" />}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-semibold shrink-0 ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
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

  return (
    <div id={id} className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs ${className}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Title & Metadata */}
        <div className={`min-w-[260px] shrink-0 ${subtitle || moduleCode || badge ? 'space-y-1' : ''}`}>
          {(moduleCode || badge) && (
            <div className="flex items-center gap-2 flex-wrap">
              {moduleCode && (
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                  {moduleCode}
                </span>
              )}
              {badge && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shrink-0">
                  {badge}
                </span>
              )}
            </div>
          )}
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Right: Summary / List / Custom Tabs & Actions */}
        <div className="flex items-center gap-3 flex-wrap max-w-full justify-end">
          {/* Segmented Top View Toggle Buttons */}
          <div
            id={`${id}-tabs`}
            className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs gap-1 overflow-x-auto max-w-full"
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
                  className={`inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs border border-slate-200/80 dark:border-slate-700 font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {IconComp && <IconComp className="w-3.5 h-3.5 shrink-0" />}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-semibold shrink-0 ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {actions && <div className="flex items-center gap-2">{actions}</div>}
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
    <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="text-xs text-blue-900 dark:text-blue-200">
        <span className="font-semibold">Looking for the full register?</span>{' '}
        <span className="text-blue-700 dark:text-blue-300">
          {recordCount ? `Showing summary analytics across all ${recordCount} records.` : 'Switch to full list to filter, search, and perform bulk actions.'}
        </span>
      </div>
      <button
        type="button"
        onClick={onSwitchToList}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-xs shrink-0 cursor-pointer"
      >
        <span>{label}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
