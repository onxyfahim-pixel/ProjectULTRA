'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Package,
  Rocket,
  Settings,
  ShoppingBag,
  X,
  ArrowRight,
} from 'lucide-react';

interface DashboardOnboardingChecklistProps {
  ordersCount: number;
  inventoryCount: number;
  inspectionsCount: number;
  onNavigateTab: (tab: any) => void;
  can: (
    moduleKey: string,
    action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review'
  ) => boolean;
  isSuperAdmin?: boolean;
}

const DISMISS_STORAGE_KEY = 'erp_onboarding_checklist_dismissed_v1';

export function DashboardOnboardingChecklist({
  ordersCount,
  inventoryCount,
  inspectionsCount,
  onNavigateTab,
  can,
  isSuperAdmin = false,
}: DashboardOnboardingChecklistProps) {
  const [dismissed, setDismissed] = useState(true);
  const [settingsReviewed, setSettingsReviewed] = useState(false);

  useEffect(() => {
    try {
      const storedDismissed = localStorage.getItem(DISMISS_STORAGE_KEY) === 'true';
      const hasFactoryHeader = Boolean(localStorage.getItem('garments_erp_pdf_header_settings'));
      const hasGeneralSettings = Boolean(localStorage.getItem('garments_erp_general_settings'));
      setSettingsReviewed(hasFactoryHeader || hasGeneralSettings);
      setDismissed(storedDismissed);
    } catch {
      setDismissed(false);
    }
  }, []);

  const steps = [
    ...(isSuperAdmin
      ? [
          {
            id: 'settings',
            title: 'Verify Factory & Export Settings',
            description: 'Configure plant branding, ISO export headers, and user roles.',
            done: settingsReviewed,
            cta: 'Open Settings',
            icon: Settings,
            onClick: () => onNavigateTab('settings'),
          },
        ]
      : []),
    ...(can('buyer_order', 'view')
      ? [
          {
            id: 'order',
            title: 'Create First Buyer Order',
            description: 'Add a buyer PO, style number, GSM specs, and delivery CRD.',
            done: ordersCount > 0,
            cta: can('buyer_order', 'create') ? 'Create Order' : 'View Orders',
            icon: ShoppingBag,
            onClick: () => onNavigateTab('buyer_order'),
          },
        ]
      : []),
    ...(can('inventory', 'view')
      ? [
          {
            id: 'inventory',
            title: 'Log Warehouse Fabric & Trims',
            description: 'Receive initial fabric rolls, trims, or lot stock into inventory.',
            done: inventoryCount > 0,
            cta: can('inventory', 'create') ? 'Add Stock' : 'View Inventory',
            icon: Package,
            onClick: () => onNavigateTab('inventory'),
          },
        ]
      : []),
    ...(can('inspections', 'view')
      ? [
          {
            id: 'inspection',
            title: 'Record First QC Inspection',
            description: 'Run an inline sewing, 4-point fabric, or final AQL 2.5 audit.',
            done: inspectionsCount > 0,
            cta: can('inspections', 'create') ? 'Start Inspection' : 'View Inspections',
            icon: ClipboardCheck,
            onClick: () => onNavigateTab('inspections'),
          },
        ]
      : []),
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allComplete = steps.length > 0 && completedCount === steps.length;

  // Hide when dismissed, when no steps are permitted for this role, or once workspace is populated
  if (dismissed || steps.length === 0 || (allComplete && ordersCount > 2 && inspectionsCount > 2)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
    } catch {}
  };

  const progressPct = Math.round((completedCount / steps.length) * 100);

  return (
    <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30 p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Factory Onboarding Checklist
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
                {completedCount} of {steps.length} complete ({progressPct}%)
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Complete these setup milestones to initialize live quality analytics, AQL reports, and CRD tracking.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="self-end sm:self-center inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Dismiss onboarding checklist"
        >
          <X className="w-3.5 h-3.5" />
          <span>Dismiss</span>
        </button>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden mb-4">
        <div
          className="h-full bg-blue-600 rounded-full transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {steps.map((step) => {
          const IconComponent = step.icon;
          return (
            <div
              key={step.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-all ${
                step.done
                  ? 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-800/50 dark:bg-emerald-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-2xs'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      step.done
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </span>
                  {step.done ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Done
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                      <Circle className="w-3.5 h-3.5" />
                      Pending
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{step.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {step.description}
                </p>
              </div>
              <button
                type="button"
                onClick={step.onClick}
                className={`inline-flex items-center justify-center gap-1.5 w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  step.done
                    ? 'bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <span>{step.done ? 'View Module' : step.cta}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
