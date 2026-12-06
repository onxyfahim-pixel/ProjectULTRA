'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { useAppearance } from '@/hooks/use-appearance';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  delta?: {
    value: string;
    isPositive: boolean;
    label?: string;
  };
  icon: LucideIcon | React.ReactNode;
  iconBgColor?: string;
  iconColor?: string;
  tone?: 'blue' | 'emerald' | 'rose' | 'amber' | 'indigo' | 'purple' | 'slate';
  progressPercent?: number;
  badge?: string;
  id?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  delta,
  icon,
  iconBgColor,
  iconColor,
  tone,
  progressPercent,
  badge,
  id,
}: StatCardProps) {
  const { appearance } = useAppearance();
  const isDarkCmd = appearance.dashboardTemplate === 'executive_dark';
  const isGlass = appearance.dashboardTemplate === 'soft_glass';
  const isIndustrial = appearance.dashboardTemplate === 'industrial_pro';
  const cardMode = appearance.dashboardCardStyle;

  const toneMap: Record<
    string,
    { bg: string; text: string; topBorder: string; leftBorder: string; grad: string; bar: string }
  > = {
    blue: {
      bg: 'bg-blue-50',
      text: 'text-blue-600',
      topBorder: 'border-t-[3px] border-t-blue-600',
      leftBorder: 'border-l-4 border-l-blue-600',
      grad: 'bg-gradient-to-br from-blue-600 to-indigo-700 border-blue-500/40 text-white',
      bar: 'bg-blue-600',
    },
    emerald: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-600',
      topBorder: 'border-t-[3px] border-t-emerald-600',
      leftBorder: 'border-l-4 border-l-emerald-600',
      grad: 'bg-gradient-to-br from-emerald-600 to-teal-700 border-emerald-500/40 text-white',
      bar: 'bg-emerald-600',
    },
    rose: {
      bg: 'bg-rose-50',
      text: 'text-rose-600',
      topBorder: 'border-t-[3px] border-t-rose-600',
      leftBorder: 'border-l-4 border-l-rose-600',
      grad: 'bg-gradient-to-br from-rose-600 to-pink-700 border-rose-500/40 text-white',
      bar: 'bg-rose-600',
    },
    amber: {
      bg: 'bg-amber-50',
      text: 'text-amber-600',
      topBorder: 'border-t-[3px] border-t-amber-500',
      leftBorder: 'border-l-4 border-l-amber-500',
      grad: 'bg-gradient-to-br from-amber-500 to-orange-600 border-amber-400/40 text-white',
      bar: 'bg-amber-500',
    },
    indigo: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-600',
      topBorder: 'border-t-[3px] border-t-indigo-600',
      leftBorder: 'border-l-4 border-l-indigo-600',
      grad: 'bg-gradient-to-br from-indigo-600 to-violet-700 border-indigo-500/40 text-white',
      bar: 'bg-indigo-600',
    },
    purple: {
      bg: 'bg-purple-50',
      text: 'text-purple-600',
      topBorder: 'border-t-[3px] border-t-purple-600',
      leftBorder: 'border-l-4 border-l-purple-600',
      grad: 'bg-gradient-to-br from-purple-600 to-indigo-700 border-purple-500/40 text-white',
      bar: 'bg-purple-600',
    },
    slate: {
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      topBorder: 'border-t-[3px] border-t-slate-600',
      leftBorder: 'border-l-4 border-l-slate-600',
      grad: 'bg-gradient-to-br from-slate-700 to-slate-900 border-slate-600 text-white',
      bar: 'bg-slate-700',
    },
  };

  const t = toneMap[tone || 'blue'] || toneMap.blue;
  const finalBgColor = iconBgColor || t.bg;
  const finalIconColor = iconColor || t.text;
  const isSolid = cardMode === 'solid_gradient';

  let containerCls =
    'bg-white dark:bg-slate-900 rounded-xl border border-[#e6e8ec] dark:border-slate-800 p-3.5 sm:p-4 shadow-2xs hover:border-slate-300/90 hover:shadow-xs transition-all duration-150 min-w-0';

  if (isSolid) {
    containerCls = `${t.grad} rounded-2xl border p-3.5 sm:p-4 shadow-md hover:brightness-105 transition-all duration-150 min-w-0`;
  } else if (isDarkCmd) {
    const accent =
      cardMode === 'white_top_accent' ? t.topBorder : cardMode === 'white_left_stripe' ? t.leftBorder : '';
    containerCls = `bg-[#111827] rounded-xl border border-slate-800 ${accent} p-3.5 sm:p-4 shadow-lg shadow-black/20 hover:border-slate-700 transition-all duration-150 min-w-0`;
  } else if (cardMode === 'white_top_accent') {
    containerCls = `bg-white dark:bg-slate-900 rounded-xl border border-[#e6e8ec] dark:border-slate-800 ${t.topBorder} p-3.5 sm:p-4 shadow-xs hover:shadow-sm transition-all duration-150 min-w-0`;
  } else if (cardMode === 'white_left_stripe') {
    containerCls = `bg-white dark:bg-slate-900 ${isIndustrial ? 'rounded-lg' : 'rounded-xl'} border border-[#e6e8ec] dark:border-slate-800 ${t.leftBorder} p-3.5 sm:p-4 shadow-xs hover:shadow-sm transition-all duration-150 min-w-0`;
  } else if (isGlass) {
    containerCls =
      'bg-white/75 dark:bg-slate-900/70 backdrop-blur-xl rounded-2xl border border-white/80 dark:border-slate-700/60 p-3.5 sm:p-4 shadow-md transition-all duration-150 min-w-0';
  }

  const renderIcon = () => {
    if (React.isValidElement(icon)) {
      return icon;
    }
    if (typeof icon === 'function') {
      const IconComponent = icon as LucideIcon;
      return <IconComponent className="w-5 h-5" />;
    }
    return null;
  };

  return (
    <div id={id} className={containerCls}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider truncate block ${
                isSolid ? 'text-white/80' : isDarkCmd ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {title}
            </span>
            {badge && (
              <span
                className={`text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0 ${
                  isSolid
                    ? 'bg-white/20 text-white'
                    : isDarkCmd
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold tracking-tight truncate tabular-nums ${
              isSolid || isDarkCmd ? 'text-white' : 'text-slate-900 dark:text-white'
            } ${cardMode === 'white_left_stripe' ? 'font-mono' : ''}`}
          >
            {value}
          </div>
        </div>
        <div
          className={`p-2.5 rounded-lg shrink-0 ${
            isSolid
              ? 'bg-white/20 text-white border border-white/25'
              : `${finalBgColor} ${finalIconColor}`
          }`}
        >
          {renderIcon()}
        </div>
      </div>

      {(subtitle || delta) && (
        <div className="mt-3 flex items-center gap-2 text-xs flex-wrap min-w-0">
          {delta && (
            <span
              className={`font-semibold flex items-center gap-0.5 shrink-0 ${
                isSolid
                  ? 'text-white'
                  : delta.isPositive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {delta.isPositive ? '↑' : '↓'} {delta.value}
            </span>
          )}
          {subtitle && (
            <span
              className={`font-medium truncate ${
                isSolid ? 'text-white/80' : isDarkCmd ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}

      {typeof progressPercent === 'number' && (
        <div className="mt-3">
          <div
            className={`w-full h-1.5 overflow-hidden ${
              appearance.dashboardChartStyle === 'sharp_striped' ? 'rounded-none' : 'rounded-full'
            } ${isSolid ? 'bg-white/25' : isDarkCmd ? 'bg-slate-800' : 'bg-slate-100 dark:bg-slate-800'}`}
          >
            <div
              className={`h-full transition-all duration-500 ${
                appearance.dashboardChartStyle === 'sharp_striped' ? 'rounded-none' : 'rounded-full'
              } ${isSolid ? 'bg-white' : t.bar}`}
              style={{ width: `${Math.min(Math.max(progressPercent, 0), 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
