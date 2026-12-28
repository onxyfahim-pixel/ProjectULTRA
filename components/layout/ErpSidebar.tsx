'use client';

import React, { useEffect, useState } from 'react';
import { useAppearance, isDarkBackgroundColor } from '@/hooks/use-appearance';
import { useErpAuth } from '@/hooks/use-erp-auth';
import {
  LayoutDashboard,
  ShoppingBag,
  Truck,
  MessageSquareWarning,
  Boxes,
  Layers,
  Factory,
  ClipboardCheck,
  BookOpen,
  FlaskConical,
  Gauge,
  BarChart3,
  Target,
  ShieldCheck,
  GitPullRequest,
  HelpCircle,
  ShieldAlert,
  QrCode,
  Award,
  Files,
  BookMarked,
  Book,
  ClipboardList,
  GitCommit,
  Users,
  Briefcase,
  GraduationCap,
  Calendar,
  CalendarDays,
  CalendarCheck,
  Send,
  Settings,
  FileBarChart,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  ChevronDown,
  Lightbulb,
  X,
  Sliders,
  Lock,
  Wrench,
  Search,
  Download,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';

export type NavTab =
  | 'dashboard'
  | 'buyer_order'
  | 'sub_supplier'
  | 'customer_complaint'
  | 'inventory'
  | 'incoming_qc'
  | 'production'
  | 'ppm_meeting'
  | 'inspections'
  | 'defects_library'
  | 'testing'
  | 'calibration'
  | 'kpi_management'
  | 'quality_goals'
  | 'audit'
  | 'capa'
  | 'root_cause'
  | 'risk_assessment'
  | 'traceability'
  | 'certificate'
  | 'document_control'
  | 'sop_management'
  | 'quality_manual'
  | 'procedure'
  | 'process_flow'
  | 'organogram'
  | 'job_description'
  | 'training'
  | 'meeting_minutes'
  | 'events'
  | 'communication'
  | 'texpedia'
  | 'settings'
  | 'machine_maintenance'
  | 'report_analysis';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  hasChevron?: boolean;
}

interface NavGroup {
  groupTitle: string;
  items: NavItem[];
}

interface ErpSidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function ErpSidebar({
  activeTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
}: ErpSidebarProps) {
  const { can, user } = useErpAuth();
  const canViewSystemSettings = can('settings', 'view');
  const [mobileMenuFilter, setMobileMenuFilter] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('erp_sidebar_collapsed_groups');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [brandHeader, setBrandHeader] = useState<{
    title: string;
    subtitle: string;
    logoUrl: string;
  }>({
    title: 'Garments ERP',
    subtitle: 'Garments Quality Management',
    logoUrl: '',
  });

  useEffect(() => {
    const normalizeErpTitle = (val?: string) => {
      const t = (val || '').trim();
      if (!t || t === 'QMS ERP' || t === 'Garments QMS ERP' || t === 'Garments QMS ERP (Demo)') {
        return 'Garments ERP';
      }
      return t;
    };
    const syncBrand = (rawData?: any) => {
      try {
        const parsed =
          rawData ||
          JSON.parse(localStorage.getItem('garments_erp_general_settings') || 'null');
        if (parsed && typeof parsed === 'object') {
          const company = (parsed.companyLegalName || parsed.tradeName || '').trim();
          const cleanCompany = company === 'Garments QMS ERP (Demo)' ? '' : company;
          setBrandHeader({
            title: normalizeErpTitle(parsed.erpName),
            subtitle: (cleanCompany || parsed.erpTagline || 'Garments Quality Management').trim(),
            logoUrl: parsed.erpLogoUrl || '',
          });
        }
      } catch { }
    };
    syncBrand();
    const handleBrandUpdate = (e: Event) => {
      syncBrand((e as CustomEvent).detail);
    };
    window.addEventListener('erp_general_settings_updated', handleBrandUpdate);
    return () => window.removeEventListener('erp_general_settings_updated', handleBrandUpdate);
  }, []);

  useEffect(() => {
    if (!isOpenMobile) {
      setMobileMenuFilter('');
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpenMobile, onCloseMobile]);

  // Navigation organized exactly as shown in the reference QMS design with all ERP modules included
  const navGroups: NavGroup[] = [
    {
      groupTitle: 'MAIN',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          id: 'buyer_order',
          label: 'Buyer & Order',
          icon: ShoppingBag,
        },
        {
          id: 'inventory',
          label: 'All Inventory',
          icon: Boxes,
        },
        {
          id: 'production',
          label: 'Production & Quality',
          icon: Factory,
          hasChevron: true,
        },
        {
          id: 'kpi_management',
          label: 'KPI Management',
          icon: BarChart3,
          hasChevron: true,
        },
        {
          id: 'quality_goals',
          label: 'Quality Goal',
          icon: Target,
          hasChevron: true,
        },
        {
          id: 'machine_maintenance',
          label: 'Machine Maintenance',
          icon: Wrench,
          hasChevron: true,
        },
        {
          id: 'report_analysis',
          label: 'Report And Analysis',
          icon: FileBarChart,
        },
      ],
    },
    {
      groupTitle: 'QUALITY',
      items: [
        {
          id: 'ppm_meeting',
          label: 'Pre-Production (PPM)',
          icon: CalendarCheck,
          hasChevron: true,
        },
        {
          id: 'inspections',
          label: 'Inspection',
          icon: ClipboardCheck,
        },
        {
          id: 'defects_library',
          label: 'Defect Library',
          icon: BookOpen,
        },
        {
          id: 'capa',
          label: 'CAPA',
          icon: GitPullRequest,
        },
        {
          id: 'customer_complaint',
          label: 'Customer Complaint',
          icon: MessageSquareWarning,
        },
        {
          id: 'testing',
          label: 'Testing',
          icon: FlaskConical,
        },
        {
          id: 'calibration',
          label: 'Calibration',
          icon: Gauge,
        },
        {
          id: 'incoming_qc',
          label: 'Incoming QC',
          icon: Layers,
        },
      ],
    },
    {
      groupTitle: 'COMPLIANCE',
      items: [
        {
          id: 'audit',
          label: 'Audit',
          icon: ShieldCheck,
        },
        {
          id: 'risk_assessment',
          label: 'Risk Assessment',
          icon: ShieldAlert,
        },
        {
          id: 'traceability',
          label: 'Traceability Audit',
          icon: QrCode,
        },
        {
          id: 'certificate',
          label: 'Certificate',
          icon: Award,
        },
        {
          id: 'sub_supplier',
          label: 'Sub Supplier',
          icon: Truck,
        },
      ],
    },
    {
      groupTitle: 'DOCUMENTS',
      items: [
        {
          id: 'sop_management',
          label: 'SOP Management',
          icon: BookMarked,
        },
        {
          id: 'quality_manual',
          label: 'Quality Manual',
          icon: Book,
        },
        {
          id: 'procedure',
          label: 'Guidelines & Procedure',
          icon: ClipboardList,
        },
        {
          id: 'process_flow',
          label: 'Process Flow',
          icon: GitCommit,
        },
        {
          id: 'document_control',
          label: 'Document Control',
          icon: Files,
        },
        {
          id: 'job_description',
          label: 'Job Description',
          icon: Briefcase,
        },
        {
          id: 'training',
          label: 'Training',
          icon: GraduationCap,
        },
      ],
    },
    {
      groupTitle: 'COMMUNITY & COLLABORATION',
      items: [
        {
          id: 'texpedia',
          label: 'Texpedia Knowledge Base',
          icon: Lightbulb,
        },
        {
          id: 'communication',
          label: 'Communication Portal',
          icon: Send,
        },
        {
          id: 'root_cause',
          label: 'Root Cause Analysis',
          icon: HelpCircle,
        },
        {
          id: 'organogram',
          label: 'Organogram',
          icon: Users,
        },
        {
          id: 'meeting_minutes',
          label: 'MRM',
          icon: Calendar,
        },
        {
          id: 'events',
          label: 'Delegations & Events',
          icon: CalendarDays,
        },
      ],
    },
    {
      groupTitle: canViewSystemSettings ? 'SYSTEM & SETTINGS' : 'ACCOUNT & PREFERENCES',
      items: [
        {
          id: 'settings',
          label: canViewSystemSettings ? 'Settings' : 'Profile & Appearance',
          icon: Settings,
        },
      ],
    },
  ];

  // Auto-expand group containing activeTab & scroll active module button into view
  useEffect(() => {
    const activeGroup = navGroups.find((g) => g.items.some((i) => i.id === activeTab));
    if (activeGroup && collapsedGroups[activeGroup.groupTitle]) {
      setCollapsedGroups((prev) => {
        const next = { ...prev, [activeGroup.groupTitle]: false };
        try {
          localStorage.setItem('erp_sidebar_collapsed_groups', JSON.stringify(next));
        } catch {}
        return next;
      });
    }
    const timer = setTimeout(() => {
      const el = document.getElementById(`sidebar-nav-${activeTab}`);
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [activeTab, isOpenMobile]);

  const toggleGroupCollapse = (groupTitle: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupTitle]: !prev[groupTitle] };
      try {
        localStorage.setItem('erp_sidebar_collapsed_groups', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const { appearance } = useAppearance();

  const hasCustomSidebarBg = Boolean(appearance.sidebarBgColor && appearance.sidebarBgColor.trim());
  const isDarkSidebar = hasCustomSidebarBg
    ? isDarkBackgroundColor(appearance.sidebarBgColor)
    : appearance.sidebarStyle === 'dark_slate' ||
    appearance.sidebarStyle === 'vibrant_accent' ||
    appearance.sidebarStyle === 'deep_indigo';

  let asideBg = 'bg-white text-slate-700 border-r border-slate-200/80';
  if (hasCustomSidebarBg) {
    asideBg = isDarkSidebar
      ? 'text-slate-100 border-r border-white/10 shadow-xl'
      : 'text-slate-800 border-r border-slate-200/80 shadow-xs';
  } else if (appearance.sidebarStyle === 'dark_slate') {
    asideBg = 'bg-slate-900 text-slate-200 border-r border-slate-800 shadow-xl';
  } else if (appearance.sidebarStyle === 'frosted_glass') {
    asideBg = 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl text-slate-800 dark:text-slate-200 border-r border-white/40 dark:border-slate-800/60 shadow-lg';
  } else if (appearance.sidebarStyle === 'vibrant_accent') {
    asideBg = 'bg-gradient-to-b from-blue-950 via-slate-900 to-indigo-950 text-white border-r border-blue-900/40 shadow-2xl';
  } else if (appearance.sidebarStyle === 'deep_indigo') {
    asideBg = 'bg-indigo-950 text-indigo-100 border-r border-indigo-900/60 shadow-2xl';
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden animate-in fade-in duration-150"
        />
      )}

      {/* Sidebar Container */}
      <aside
        id="erp-main-sidebar"
        style={hasCustomSidebarBg ? { background: appearance.sidebarBgColor } : undefined}
        className={`fixed top-0 bottom-0 left-0 ${asideBg} z-50 transition-all duration-300 ease-in-out lg:translate-x-0 lg:static lg:z-auto flex flex-col shadow-xl lg:shadow-xs h-full shrink-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:pt-0 lg:pb-0 ${isOpenMobile ? 'translate-x-0 w-[82vw] max-w-[300px]' : '-translate-x-full w-[82vw] max-w-[300px] lg:translate-x-0'
          } ${isCollapsed ? 'lg:w-0 lg:min-w-0 lg:border-r-0 lg:overflow-hidden lg:opacity-0 lg:pointer-events-none lg:shadow-none' : 'lg:w-64 lg:opacity-100'}`}
      >
        {/* Brand Header matching QMS ERP reference design */}
        <div className={`border-b ${isDarkSidebar ? 'border-slate-800' : 'border-slate-100 dark:border-slate-800'} ${isCollapsed ? 'p-2.5' : 'px-4 py-3.5'}`}>
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {brandHeader.logoUrl ? (
                  <div className="w-8 h-8 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center overflow-hidden shadow-sm shrink-0">
                    <img
                      src={brandHeader.logoUrl}
                      alt={brandHeader.title}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20 shrink-0">
                    <ShieldCheck className="w-5 h-5 text-white" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className={`font-bold text-sm tracking-tight leading-tight truncate ${isDarkSidebar ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                    {brandHeader.title}
                  </div>
                  <div className={`text-[10px] font-medium tracking-tight truncate ${isDarkSidebar ? 'text-slate-400' : 'text-slate-400'}`}>
                    {brandHeader.subtitle}
                  </div>
                </div>
              </div>

              <div className="flex items-center">
                {onToggleCollapse && (
                  <button
                    type="button"
                    id="sidebar-collapse-toggle-btn"
                    onClick={onToggleCollapse}
                    className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                    title="Collapse Sidebar"
                    aria-label="Collapse sidebar"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Close sidebar drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            /* Collapsed Mode: Centered Logo + Expand Button */
            <div className="flex flex-col items-center gap-2 py-1">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center overflow-hidden shadow-sm cursor-pointer ${brandHeader.logoUrl ? 'bg-white border border-slate-200/80' : 'bg-blue-600 text-white shadow-blue-500/20'}`}
                title={`${brandHeader.title} — ${brandHeader.subtitle} (Click to expand)`}
                onClick={onToggleCollapse}
              >
                {brandHeader.logoUrl ? (
                  <img
                    src={brandHeader.logoUrl}
                    alt={brandHeader.title}
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-white" />
                )}
              </div>

              {onToggleCollapse && (
                <button
                  type="button"
                  id="sidebar-expand-toggle-btn"
                  onClick={onToggleCollapse}
                  className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                  title="Expand Sidebar"
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Mobile Drawer Quick Module Filter */}
        <div className={`lg:hidden px-3 pt-2.5 pb-1.5 border-b ${isDarkSidebar ? 'border-slate-800' : 'border-slate-100 dark:border-slate-800'}`}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={mobileMenuFilter}
              onChange={(e) => setMobileMenuFilter(e.target.value)}
              placeholder="Filter modules..."
              className={`w-full pl-8 pr-7 py-2 text-xs rounded-xl border focus:outline-hidden focus:ring-2 focus:ring-blue-500 ${isDarkSidebar
                ? 'bg-slate-800/80 border-slate-700 text-white placeholder:text-slate-400'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                }`}
            />
            {mobileMenuFilter && (
              <button
                type="button"
                onClick={() => setMobileMenuFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear module filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Groups with clean uppercase section titles */}
        <div className={`flex-1 overflow-y-auto space-y-4 pb-6 ${isCollapsed ? 'p-2' : 'px-3 py-3'}`}>
          {navGroups.map((group, gIdx) => {
            const filterText = mobileMenuFilter.trim().toLowerCase();
            // Filter items: Only show modules the user has view permission for (Settings is always accessible for Appearance & Profile)
            const visibleItems = group.items.filter((item) => {
              const permitted = item.id === 'settings' || can(item.id, 'view');
              if (!permitted) return false;
              if (filterText) {
                return (
                  item.label.toLowerCase().includes(filterText) ||
                  group.groupTitle.toLowerCase().includes(filterText)
                );
              }
              return true;
            });

            // If no items in this group are permitted for the user's role, hide the entire group
            if (visibleItems.length === 0) return null;

            const isGroupCollapsed = !isCollapsed && !filterText && Boolean(collapsedGroups[group.groupTitle]);

            return (
              <div key={gIdx} className="space-y-0.5">
                {!isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroupCollapse(group.groupTitle)}
                    aria-expanded={!isGroupCollapsed}
                    className={`w-full px-3 pt-2.5 pb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider select-none cursor-pointer transition-colors rounded-lg ${isDarkSidebar ? 'text-slate-400 hover:text-slate-200' : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                  >
                    <span className="truncate">{group.groupTitle}</span>
                    <ChevronDown
                      className={`w-3 h-3 shrink-0 transition-transform duration-200 ${isGroupCollapsed ? '-rotate-90 opacity-70' : 'rotate-0 opacity-60'}`}
                    />
                  </button>
                ) : (
                  <div className={`my-2 border-t relative group flex justify-center ${isDarkSidebar ? 'border-slate-800' : 'border-slate-100 dark:border-slate-800'}`}>
                    <div className="hidden group-hover:block absolute left-full ml-3 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider rounded whitespace-nowrap z-50 shadow-lg pointer-events-none">
                      {group.groupTitle}
                    </div>
                  </div>
                )}

                {!isGroupCollapsed && visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  const activeClasses = isDarkSidebar
                    ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-600/30'
                    : 'bg-blue-50/90 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 font-bold shadow-2xs';

                  const inactiveClasses = isDarkSidebar
                    ? 'text-slate-300 hover:text-white hover:bg-white/10 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50/80 dark:hover:bg-slate-800/60 font-medium';

                  return (
                    <div key={item.id} className="relative group">
                      <button
                        id={`sidebar-nav-${item.id}`}
                        onClick={() => {
                          onSelectTab(item.id);
                          onCloseMobile();
                        }}
                        className={`w-full rounded-xl transition-all duration-150 flex items-center justify-between cursor-pointer ${isCollapsed
                          ? 'justify-center p-2'
                          : 'px-3 py-2 text-left'
                          } ${isActive ? activeClasses : inactiveClasses}`}
                        title={isCollapsed ? item.label : undefined}
                      >
                        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3 min-w-0'}`}>
                          <Icon
                            className={`w-4 h-4 shrink-0 transition-colors ${isActive
                              ? isDarkSidebar ? 'text-white' : 'text-blue-600 dark:text-blue-400'
                              : isDarkSidebar ? 'text-slate-400 group-hover:text-white' : 'text-slate-400 group-hover:text-slate-600'
                              }`}
                          />

                          {!isCollapsed && (
                            <span className="text-xs truncate">{item.label}</span>
                          )}
                        </div>

                        {!isCollapsed && item.hasChevron && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 shrink-0 ${isActive
                              ? isDarkSidebar ? 'text-white/60' : 'text-blue-400'
                              : isDarkSidebar ? 'text-slate-500 group-hover:text-slate-300' : 'text-slate-300 group-hover:text-slate-400'
                              }`}
                          />
                        )}
                      </button>

                      {/* Hover Tooltip in Collapsed Mode */}
                      {isCollapsed && (
                        <div className="hidden group-hover:flex items-center fixed left-20 ml-2 px-3 py-1.5 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none whitespace-nowrap animate-in fade-in zoom-in-95 duration-100 border border-slate-800 font-semibold">
                          {item.label}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Mobile Drawer Footer: Active User Role + PWA App Install */}
        <div className={`lg:hidden px-3 py-3 border-t space-y-2 ${isDarkSidebar ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80'}`}>
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <div className={`text-xs font-bold truncate ${isDarkSidebar ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                {user?.name || 'User'}
              </div>
              <div className={`text-[10px] truncate ${isDarkSidebar ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                {user?.role || 'Viewer'}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
