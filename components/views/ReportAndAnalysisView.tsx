'use client';

import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  ClipboardCheck,
  Gauge,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { DailyProductionReportPage } from '../modules/reports/DailyProductionReportPage';
import { RejectStatusReportPage } from '../modules/reports/RejectStatusReportPage';
import { DhuDefectStatusReportPage } from '../modules/reports/DhuDefectStatusReportPage';
import { OrderStatusReportPage } from '../modules/reports/OrderStatusReportPage';
import { EfficiencyReportPage } from '../modules/reports/EfficiencyReportPage';
import { ProductionLossReportPage } from '../modules/reports/ProductionLossReportPage';
import { OrderCompletionForecastPage } from '../modules/reports/OrderCompletionForecastPage';
import { FinalInspectionReportPage } from '../modules/reports/FinalInspectionReportPage';
import { BuyerQualityScorecardPage } from '../modules/reports/BuyerQualityScorecardPage';

export type ReportSubmoduleType =
  | 'none'
  | 'daily-production'
  | 'reject-status'
  | 'dhu-defect'
  | 'order-status'
  | 'efficiency'
  | 'production-loss'
  | 'order-forecast'
  | 'final-inspection'
  | 'buyer-scorecard';

export function ReportAndAnalysisView() {
  const [activeSubmodule, setActiveSubmodule] = useState<ReportSubmoduleType>('none');

  // If Daily Production Report is clicked, open the separate dedicated record page
  if (activeSubmodule === 'daily-production') {
    return <DailyProductionReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'reject-status') {
    return <RejectStatusReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'dhu-defect') {
    return <DhuDefectStatusReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'order-status') {
    return <OrderStatusReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'efficiency') {
    return <EfficiencyReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'production-loss') {
    return <ProductionLossReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'order-forecast') {
    return <OrderCompletionForecastPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'final-inspection') {
    return <FinalInspectionReportPage onBack={() => setActiveSubmodule('none')} />;
  }

  if (activeSubmodule === 'buyer-scorecard') {
    return <BuyerQualityScorecardPage onBack={() => setActiveSubmodule('none')} />;
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto min-h-screen space-y-8 animate-in fade-in duration-200">
      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Reports &amp; Analysis
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Centralized production execution, floor analytics &amp; quality reporting hub
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>Operational Submodules</span>
          </span>
        </div>
      </div>

      {/* Submodule Directory Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Available Report Submodules
          </h2>
          <span className="text-xs text-slate-400 font-semibold">9 Submodules Active</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Daily Production Report Card */}
          <div
            onClick={() => setActiveSubmodule('daily-production')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-blue-500 dark:hover:border-blue-500 shadow-sm hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            {/* Ambient hover glow */}
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-blue-500/10 group-hover:bg-blue-500/20 blur-2xl transition-all duration-300 pointer-events-none" />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                {/* Icon */}
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <CalendarCheck className="w-7 h-7" />
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  Daily Production Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Hour-by-hour output tracking (1st &ndash; 15th Hour), manpower, target variance, and floor audit records synced directly from Production &amp; Quality modules.
                </p>
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
              <span className="group-hover:underline">Open Record Page</span>
              <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Reject Status Report Card */}
          <div
            onClick={() => setActiveSubmodule('reject-status')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-rose-500 dark:hover:border-rose-500 shadow-sm hover:shadow-xl hover:shadow-rose-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-rose-500/10 group-hover:bg-rose-500/20 blur-2xl transition-all duration-300 pointer-events-none" />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-600 text-white flex items-center justify-center shadow-md shadow-rose-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <ShieldAlert className="w-7 h-7" />
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                  Reject Status Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Unrecoverable scrap rejects, DHU defects, rework recovery, top defect reasons, and 1st &ndash; 15th hour reject ledger synced live from Production &amp; Quality records.
                </p>
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400">
              <span className="group-hover:underline">Open Reject Report</span>
              <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* DHU & Defect Status Report Card */}
          <div
            onClick={() => setActiveSubmodule('dhu-defect')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-amber-500 dark:hover:border-amber-500 shadow-sm hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-amber-500/10 group-hover:bg-amber-500/20 blur-2xl transition-all duration-300 pointer-events-none" />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md shadow-amber-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <Activity className="w-7 h-7" />
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                  DHU &amp; Defect Status Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Line-by-line DHU%, RFT%, defect Pareto reasons, rework recovery, and 1st &ndash; 15th hour defect ledger synced live from Production &amp; Quality records.
                </p>
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400">
              <span className="group-hover:underline">Open DHU &amp; Defect Report</span>
              <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Order Status Report Card */}
          <div
            onClick={() => setActiveSubmodule('order-status')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-500 dark:hover:border-emerald-500 shadow-sm hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-emerald-500/10 group-hover:bg-emerald-500/20 blur-2xl transition-all duration-300 pointer-events-none" />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <PackageCheck className="w-7 h-7" />
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  Order Status Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Buyer Order PO progress, FOB contract value, Cutting-to-Shipment WIP stages, BOM readiness, and delivery risk synced live from Buyer &amp; Order module.
                </p>
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <span className="group-hover:underline">Open Order Status Report</span>
              <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Efficiency Report Card */}
          <div
            onClick={() => setActiveSubmodule('efficiency')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-sky-500 dark:hover:border-sky-500 shadow-sm hover:shadow-xl hover:shadow-sky-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-sky-500/10 group-hover:bg-sky-500/20 blur-2xl transition-all duration-300 pointer-events-none" />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <Gauge className="w-7 h-7" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  Efficiency Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Real-time line &amp; section efficiency %, target vs actual variance, manpower productivity, and output/hr leaderboard synced from Production records.
                </p>
              </div>
            </div>
            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-sky-600 dark:text-sky-400">
              <span className="group-hover:underline">Open Efficiency Report</span>
              <div className="w-8 h-8 rounded-full bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Production Loss Analysis Report Card */}
          <div
            onClick={() => setActiveSubmodule('production-loss')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-red-500 dark:hover:border-red-500 shadow-sm hover:shadow-xl hover:shadow-red-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-red-500/10 group-hover:bg-red-500/20 blur-2xl transition-all duration-300 pointer-events-none" />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 text-white flex items-center justify-center shadow-md shadow-red-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <TrendingDown className="w-7 h-7" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                  Production Loss Analysis Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Target shortfall pcs, scrap reject loss, peak loss hour identification, defect drivers &amp; estimated FOB financial impact synced live.
                </p>
              </div>
            </div>
            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-red-600 dark:text-red-400">
              <span className="group-hover:underline">Open Loss Analysis</span>
              <div className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Order Completion Forecast Report Card */}
          <div
            onClick={() => setActiveSubmodule('order-forecast')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-500 shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-indigo-500/10 group-hover:bg-indigo-500/20 blur-2xl transition-all duration-300 pointer-events-none" />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <CalendarClock className="w-7 h-7" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  Order Completion Forecast Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Predictive PO finish dates from live daily production run-rates vs Ex-Factory ship dates, remaining balance &amp; schedule buffer alerts.
                </p>
              </div>
            </div>
            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
              <span className="group-hover:underline">Open Completion Forecast</span>
              <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Final Inspection Report Card */}
          <div
            onClick={() => setActiveSubmodule('final-inspection')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-teal-500 dark:hover:border-teal-500 shadow-sm hover:shadow-xl hover:shadow-teal-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-teal-500/10 group-hover:bg-teal-500/20 blur-2xl transition-all duration-300 pointer-events-none" />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shadow-md shadow-teal-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <ClipboardCheck className="w-7 h-7" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                  Final Inspection Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Live pre-shipment AQL 2.5 audit register with Self vs Third-Party mode, Inspector tracking, Combined PO lots, and pass/hold/fail volumes.
                </p>
              </div>
            </div>
            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-teal-600 dark:text-teal-400">
              <span className="group-hover:underline">Open Final Inspection Report</span>
              <div className="w-8 h-8 rounded-full bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Buyer-wise Quality Scorecard Card */}
          <div
            onClick={() => setActiveSubmodule('buyer-scorecard')}
            className="group relative p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 hover:border-purple-500 dark:hover:border-purple-500 shadow-sm hover:shadow-xl hover:shadow-purple-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-purple-500/10 group-hover:bg-purple-500/20 blur-2xl transition-all duration-300 pointer-events-none" />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white flex items-center justify-center shadow-md shadow-purple-500/30 group-hover:scale-110 group-hover:rotate-1 transition-all duration-200">
                  <Award className="w-7 h-7" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                  Buyer-wise Quality Scorecard
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Executive quality grading (A+ to D) per buyer combining Final Inspection Pass %, RFT %, DHU %, Reject %, Efficiency %, and top defect drivers.
                </p>
              </div>
            </div>
            <div className="pt-6 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-400">
              <span className="group-hover:underline">Open Buyer Scorecard</span>
              <div className="w-8 h-8 rounded-full bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
