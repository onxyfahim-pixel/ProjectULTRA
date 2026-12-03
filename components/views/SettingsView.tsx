'use client';

import React, { useMemo, useState } from 'react';
import {
  Settings,
  LayoutDashboard,
  Building2,
  Palette,
  Bell,
  Users,
  Activity,
  Database,
  History,
  Lock,
  User,
  Cloud,
  FileDown,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

import { useErpAuth } from '@/hooks/use-erp-auth';
import { OverviewTab } from '@/components/modules/settings/OverviewTab';
import { GeneralTab } from '@/components/modules/settings/GeneralTab';
import { AppearanceTab } from '@/components/modules/settings/AppearanceTab';
import { NotificationTab } from '@/components/modules/settings/NotificationTab';
import { UsersRbacTab } from '@/components/modules/settings/UsersRbacTab';
import { SystemHealthTab } from '@/components/modules/settings/SystemHealthTab';
import { DatabaseBackupTab } from '@/components/modules/settings/DatabaseBackupTab';
import { ExportTemplatesTab } from '@/components/modules/settings/ExportTemplatesTab';
import { AuditTrailsTab } from '@/components/modules/settings/AuditTrailsTab';
import { SecurityPrivacyTab } from '@/components/modules/settings/SecurityPrivacyTab';
import { UserProfileTab } from '@/components/modules/settings/UserProfileTab';
import { CloudIntegrationTab } from '@/components/modules/settings/CloudIntegrationTab';
import {
  SettingsCardArtwork,
  SETTINGS_CARD_META,
  SettingsCategoryGroup,
} from '@/components/modules/settings/SettingsArtwork';

export type SettingsTabId =
  | 'overview'
  | 'general'
  | 'appearance'
  | 'notification'
  | 'users_rbac'
  | 'system_status'
  | 'database_backup'
  | 'export_templates'
  | 'audit_trails'
  | 'security_privacy'
  | 'user_profile'
  | 'cloud_integration';

interface SettingsTabDef {
  id: SettingsTabId;
  sequence: number;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
  description: string;
}

const SETTINGS_TABS: SettingsTabDef[] = [
  {
    id: 'overview',
    sequence: 1,
    label: 'Overview',
    icon: LayoutDashboard,
    tag: 'System Dashboard',
    description: 'Diagnostic summary, configuration milestones & direct subsystem launcher',
  },
  {
    id: 'general',
    sequence: 2,
    label: 'General Setting',
    icon: Building2,
    tag: 'Enterprise Identity',
    description: 'ERP name, brand logo, company profile, factory address, and AQL standards',
  },
  {
    id: 'appearance',
    sequence: 3,
    label: 'Appearance',
    icon: Palette,
    tag: 'Visual System',
    description: 'UI Style, UI Size, Sidebar style, Topbar style, Card & Button styles, Theme & Accents',
  },
  {
    id: 'notification',
    sequence: 4,
    label: 'Notification',
    icon: Bell,
    tag: 'Alert Engine',
    description: 'Multi-channel delivery, QMS event triggers, quiet hours & test alerts',
  },
  {
    id: 'users_rbac',
    sequence: 5,
    label: 'RBAC & User Management',
    icon: Users,
    tag: 'Access Control',
    description: 'User accounts directory, credentials provisioning & full permissions matrix',
  },
  {
    id: 'system_status',
    sequence: 6,
    label: 'System Status',
    icon: Activity,
    tag: 'Host Telemetry',
    description: 'CPU load, RAM utilization, process uptime, MySQL engine & LAN endpoints',
  },
  {
    id: 'database_backup',
    sequence: 7,
    label: 'Database, Backup & Reset',
    icon: Database,
    tag: 'Disaster Recovery',
    description: 'Live MySQL status, server snapshots, JSON restore, clean slate reset & Setup Wizard',
  },
  {
    id: 'export_templates',
    sequence: 8,
    label: 'Export & PDF Designer',
    icon: FileDown,
    tag: 'Universal PDF Header',
    description: 'Design official PDF & print header for all ERP modules, auto-synced with General Settings',
  },
  {
    id: 'audit_trails',
    sequence: 9,
    label: 'Audit Trails',
    icon: History,
    tag: 'Compliance Logs',
    description: 'Tamper-proof event logs, filter by category, forensic inspection & CSV export',
  },
  {
    id: 'security_privacy',
    sequence: 10,
    label: 'Privacy & Security',
    icon: Lock,
    tag: 'Protection',
    description: '2FA authentication, password complexity rules, session tokens & IP whitelist',
  },
  {
    id: 'user_profile',
    sequence: 11,
    label: 'User Profile',
    icon: User,
    tag: 'Personal Account',
    description: 'Personal identity, factory facility, photo upload, bio & account security credentials',
  },
  {
    id: 'cloud_integration',
    sequence: 12,
    label: 'Cloud Integration System',
    icon: Cloud,
    tag: 'External Sync',
    description: 'AWS S3 / Cloudflare R2 storage, SAP / NetSuite webhooks & API keys',
  },
];

export function SettingsView() {
  const { user } = useErpAuth();
  const isSuperAdmin = Boolean(
    user?.isSuperAdmin ||
      user?.role === 'Super Admin' ||
      user?.role === 'ADMIN' ||
      (user?.role as string) === 'super_admin'
  );

  // Strictly filter settings options: Super Admin gets all 12; other users get Appearance & User Profile
  const visibleTabs = useMemo(() => {
    if (isSuperAdmin) {
      return SETTINGS_TABS;
    }
    return SETTINGS_TABS.filter((t) => t.id === 'appearance' || t.id === 'user_profile');
  }, [isSuperAdmin]);

  // null = Settings Card Hub; non-null = Opened Setting Detail Page
  // Consume one-shot deep-link from Topbar User Menu or other shortcuts on mount
  const [selectedTab, setSelectedTab] = useState<SettingsTabId | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const pending = sessionStorage.getItem('settings_pending_subtab') as SettingsTabId | null;
      if (pending && SETTINGS_TABS.some((t) => t.id === pending)) {
        sessionStorage.removeItem('settings_pending_subtab');
        return pending;
      }
    } catch { }
    return null;
  });
  const [categoryFilter, setCategoryFilter] = useState<'all' | SettingsCategoryGroup>('all');

  // Ensure user cannot remain on an unauthorized tab
  React.useEffect(() => {
    if (selectedTab && !visibleTabs.some((t) => t.id === selectedTab)) {
      setSelectedTab(null);
    }
  }, [visibleTabs, selectedTab]);

  // Preserve deep-linking from other views (e.g. Overview or Topbar shortcuts)
  React.useEffect(() => {
    const handleSubtabNav = (e: any) => {
      const target = e.detail as SettingsTabId;
      if (target && visibleTabs.some((t) => t.id === target)) {
        try {
          sessionStorage.removeItem('settings_pending_subtab');
        } catch { }
        setSelectedTab(target);
      }
    };
    window.addEventListener('navigate-settings-subtab', handleSubtabNav as EventListener);
    return () => {
      window.removeEventListener('navigate-settings-subtab', handleSubtabNav as EventListener);
    };
  }, [visibleTabs]);

  const handleOpenOption = (tabId: SettingsTabId) => {
    if (!visibleTabs.some((t) => t.id === tabId)) return;
    setSelectedTab(tabId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('settings_active_tab', tabId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredCards = useMemo(() => {
    if (categoryFilter === 'all') return visibleTabs;
    return visibleTabs.filter((tab) => SETTINGS_CARD_META[tab.id].group === categoryFilter);
  }, [visibleTabs, categoryFilter]);

  const currentTab = selectedTab ? visibleTabs.find((t) => t.id === selectedTab) || null : null;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* ================================================================= */}
      {/* VIEW A: INTERACTIVE SETTINGS CARD HUB                             */}
      {/* ================================================================= */}
      {!currentTab ? (
        <>
          {/* Minimal Top Header */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-5 py-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-tr from-slate-900 to-blue-900 dark:from-white dark:to-slate-200 text-white dark:text-slate-950 shadow-sm shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                Settings
              </h1>
            </div>

            {isSuperAdmin && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'all' as const, label: 'All' },
                  { id: 'core' as const, label: 'Core & Brand' },
                  { id: 'security' as const, label: 'Users & Security' },
                  { id: 'system' as const, label: 'Data & System' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Settings Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredCards.map((tab) => {
                const Icon = tab.icon;
                const meta = SETTINGS_CARD_META[tab.id];
                return (
                  <button
                    key={tab.id}
                    id={`settings-card-${tab.id}`}
                    type="button"
                    onClick={() => handleOpenOption(tab.id)}
                    className={`group text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:shadow-lg ${meta.hoverRing} transition-all duration-200 hover:-translate-y-1 flex flex-col justify-between gap-3.5 cursor-pointer`}
                  >
                    <div className="space-y-3.5 w-full">
                      {/* Interactive Artwork Banner */}
                      <div className="relative">
                        <SettingsCardArtwork tabId={tab.id} />
                        {meta.protectedByPassword && (
                          <span
                            className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-rose-200 dark:border-rose-800 text-[9px] font-extrabold text-rose-700 dark:text-rose-300 shadow-2xs"
                            title="Protected by Super Admin Password"
                          >
                            <Lock className="w-2.5 h-2.5" />
                            <span>Password Locked</span>
                          </span>
                        )}
                      </div>

                      {/* Tag & Title */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wide ${meta.badgeClasses}`}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{tab.tag}</span>
                          </span>
                          <span className="font-mono text-[10px] font-bold text-slate-400">
                            #{String(tab.sequence).padStart(2, '0')}
                          </span>
                        </div>

                        <h2 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {tab.label}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {tab.description}
                        </p>
                      </div>

                      {/* Quick Highlight Pills */}
                      <div className="flex flex-wrap gap-1.5">
                        {meta.highlights.map((item) => (
                          <span
                            key={item}
                            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Footer Action Cue */}
                    <div className="w-full pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                      <span>Open Settings</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </button>
                );
              })}
          </div>
        </>
      ) : (
        /* ================================================================= */
        /* VIEW B: OPENED SETTING DETAIL VIEW (WITH BACK TO ALL CARDS)       */
        /* ================================================================= */
        <>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedTab(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>All Settings</span>
              </button>

              <div className="shrink-0 hidden sm:block">
                <SettingsCardArtwork tabId={currentTab.id} compact />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                    {currentTab.label}
                  </h1>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wide ${
                      SETTINGS_CARD_META[currentTab.id].badgeClasses
                    }`}
                  >
                    {currentTab.tag}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {currentTab.description}
                </p>
              </div>
            </div>

            {/* Quick Switcher Dropdown */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hidden sm:inline-flex">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Switch:</span>
              </div>
              <select
                value={currentTab.id}
                onChange={(e) => handleOpenOption(e.target.value as SettingsTabId)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {visibleTabs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.sequence}. {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Setting Sub-Module Content */}
          <div className="transition-all duration-300">
            {currentTab.id === 'overview' && (
              <OverviewTab
                onNavigateTab={(tab) => handleOpenOption(tab)}
                allowedTabs={visibleTabs.map((t) => t.id)}
              />
            )}
            {currentTab.id === 'general' && <GeneralTab />}
            {currentTab.id === 'appearance' && <AppearanceTab />}
            {currentTab.id === 'notification' && <NotificationTab />}
            {currentTab.id === 'users_rbac' && <UsersRbacTab />}
            {currentTab.id === 'system_status' && <SystemHealthTab />}
            {currentTab.id === 'database_backup' && <DatabaseBackupTab />}
            {currentTab.id === 'export_templates' && <ExportTemplatesTab />}
            {currentTab.id === 'audit_trails' && <AuditTrailsTab />}
            {currentTab.id === 'security_privacy' && <SecurityPrivacyTab />}
            {currentTab.id === 'user_profile' && <UserProfileTab />}
            {currentTab.id === 'cloud_integration' && <CloudIntegrationTab />}
          </div>
        </>
      )}
    </div>
  );
}
