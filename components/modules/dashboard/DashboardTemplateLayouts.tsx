'use client';

import React from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Gauge,
  Package,
  RefreshCw,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { DashboardDesignTheme } from '@/lib/utils/dashboard-design-presets';

export interface DashboardTemplateLayoutsProps {
  dashTheme: DashboardDesignTheme;
  onNavigateTab: (tab: string) => void;
  // Live numeric metrics for custom template-specific hero/SCADA/Bento widgets
  buyerOrderMetrics: {
    totalOrderQty: number;
    totalStyles: number;
    totalPos: number;
  };
  sewingSummary: {
    totalOutput: number;
    totalTarget: number;
    efficiency: number | null;
    dhu: number | null;
    totalRejects: number;
  };
  finishingSummary: {
    totalOutput: number;
    totalTarget: number;
    efficiency: number | null;
    dhu: number | null;
    totalRejects: number;
  };
  inspectionMetrics: {
    totalQty: number;
    passQty: number;
    recheckQty: number;
    failQty: number;
  };
  auditMetrics: {
    total: number;
    passed: number;
    major: number;
    minor: number;
    pending: number;
    passRate: number | null;
    sparkline: number[];
  };
  // Pre-rendered live interactive panels from DashboardView (preserving all filters, hover tooltips & state)
  dateFilterBar: React.ReactNode;
  kpiCardOrders: React.ReactNode;
  kpiCardSewing: React.ReactNode;
  kpiCardFinishing: React.ReactNode;
  kpiCardInspection: React.ReactNode;
  kpiCardAudit: React.ReactNode;
  hourlyProductionPanel: React.ReactNode;
  alertsPanel: React.ReactNode;
  top5DefectsPanel: React.ReactNode;
  qualityTrendPanel: React.ReactNode;
  auditSummaryPanel: React.ReactNode;
  quickActionsPanel: React.ReactNode;
  keyInsightsKpiPanel: React.ReactNode;
  excellenceBanner: React.ReactNode;
  skylineArt: React.ReactNode;
}

export function DashboardTemplateLayouts({
  dashTheme,
  onNavigateTab,
  buyerOrderMetrics,
  sewingSummary,
  finishingSummary,
  inspectionMetrics,
  auditMetrics,
  dateFilterBar,
  kpiCardOrders,
  kpiCardSewing,
  kpiCardFinishing,
  kpiCardInspection,
  kpiCardAudit,
  hourlyProductionPanel,
  alertsPanel,
  top5DefectsPanel,
  qualityTrendPanel,
  auditSummaryPanel,
  quickActionsPanel,
  keyInsightsKpiPanel,
  skylineArt,
}: DashboardTemplateLayoutsProps) {
  const { template } = dashTheme;

  // Inspection split percentages for Bento & Spotlight visual bars
  const inspTotal = Math.max(1, inspectionMetrics.totalQty);
  const inspPassPct = Math.round((inspectionMetrics.passQty / inspTotal) * 100);
  const inspRecheckPct = Math.round((inspectionMetrics.recheckQty / inspTotal) * 100);
  const inspFailPct = Math.max(0, 100 - inspPassPct - inspRecheckPct);

  const sewEffClamp = Math.min(100, Math.max(0, sewingSummary.efficiency ?? 0));
  const finEffClamp = Math.min(100, Math.max(0, finishingSummary.efficiency ?? 0));

  const compactQuickActions = (variant: 'light' | 'glass' | 'dark' | 'industrial') => {
    const btnCls =
      variant === 'glass'
        ? 'px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer backdrop-blur-md'
        : variant === 'dark'
          ? 'px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-100 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer'
          : variant === 'industrial'
            ? 'px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[10.5px] font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer uppercase'
            : 'px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer';

    const secondaryCls =
      variant === 'light'
        ? 'px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer'
        : btnCls;

    return (
      <>
        <button type="button" onClick={() => onNavigateTab('report_analysis')} className={btnCls}>
          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
          <span>Reports</span>
        </button>
        <button type="button" onClick={() => onNavigateTab('audit')} className={secondaryCls}>
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
          <span>Start Audit</span>
        </button>
        <button type="button" onClick={() => onNavigateTab('capa')} className={secondaryCls}>
          <RefreshCw className="w-3.5 h-3.5 shrink-0 text-violet-500" />
          <span>CAPA</span>
        </button>
        <button type="button" onClick={() => onNavigateTab('inventory')} className={secondaryCls}>
          <Package className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Inventory</span>
        </button>
      </>
    );
  };

  // =========================================================================
  // TEMPLATE 2: MODERN BENTO ANALYTICS (clean_saas)
  // Top Command Toolbar + Asymmetric 8/4 Bento Grid with Dedicated Right Ops Rail
  // =========================================================================
  if (template === 'clean_saas') {
    return (
      <div className="w-full flex flex-col gap-3">
        {/* Top Executive Bento Header + Inline Quick Actions */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Gauge className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white truncate">
                  Executive Operations Overview
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800">
                  Live Sync
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {buyerOrderMetrics.totalPos} POs · {buyerOrderMetrics.totalStyles} Active Styles · {auditMetrics.passed}/{auditMetrics.total} Audits Passed
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {compactQuickActions('light')}
          </div>
        </div>

        {/* Date Filter Bar */}
        {dateFilterBar}

        {/* Main 8/4 Asymmetric Bento Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* LEFT 8 COLS: Hero Bento Cards + Progress Strip + Wide Production Chart + Split Analytics */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            {/* Hero 2-Col Feature Cards (Order Book + Final AQL Visual Split Bar) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('buyer_order')}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 border-t-[3px] border-t-blue-600 p-4 text-left hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Order Pipeline Volume
                    </span>
                    <div className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-0.5 tabular-nums">
                      {buyerOrderMetrics.totalOrderQty.toLocaleString()}
                      <span className="text-xs font-bold text-slate-400 ml-1.5">pcs</span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Active POs</div>
                    <div className="text-sm font-black font-mono text-slate-800 dark:text-slate-100">{buyerOrderMetrics.totalPos}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Unique Styles</div>
                    <div className="text-sm font-black font-mono text-blue-600 dark:text-blue-400">{buyerOrderMetrics.totalStyles}</div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('inspections')}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 border-t-[3px] border-t-teal-600 p-4 text-left hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Final Inspection AQL
                    </span>
                    <div className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-0.5 tabular-nums">
                      {inspectionMetrics.totalQty.toLocaleString()}
                      <span className="text-xs font-bold text-slate-400 ml-1.5">pcs</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-black font-mono bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800">
                    {inspPassPct}% Pass
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                    <div style={{ width: `${inspPassPct}%` }} className="bg-emerald-500 h-full" />
                    <div style={{ width: `${inspRecheckPct}%` }} className="bg-amber-400 h-full" />
                    <div style={{ width: `${inspFailPct}%` }} className="bg-rose-500 h-full" />
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] font-mono font-bold">
                    <span className="text-emerald-600">Pass: {inspectionMetrics.passQty.toLocaleString()}</span>
                    <span className="text-amber-600">Recheck: {inspectionMetrics.recheckQty.toLocaleString()}</span>
                    <span className="text-rose-600">Fail: {inspectionMetrics.failQty.toLocaleString()}</span>
                  </div>
                </div>
              </button>
            </div>

            {/* 3-Card Efficiency & Audit Row with Live Progress Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('production')}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-3.5 text-left hover:border-emerald-300 transition-all cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                    <Shirt className="w-3.5 h-3.5 text-emerald-600" /> Sewing Output
                  </span>
                  <span className="text-[10.5px] font-mono font-black text-emerald-600">
                    {sewingSummary.efficiency !== null ? `${sewingSummary.efficiency}% Eff` : '—'}
                  </span>
                </div>
                <div className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {sewingSummary.totalOutput.toLocaleString()} <span className="text-[10px] font-sans font-semibold text-slate-400">pcs</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div style={{ width: `${sewEffClamp}%` }} className="h-full rounded-full bg-emerald-500" />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>DHU: <strong className="text-slate-700 dark:text-slate-200">{sewingSummary.dhu ?? '—'}%</strong></span>
                  <span>Rej: <strong className="text-rose-600">{sewingSummary.totalRejects}</strong></span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('production')}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-3.5 text-left hover:border-purple-300 transition-all cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" /> Finishing Output
                  </span>
                  <span className="text-[10.5px] font-mono font-black text-purple-600">
                    {finishingSummary.efficiency !== null ? `${finishingSummary.efficiency}% Eff` : '—'}
                  </span>
                </div>
                <div className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {finishingSummary.totalOutput.toLocaleString()} <span className="text-[10px] font-sans font-semibold text-slate-400">pcs</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div style={{ width: `${finEffClamp}%` }} className="h-full rounded-full bg-purple-500" />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>DHU: <strong className="text-slate-700 dark:text-slate-200">{finishingSummary.dhu ?? '—'}%</strong></span>
                  <span>Rej: <strong className="text-rose-600">{finishingSummary.totalRejects}</strong></span>
                </div>
              </button>

              <div className="flex flex-col">{kpiCardAudit}</div>
            </div>

            {/* Full-Width Bento Production Bar Chart */}
            <div className="min-h-[255px] flex flex-col">{hourlyProductionPanel}</div>

            {/* 2-Col Bottom Analytics Split */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="min-h-[235px] flex flex-col">{top5DefectsPanel}</div>
              <div className="min-h-[235px] flex flex-col">{qualityTrendPanel}</div>
            </div>
          </div>

          {/* RIGHT 4 COLS: Dedicated Operations & Governance Rail */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="min-h-[210px] flex flex-col">{auditSummaryPanel}</div>
            <div className="min-h-[290px] max-h-[340px] flex flex-col">{alertsPanel}</div>
            <div>{keyInsightsKpiPanel}</div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 3: EXECUTIVE SPOTLIGHT HERO (aurora_vivid)
  // Vivid Full-Width Hero Showcase AT THE TOP with Embedded Glass KPIs + 7/5 Split
  // =========================================================================
  if (template === 'aurora_vivid') {
    return (
      <div className="w-full flex flex-col gap-3">
        {/* TOP FULL-WIDTH VIVID GRADIENT HERO WITH EMBEDDED FROSTED KPI STRIP */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-700 via-violet-600 to-fuchsia-600 text-white p-4 sm:p-5 shadow-lg shadow-indigo-500/20">
          <div
            className="hidden lg:block absolute right-0 top-0 bottom-0 w-[34%] opacity-25 pointer-events-none"
            style={{ clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 0% 100%)' }}
          >
            {skylineArt}
          </div>

          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
                    Executive Command Spotlight
                  </span>
                  <h1 className="text-lg sm:text-xl font-black tracking-tight text-white leading-tight">
                    Together for Excellence
                  </h1>
                  <p className="text-xs text-white/80">
                    Drive Quality • Improve Productivity • Real-Time Garments QMS Intelligence
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {compactQuickActions('glass')}
              </div>
            </div>

            {/* 4 Embedded Frosted-Glass Hero KPI Tiles */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('buyer_order')}
                className="rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-md p-3 text-left transition-all cursor-pointer"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">Total Order Qty</div>
                <div className="text-xl font-black font-mono text-white mt-0.5">
                  {buyerOrderMetrics.totalOrderQty.toLocaleString()}
                </div>
                <div className="text-[10.5px] text-amber-200 font-semibold mt-0.5">
                  {buyerOrderMetrics.totalPos} POs · {buyerOrderMetrics.totalStyles} Styles
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('production')}
                className="rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-md p-3 text-left transition-all cursor-pointer"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">Sewing Output</div>
                <div className="text-xl font-black font-mono text-white mt-0.5">
                  {sewingSummary.totalOutput.toLocaleString()}
                </div>
                <div className="text-[10.5px] text-emerald-200 font-semibold mt-0.5">
                  Eff {sewingSummary.efficiency ?? '—'}% · DHU {sewingSummary.dhu ?? '—'}%
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('production')}
                className="rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-md p-3 text-left transition-all cursor-pointer"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">Finishing Output</div>
                <div className="text-xl font-black font-mono text-white mt-0.5">
                  {finishingSummary.totalOutput.toLocaleString()}
                </div>
                <div className="text-[10.5px] text-sky-200 font-semibold mt-0.5">
                  Eff {finishingSummary.efficiency ?? '—'}% · Rej {finishingSummary.totalRejects}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('audit')}
                className="rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-md p-3 text-left transition-all cursor-pointer"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">Audit Pass Rate</div>
                <div className="text-xl font-black font-mono text-white mt-0.5">
                  {auditMetrics.passRate !== null ? `${auditMetrics.passRate}%` : '—'}
                </div>
                <div className="text-[10.5px] text-amber-200 font-semibold mt-0.5">
                  {auditMetrics.passed} of {auditMetrics.total} Passed
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Date Filter Bar */}
        {dateFilterBar}

        {/* Mid-Section 7/5 Spotlight Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 min-h-[280px] flex flex-col">{hourlyProductionPanel}</div>
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div>{kpiCardInspection}</div>
            <div className="flex-1 min-h-[180px] flex flex-col">{auditSummaryPanel}</div>
          </div>
        </div>

        {/* Bottom Equal 3-Card Showcase */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="min-h-[235px] flex flex-col">{top5DefectsPanel}</div>
          <div className="min-h-[235px] flex flex-col">{qualityTrendPanel}</div>
          <div className="min-h-[235px] max-h-[270px] flex flex-col">{alertsPanel}</div>
        </div>

        {/* Full-Width Key Insights & Factory KPIs Footer */}
        <div>{keyInsightsKpiPanel}</div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 4: COMMAND CENTER COCKPIT (executive_dark)
  // Dark Telemetry NOC Header + Hero-First 8-Col Live Chart + 2x2 Command Tiles
  // =========================================================================
  if (template === 'executive_dark') {
    return (
      <div className="w-full flex flex-col gap-2.5">
        {/* Live Telemetry NOC Top Strip */}
        <div className="rounded-xl bg-[#0d1424] border border-cyan-500/30 shadow-lg shadow-cyan-950/40 px-3.5 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/15 border border-cyan-400/30 text-[10.5px] font-mono font-extrabold text-cyan-300 tracking-wider uppercase">
              <Activity className="w-3.5 h-3.5 animate-pulse" />
              NOC TELEMETRY
            </span>
            <span className="text-[11px] font-mono text-slate-300">
              SEW EFF <strong className="text-emerald-400">{sewingSummary.efficiency ?? '—'}%</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span className="text-[11px] font-mono text-slate-300">
              DHU <strong className={sewingSummary.dhu && sewingSummary.dhu > 3 ? 'text-rose-400' : 'text-cyan-300'}>{sewingSummary.dhu ?? '—'}%</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span className="text-[11px] font-mono text-slate-300">
              AQL PASS <strong className="text-emerald-400">{inspPassPct}%</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span className="text-[11px] font-mono text-slate-300">
              AUDIT <strong className="text-amber-300">{auditMetrics.passRate !== null ? `${auditMetrics.passRate}%` : '—'}</strong>
            </span>
          </div>

          <div className="shrink-0">{dateFilterBar}</div>
        </div>

        {/* Hero-First 8/4 Cockpit Row: Massive Chart Front-Left + 2x2 KPI Command Pad Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-8 min-h-[290px] flex flex-col">{hourlyProductionPanel}</div>
          <div className="lg:col-span-4 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              {kpiCardOrders}
              {kpiCardInspection}
              {kpiCardSewing}
              {kpiCardFinishing}
            </div>
            <div>{kpiCardAudit}</div>
          </div>
        </div>

        {/* Equal 3-Column Telemetry Analytics Deck (4/4/4) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="min-h-[230px] flex flex-col">{top5DefectsPanel}</div>
          <div className="min-h-[230px] flex flex-col">{qualityTrendPanel}</div>
          <div className="min-h-[230px] flex flex-col">{auditSummaryPanel}</div>
        </div>

        {/* Bottom Operations Dock (5 / 4 / 3) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-5 max-h-[210px] flex flex-col">{alertsPanel}</div>
          <div className="lg:col-span-4 flex flex-col">{keyInsightsKpiPanel}</div>
          <div className="lg:col-span-3 bg-[#111827] rounded-xl border border-slate-800 p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono font-extrabold text-cyan-300 uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Command Deck
            </div>
            <div className="grid grid-cols-2 gap-1.5 flex-1">
              {compactQuickActions('dark')}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 5: SPATIAL GLASS WORKSPACE (soft_glass)
  // Dedicated Left 3-Col Frosted KPI & Action Sidebar + Right 9-Col Analytics Canvas
  // =========================================================================
  if (template === 'soft_glass') {
    return (
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT 3 COLS: Dedicated Frosted KPI & Quick Action Sidebar */}
        <div className="lg:col-span-3 flex flex-col gap-2.5">
          <div className="bg-white/75 dark:bg-slate-900/70 backdrop-blur-xl rounded-2xl border border-white/80 dark:border-slate-700/60 shadow-md shadow-indigo-950/5 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Live Plant Vitals
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <div className="flex flex-col gap-2">
              {kpiCardOrders}
              {kpiCardSewing}
              {kpiCardFinishing}
              {kpiCardInspection}
              {kpiCardAudit}
            </div>
          </div>

          <div className="min-h-[165px] flex flex-col">{quickActionsPanel}</div>
        </div>

        {/* RIGHT 9 COLS: Spacious Frosted Glass Analytics Workspace */}
        <div className="lg:col-span-9 flex flex-col gap-3">
          {dateFilterBar}

          {/* Full-Width Glass Production Monitor */}
          <div className="min-h-[275px] flex flex-col">{hourlyProductionPanel}</div>

          {/* 3-Column Equal Glass Analytics Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="min-h-[235px] flex flex-col">{top5DefectsPanel}</div>
            <div className="min-h-[235px] flex flex-col">{qualityTrendPanel}</div>
            <div className="min-h-[235px] flex flex-col">{auditSummaryPanel}</div>
          </div>

          {/* 2-Column Glass Operations Footer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 max-h-[220px] flex flex-col">{alertsPanel}</div>
            <div className="lg:col-span-7 flex flex-col">{keyInsightsKpiPanel}</div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 6: FLOOR ANDON SCADA BOARD (industrial_pro)
  // Dark Andon Status Header + Single Unified 5-Col Bordered SCADA Strip + 7/5 Wall
  // =========================================================================
  const sewStatusOk = (sewingSummary.efficiency ?? 0) >= 75;
  const dhuStatusOk = (sewingSummary.dhu ?? 0) <= 3.0;
  const auditStatusOk = (auditMetrics.passRate ?? 0) >= 85;

  return (
    <div className="w-full flex flex-col gap-2.5">
      {/* Bold Industrial Dark Andon Header Bar */}
      <div className="rounded-lg bg-slate-950 text-white border-2 border-slate-700 px-3.5 py-2 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-mono font-black tracking-wider uppercase text-amber-400">
              PLANT FLOOR ANDON BOARD
            </span>
          </div>

          {/* Traffic-Light Andon Indicators */}
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs border ${sewStatusOk ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300' : 'bg-amber-950/80 border-amber-500/60 text-amber-300'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${sewStatusOk ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              EFF {sewingSummary.efficiency ?? '—'}%
            </span>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs border ${dhuStatusOk ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300' : 'bg-rose-950/80 border-rose-500/60 text-rose-300'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${dhuStatusOk ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              DHU {sewingSummary.dhu ?? '—'}%
            </span>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs border ${auditStatusOk ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300' : 'bg-amber-950/80 border-amber-500/60 text-amber-300'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${auditStatusOk ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              AUDIT {auditMetrics.passRate !== null ? `${auditMetrics.passRate}%` : '—'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {compactQuickActions('industrial')}
        </div>
      </div>

      {/* Sharp Date Filter Bar */}
      {dateFilterBar}

      {/* Unified 5-Column Bordered SCADA Metric Ledger Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border-2 border-slate-300 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-700 overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigateTab('buyer_order')}
          className="p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 border-l-blue-600"
        >
          <div className="text-[9.5px] font-mono font-bold uppercase text-slate-500">01 · ORDER BOOK</div>
          <div className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
            {buyerOrderMetrics.totalOrderQty.toLocaleString()}
          </div>
          <div className="text-[10px] font-mono text-slate-500 mt-1">
            POs: <strong>{buyerOrderMetrics.totalPos}</strong> | STYLES: <strong>{buyerOrderMetrics.totalStyles}</strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('production')}
          className="p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 border-l-emerald-600"
        >
          <div className="flex items-center justify-between text-[9.5px] font-mono font-bold uppercase text-slate-500">
            <span>02 · SEWING OUT</span>
            <span className="text-emerald-700 dark:text-emerald-400">{sewingSummary.efficiency ?? '—'}%</span>
          </div>
          <div className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
            {sewingSummary.totalOutput.toLocaleString()}
          </div>
          <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 mt-1.5">
            <div style={{ width: `${sewEffClamp}%` }} className="h-full bg-emerald-600" />
          </div>
          <div className="text-[9.5px] font-mono text-slate-500 mt-1">
            DHU {sewingSummary.dhu ?? '—'}% · REJ {sewingSummary.totalRejects}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('production')}
          className="p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 border-l-purple-600"
        >
          <div className="flex items-center justify-between text-[9.5px] font-mono font-bold uppercase text-slate-500">
            <span>03 · FINISHING OUT</span>
            <span className="text-purple-700 dark:text-purple-400">{finishingSummary.efficiency ?? '—'}%</span>
          </div>
          <div className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
            {finishingSummary.totalOutput.toLocaleString()}
          </div>
          <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 mt-1.5">
            <div style={{ width: `${finEffClamp}%` }} className="h-full bg-purple-600" />
          </div>
          <div className="text-[9.5px] font-mono text-slate-500 mt-1">
            DHU {finishingSummary.dhu ?? '—'}% · REJ {finishingSummary.totalRejects}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('inspections')}
          className="p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 border-l-teal-600"
        >
          <div className="text-[9.5px] font-mono font-bold uppercase text-slate-500">04 · FINAL AQL QTY</div>
          <div className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
            {inspectionMetrics.totalQty.toLocaleString()}
          </div>
          <div className="text-[9.5px] font-mono text-slate-500 mt-1">
            <span className="text-emerald-700 dark:text-emerald-400">P:{inspectionMetrics.passQty}</span> ·{' '}
            <span className="text-amber-600">R:{inspectionMetrics.recheckQty}</span> ·{' '}
            <span className="text-rose-600">F:{inspectionMetrics.failQty}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('audit')}
          className="p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer border-l-4 border-l-amber-500"
        >
          <div className="text-[9.5px] font-mono font-bold uppercase text-slate-500">05 · AUDIT COMPLIANCE</div>
          <div className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
            {auditMetrics.passRate !== null ? `${auditMetrics.passRate}%` : '—'}
          </div>
          <div className="text-[9.5px] font-mono text-slate-500 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            {auditMetrics.passed}/{auditMetrics.total} PASSED · {auditMetrics.major} MAJ
          </div>
        </button>
      </div>

      {/* 7/5 Floor Production Wall vs. Compliance & Action Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        <div className="lg:col-span-7 flex flex-col gap-2.5">
          <div className="min-h-[260px] flex flex-col">{hourlyProductionPanel}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="min-h-[230px] flex flex-col">{top5DefectsPanel}</div>
            <div className="min-h-[230px] flex flex-col">{qualityTrendPanel}</div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-2.5">
          <div className="min-h-[195px] flex flex-col">{auditSummaryPanel}</div>
          <div className="min-h-[225px] max-h-[260px] flex flex-col">{alertsPanel}</div>
          <div>{keyInsightsKpiPanel}</div>
        </div>
      </div>
    </div>
  );
}
