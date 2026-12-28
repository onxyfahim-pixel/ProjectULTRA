'use client';

import React, { useMemo } from 'react';
import {
  Boxes,
  ClipboardCheck,
  Factory,
  LayoutDashboard,
  Menu,
  Settings,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { NavTab } from '@/components/layout/ErpSidebar';
import { useErpAuth } from '@/hooks/use-erp-auth';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenDrawer: () => void;
  isDrawerOpen: boolean;
}

interface QuickNavCandidate {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV_CANDIDATES: QuickNavCandidate[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'buyer_order', label: 'Orders', icon: ShoppingBag },
  { id: 'production', label: 'Floor', icon: Factory },
  { id: 'inspections', label: 'QC Audit', icon: ClipboardCheck },
  { id: 'inventory', label: 'Stock', icon: Boxes },
  { id: 'machine_maintenance', label: 'Maint.', icon: Wrench },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  onOpenDrawer,
  isDrawerOpen,
}: MobileBottomNavProps) {
  const { can } = useErpAuth();

  const quickTabs = useMemo(() => {
    const canViewSettings = can('settings', 'view');
    const allowed = PRIMARY_NAV_CANDIDATES.filter((item) =>
      item.id === 'settings' ? canViewSettings : can(item.id, 'view')
    );
    if (allowed.length < 4 && !canViewSettings) {
      allowed.push({ id: 'settings', label: 'Profile', icon: Settings });
    }
    return allowed.slice(0, 4);
  }, [can]);

  return (
    <nav
      aria-label="Mobile Primary Navigation"
      className="lg:hidden shrink-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.12)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-stretch justify-around px-1.5 py-1 gap-0.5">
        {quickTabs.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !isDrawerOpen;
          return (
            <button
              key={item.id}
              type="button"
              id={`mobile-bottom-nav-${item.id}`}
              onClick={() => onSelectTab(item.id)}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50/90 dark:bg-blue-950/50 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'stroke-[2.4]' : ''}`} />
              <span className="text-[10px] leading-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          id="mobile-bottom-nav-menu"
          onClick={onOpenDrawer}
          aria-expanded={isDrawerOpen}
          className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
            isDrawerOpen
              ? 'text-blue-600 dark:text-blue-400 bg-blue-50/90 dark:bg-blue-950/50 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <Menu className="w-4 h-4 shrink-0" />
          <span className="text-[10px] leading-tight truncate max-w-full">Modules</span>
        </button>
      </div>
    </nav>
  );
}
