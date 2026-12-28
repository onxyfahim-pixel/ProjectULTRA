'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  ClipboardCheck,
  DollarSign,
  FlaskConical,
  Gauge,
  Layers,
  Package,
  PackageCheck,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  Wrench,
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
import { CopqFinancialLossReportPage } from '../modules/reports/CopqFinancialLossReportPage';
import { SupplierIncomingQcReportPage } from '../modules/reports/SupplierIncomingQcReportPage';
import { CapaComplianceMrmReportPage } from '../modules/reports/CapaComplianceMrmReportPage';
import { MachineDowntimeMttrReportPage } from '../modules/reports/MachineDowntimeMttrReportPage';
import { InventoryValuationMovementReportPage } from '../modules/reports/InventoryValuationMovementReportPage';
import { LabCalibrationComplianceReportPage } from '../modules/reports/LabCalibrationComplianceReportPage';
import { PpmReadinessTrackerReportPage } from '../modules/reports/PpmReadinessTrackerReportPage';
import { ExecutiveMonthlyDigestReportPage } from '../modules/reports/ExecutiveMonthlyDigestReportPage';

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
  | 'buyer-scorecard'
  | 'copq-financial'
  | 'supplier-iqc'
  | 'capa-mrm'
  | 'machine-mttr'
  | 'inventory-valuation'
  | 'lab-calibration'
  | 'ppm-readiness'
  | 'executive-digest';

type ReportCategory = 'ALL' | 'PRODUCTION' | 'QUALITY' | 'COMPLIANCE' | 'EXECUTIVE';

interface ReportCardMeta {
  id: Exclude<ReportSubmoduleType, 'none'>;
  title: string;
  description: string;
  ctaLabel: string;
  category: Exclude<ReportCategory, 'ALL'>;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
  hoverBorder: string;
  accentText: string;
  accentBg: string;
  isNew?: boolean;
}

const REPORT_CATALOG: ReportCardMeta[] = [
  // Existing 9 Analytical Reports
  {
    id: 'daily-production',
    title: 'Daily Production Report',
    description:
      'Hour-by-hour output tracking (1st – 15th Hour), manpower, target variance, and floor audit records synced directly from Production & Quality modules.',
    ctaLabel: 'Open Record Page',
    category: 'PRODUCTION',
    icon: CalendarCheck,
    gradient: 'from-blue-500 to-indigo-600 shadow-blue-500/30',
    hoverBorder: 'hover:border-blue-500 dark:hover:border-blue-500',
    accentText: 'text-blue-600 dark:text-blue-400',
    accentBg: 'bg-blue-50 dark:bg-blue-950/60',
  },
  {
    id: 'reject-status',
    title: 'Reject Status Report',
    description:
      'Garment rejection tracking by sewing line, buyer, style, and defect breakdown with root-cause accountability and PDF/Excel exports.',
    ctaLabel: 'Open Reject Report',
    category: 'QUALITY',
    icon: ShieldAlert,
    gradient: 'from-rose-500 to-orange-600 shadow-rose-500/30',
    hoverBorder: 'hover:border-rose-500 dark:hover:border-rose-500',
    accentText: 'text-rose-600 dark:text-rose-400',
    accentBg: 'bg-rose-50 dark:bg-rose-950/60',
  },
  {
    id: 'dhu-defect',
    title: 'DHU & Defect Status Report',
    description:
      'Defects per Hundred Units (DHU %), RFT %, top defect Pareto clusters, and line-wise quality performance synchronized live.',
    ctaLabel: 'Open DHU Report',
    category: 'QUALITY',
    icon: Activity,
    gradient: 'from-amber-500 to-orange-600 shadow-amber-500/30',
    hoverBorder: 'hover:border-amber-500 dark:hover:border-amber-500',
    accentText: 'text-amber-600 dark:text-amber-400',
    accentBg: 'bg-amber-50 dark:bg-amber-950/60',
  },
  {
    id: 'order-status',
    title: 'Order Status Report',
    description:
      'PO-wise execution tracking from cutting to sewing, finishing, final AQL audit, and shipment readiness across all active buyers.',
    ctaLabel: 'Open Order Report',
    category: 'PRODUCTION',
    icon: PackageCheck,
    gradient: 'from-emerald-500 to-teal-600 shadow-emerald-500/30',
    hoverBorder: 'hover:border-emerald-500 dark:hover:border-emerald-500',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/60',
  },
  {
    id: 'efficiency',
    title: 'Efficiency Report',
    description:
      'Line-wise SMV earned minutes vs. available operator minutes, efficiency %, and target achievement trends across units.',
    ctaLabel: 'Open Efficiency Report',
    category: 'PRODUCTION',
    icon: Gauge,
    gradient: 'from-indigo-500 to-violet-600 shadow-indigo-500/30',
    hoverBorder: 'hover:border-indigo-500 dark:hover:border-indigo-500',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    accentBg: 'bg-indigo-50 dark:bg-indigo-950/60',
  },
  {
    id: 'production-loss',
    title: 'Production Loss Report',
    description:
      'Target shortfall analysis, lost pieces, lost productive hours, and floor bottleneck breakdown by unit, section, and line.',
    ctaLabel: 'Open Production Loss Report',
    category: 'PRODUCTION',
    icon: TrendingDown,
    gradient: 'from-red-500 to-rose-600 shadow-red-500/30',
    hoverBorder: 'hover:border-red-500 dark:hover:border-red-500',
    accentText: 'text-red-600 dark:text-red-400',
    accentBg: 'bg-red-50 dark:bg-red-950/60',
  },
  {
    id: 'order-forecast',
    title: 'Order Completion Forecast',
    description:
      'Projected ex-factory finish dates based on real daily line run-rates versus buyer CRD milestones with early delay risk flags.',
    ctaLabel: 'Open Completion Forecast',
    category: 'PRODUCTION',
    icon: CalendarClock,
    gradient: 'from-sky-500 to-blue-600 shadow-sky-500/30',
    hoverBorder: 'hover:border-sky-500 dark:hover:border-sky-500',
    accentText: 'text-sky-600 dark:text-sky-400',
    accentBg: 'bg-sky-50 dark:bg-sky-950/60',
  },
  {
    id: 'final-inspection',
    title: 'Final Inspection Report',
    description:
      'Live pre-shipment AQL 2.5 audit register with Self vs Third-Party mode, Inspector tracking, Combined PO lots, and pass/hold/fail volumes.',
    ctaLabel: 'Open Final Inspection Report',
    category: 'QUALITY',
    icon: ShieldCheck,
    gradient: 'from-teal-500 to-emerald-600 shadow-teal-500/30',
    hoverBorder: 'hover:border-teal-500 dark:hover:border-teal-500',
    accentText: 'text-teal-600 dark:text-teal-400',
    accentBg: 'bg-teal-50 dark:bg-teal-950/60',
  },
  {
    id: 'buyer-scorecard',
    title: 'Buyer-wise Quality Scorecard',
    description:
      'Executive quality grading (A+ to D) per buyer combining Final Inspection Pass %, RFT %, DHU %, Reject %, Efficiency %, and top defect drivers.',
    ctaLabel: 'Open Buyer Scorecard',
    category: 'EXECUTIVE',
    icon: Award,
    gradient: 'from-purple-500 to-fuchsia-600 shadow-purple-500/30',
    hoverBorder: 'hover:border-purple-500 dark:hover:border-purple-500',
    accentText: 'text-purple-600 dark:text-purple-400',
    accentBg: 'bg-purple-50 dark:bg-purple-950/60',
  },

  // 8 New Analytical Reports
  {
    id: 'copq-financial',
    title: 'Cost of Poor Quality (COPQ) & Financial Loss',
    description:
      'Calculates dollar impact of garment rejects (Qty × FOB), rework labor cost, buyer debit claims, and breakdown maintenance spend by buyer and style.',
    ctaLabel: 'Open COPQ Report',
    category: 'EXECUTIVE',
    icon: DollarSign,
    gradient: 'from-rose-600 to-pink-600 shadow-rose-500/30',
    hoverBorder: 'hover:border-rose-500 dark:hover:border-rose-500',
    accentText: 'text-rose-600 dark:text-rose-400',
    accentBg: 'bg-rose-50 dark:bg-rose-950/60',
    isNew: true,
  },
  {
    id: 'supplier-iqc',
    title: 'Incoming Fabric & Supplier Quality (4-Pt)',
    description:
      'Mill & supplier pass vs. quarantine rates, ASTM D5430 average penalty points per 100 sq.yd, and tier grading (A / B / C / At-Risk).',
    ctaLabel: 'Open Supplier QC Report',
    category: 'QUALITY',
    icon: Layers,
    gradient: 'from-teal-500 to-cyan-600 shadow-teal-500/30',
    hoverBorder: 'hover:border-teal-500 dark:hover:border-teal-500',
    accentText: 'text-teal-600 dark:text-teal-400',
    accentBg: 'bg-teal-50 dark:bg-teal-950/60',
    isNew: true,
  },
  {
    id: 'capa-mrm',
    title: 'CAPA, Complaints & ISO Audit Closure (MRM)',
    description:
      'Consolidated ISO 9001 Management Review compliance pack uniting 8D CAPA closure %, overdue items, buyer claims, audit scores, and high FMEA risks.',
    ctaLabel: 'Open MRM Compliance Pack',
    category: 'COMPLIANCE',
    icon: ShieldCheck,
    gradient: 'from-indigo-600 to-blue-700 shadow-indigo-500/30',
    hoverBorder: 'hover:border-indigo-500 dark:hover:border-indigo-500',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    accentBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    isNew: true,
  },
  {
    id: 'machine-mttr',
    title: 'Machine Downtime, MTTR & Maintenance Cost',
    description:
      'Floor asset reliability report tracking downtime hours, Mean Time To Repair (MTTR), bad-actor machines, PM compliance %, and parts spend.',
    ctaLabel: 'Open Maintenance Report',
    category: 'PRODUCTION',
    icon: Wrench,
    gradient: 'from-amber-500 to-yellow-600 shadow-amber-500/30',
    hoverBorder: 'hover:border-amber-500 dark:hover:border-amber-500',
    accentText: 'text-amber-600 dark:text-amber-400',
    accentBg: 'bg-amber-50 dark:bg-amber-950/60',
    isNew: true,
  },
  {
    id: 'inventory-valuation',
    title: 'Inventory Valuation & Stock Movement (GRN/SIV)',
    description:
      'Warehouse valuation ($) by category, low/out-of-stock exposure, and SKU-level Goods Received (GRN) vs. Store Issue (SIV) flow.',
    ctaLabel: 'Open Inventory Report',
    category: 'EXECUTIVE',
    icon: Package,
    gradient: 'from-emerald-600 to-green-600 shadow-emerald-500/30',
    hoverBorder: 'hover:border-emerald-500 dark:hover:border-emerald-500',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    isNew: true,
  },
  {
    id: 'lab-calibration',
    title: 'Lab Testing & Calibration Compliance (ISO 17025)',
    description:
      'Wash fastness, shrinkage, and physical lab pass rates paired with ISO 17025 instrument calibration validity and 30-day due alerts.',
    ctaLabel: 'Open Lab & Cal Report',
    category: 'QUALITY',
    icon: FlaskConical,
    gradient: 'from-cyan-500 to-blue-600 shadow-cyan-500/30',
    hoverBorder: 'hover:border-cyan-500 dark:hover:border-cyan-500',
    accentText: 'text-cyan-600 dark:text-cyan-400',
    accentBg: 'bg-cyan-50 dark:bg-cyan-950/60',
    isNew: true,
  },
  {
    id: 'ppm-readiness',
    title: 'PPM Readiness & Pre-Production Gate Tracker',
    description:
      'Tracks active buyer orders against PPM gate-pass sign-off, 11-point pre-production checklist completion %, and overdue PPM actions.',
    ctaLabel: 'Open PPM Gate Report',
    category: 'COMPLIANCE',
    icon: ClipboardCheck,
    gradient: 'from-violet-600 to-purple-600 shadow-violet-500/30',
    hoverBorder: 'hover:border-violet-500 dark:hover:border-violet-500',
    accentText: 'text-violet-600 dark:text-violet-400',
    accentBg: 'bg-violet-50 dark:bg-violet-950/60',
    isNew: true,
  },
  {
    id: 'executive-digest',
    title: 'Executive Monthly Factory Digest (Board Pack)',
    description:
      '1-click Managing Director & MRM scorecard consolidating Order Book, Output, DHU, FRI AQL, Stock Value, CAPA, Audits, PM, and Calibration.',
    ctaLabel: 'Open Board Digest',
    category: 'EXECUTIVE',
    icon: Briefcase,
    gradient: 'from-slate-800 to-slate-950 shadow-slate-700/30',
    hoverBorder: 'hover:border-slate-700 dark:hover:border-blue-500',
    accentText: 'text-slate-800 dark:text-blue-400',
    accentBg: 'bg-slate-100 dark:bg-slate-800',
    isNew: true,
  },
];

export function ReportAndAnalysisView() {
  const [activeSubmodule, setActiveSubmodule] = useState<ReportSubmoduleType>('none');
  const [categoryFilter, setCategoryFilter] = useState<ReportCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return REPORT_CATALOG.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (q && !`${item.title} ${item.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categoryFilter, searchQuery]);

  if (activeSubmodule === 'daily-production') return <DailyProductionReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'reject-status') return <RejectStatusReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'dhu-defect') return <DhuDefectStatusReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'order-status') return <OrderStatusReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'efficiency') return <EfficiencyReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'production-loss') return <ProductionLossReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'order-forecast') return <OrderCompletionForecastPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'final-inspection') return <FinalInspectionReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'buyer-scorecard') return <BuyerQualityScorecardPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'copq-financial') return <CopqFinancialLossReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'supplier-iqc') return <SupplierIncomingQcReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'capa-mrm') return <CapaComplianceMrmReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'machine-mttr') return <MachineDowntimeMttrReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'inventory-valuation') return <InventoryValuationMovementReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'lab-calibration') return <LabCalibrationComplianceReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'ppm-readiness') return <PpmReadinessTrackerReportPage onBack={() => setActiveSubmodule('none')} />;
  if (activeSubmodule === 'executive-digest') return <ExecutiveMonthlyDigestReportPage onBack={() => setActiveSubmodule('none')} />;

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Option A — Frameless Executive Module Header */}
      <div className="w-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
            Reports &amp; Analysis
          </h2>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1 rounded-xl shadow-2xs inline-flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
            <span>{REPORT_CATALOG.length} Analytical Reports</span>
          </span>
        </div>

        {/* Category Filter Tabs + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'ALL' as ReportCategory, label: `All (${REPORT_CATALOG.length})` },
              { id: 'PRODUCTION' as ReportCategory, label: 'Production & IE' },
              { id: 'QUALITY' as ReportCategory, label: 'Quality & Lab' },
              { id: 'COMPLIANCE' as ReportCategory, label: 'Compliance & MRM' },
              { id: 'EXECUTIVE' as ReportCategory, label: 'Finance, Store & Executive' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reports..."
              className="w-full h-8.5 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Submodule Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCatalog.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              onClick={() => setActiveSubmodule(item.id)}
              className={`group relative p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-slate-200/80 dark:border-slate-700/80 ${item.hoverBorder} shadow-sm hover:shadow-xl transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br ${item.gradient} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-200`}
                  >
                    <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.isNew && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        New
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Sync
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className={`pt-5 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold ${item.accentText}`}>
                <span className="group-hover:underline">{item.ctaLabel}</span>
                <div className={`w-8 h-8 rounded-full ${item.accentBg} flex items-center justify-center group-hover:translate-x-1 transition-transform`}>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
