'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAppearance, isDarkBackgroundColor } from '@/hooks/use-appearance';
import {
  ShieldCheck,
  Shield,
  ChevronDown,
  Menu,
  X,
  Lock,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  LogOut,
  User,
  Settings,
  Bell,
  Maximize,
  Minimize,
  Search,
  Calendar,
  Sun,
  Moon,
  ArrowRight,
  Database,
  Palette,
  Trash2,
  Check,
  ExternalLink,
  SlidersHorizontal,
  Sparkles,
  Filter,
  Download,
  Smartphone,
} from 'lucide-react';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { openGlobalCommandPalette } from './command-palette-events';
import {
  NotificationService,
  ErpNotificationItem,
  formatRelativeTimestamp,
  isNotificationReadForUser,
  isWithinQuietHours,
} from '@/lib/notifications/notification-service';

export const SEARCHABLE_MODULES = [
  { id: 'dashboard', label: 'Dashboard — Factory Command Center', category: 'MAIN' },
  { id: 'buyer_order', label: 'Buyer & Order Management', category: 'MAIN' },
  { id: 'inventory', label: 'All Inventory', category: 'MAIN' },
  { id: 'production', label: 'Production & Quality Management', category: 'MAIN' },
  { id: 'machine_maintenance', label: 'Machine Maintenance & Breakdown', category: 'Production' },
  { id: 'kpi_management', label: 'KPI Management & DHU Analysis', category: 'MAIN' },
  { id: 'quality_goals', label: 'Quality Goal & Achieve', category: 'MAIN' },
  { id: 'report_analysis', label: 'Report And Analysis', category: 'MAIN' },
  { id: 'ppm_meeting', label: 'Pre-Production Meeting (PPM) — Quality Sign-off', category: 'QUALITY' },
  { id: 'inspections', label: 'In-line & Final Inspections (AQL 2.5)', category: 'QUALITY' },
  { id: 'defects_library', label: 'Defect Library & Fixes', category: 'QUALITY' },
  { id: 'capa', label: 'CAPA (8D Corrective Actions)', category: 'QUALITY' },
  { id: 'customer_complaint', label: 'Customer Complaints & Claims', category: 'QUALITY' },
  { id: 'testing', label: 'Lab & Wash Fastness Testing', category: 'QUALITY' },
  { id: 'calibration', label: 'Calibration (ISO 17025)', category: 'QUALITY' },
  { id: 'incoming_qc', label: 'Incoming QC (ASTM D5430 4-pt)', category: 'QUALITY' },
  { id: 'audit', label: 'Audit ISO 9001:2026 & Technical', category: 'COMPLIANCE' },
  { id: 'risk_assessment', label: 'Risk Assessment (FMEA)', category: 'COMPLIANCE' },
  { id: 'traceability', label: 'Traceability Audit (Carton to Yarn)', category: 'COMPLIANCE' },
  { id: 'certificate', label: 'Compliance Certificates', category: 'COMPLIANCE' },
  { id: 'sub_supplier', label: 'Sub Supplier Tier Rating', category: 'COMPLIANCE' },
  { id: 'sop_management', label: 'SOP Management', category: 'DOCUMENTS' },
  { id: 'quality_manual', label: 'Quality Manual', category: 'DOCUMENTS' },
  { id: 'procedure', label: 'Guidelines & Procedure', category: 'DOCUMENTS' },
  { id: 'process_flow', label: 'Manufacturing Process Flow', category: 'DOCUMENTS' },
  { id: 'document_control', label: 'Document Control Register', category: 'DOCUMENTS' },
  { id: 'job_description', label: 'Job Description Matrix', category: 'DOCUMENTS' },
  { id: 'training', label: 'Training Matrix & Skills', category: 'DOCUMENTS' },
  { id: 'texpedia', label: 'Texpedia Knowledge Community', category: 'COMMUNITY' },
  { id: 'communication', label: 'Communication Floor Portal', category: 'COMMUNITY' },
  { id: 'root_cause', label: 'Root Cause Analysis (Fishbone/5-Why)', category: 'COMMUNITY' },
  { id: 'organogram', label: 'Quality Organogram', category: 'COMMUNITY' },
  { id: 'meeting_minutes', label: 'MRM', category: 'COMMUNITY' },
  { id: 'events', label: 'Delegations & Events', category: 'COMMUNITY' },
  { id: 'settings', label: 'System Configuration & Limits', category: 'SYSTEM' },
];

interface ErpHeaderProps {
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigateTab?: (tab: any) => void;
  activeTab?: string;
  activePlantScope?: string;
  onPlantScopeChange?: (unit: string) => void;
  activeBuyerScope?: string;
  onBuyerScopeChange?: (buyer: string) => void;
  availableBuyers?: string[];
}

export function ErpHeader({
  onToggleSidebar,
  isSidebarOpen,
  isCollapsed = false,
  onToggleCollapse,
  onNavigateTab,
  activeTab,
  activePlantScope = 'ALL',
  onPlantScopeChange,
  activeBuyerScope = 'ALL',
  onBuyerScopeChange,
  availableBuyers = [],
}: ErpHeaderProps) {
  const { user, logout, can } = useErpAuth();
  const isSuperAdmin = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'Super Admin' ||
    user?.role === 'ADMIN' ||
    (user?.role as string) === 'super_admin'
  );
  const canViewSettings = can('settings', 'view');
  const canManageSystemSettings = canViewSettings && (isSuperAdmin || can('settings', 'edit'));
  const canViewEvents = can('events', 'view');
  const canViewBuyerNotifs = can('buyer_order', 'view');
  const canViewProdNotifs = can('production', 'view') || can('machine_maintenance', 'view');
  const canViewQualityNotifs =
    can('inspections', 'view') ||
    can('defects_library', 'view') ||
    can('incoming_qc', 'view') ||
    can('testing', 'view') ||
    can('calibration', 'view') ||
    can('ppm_meeting', 'view');
  const canViewComplianceNotifs =
    can('capa', 'view') ||
    can('audit', 'view') ||
    can('risk_assessment', 'view') ||
    can('customer_complaint', 'view');
  const canViewOpsNotifs =
    can('inventory', 'view') ||
    can('sub_supplier', 'view') ||
    can('communication', 'view') ||
    can('sop_management', 'view') ||
    can('training', 'view');

  const currentUserId = String(user?.id || user?.email || user?.name || '');
  const notifContainerRef = useRef<HTMLDivElement>(null);

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [allNotifications, setAllNotifications] = useState<ErpNotificationItem[]>([]);
  const [notifConfig, setNotifConfig] = useState(NotificationService.getConfig());
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'buyer' | 'production' | 'quality' | 'compliance' | 'ops'>('all');

  useEffect(() => {
    const load = () => {
      setAllNotifications(NotificationService.getNotifications());
      setNotifConfig(NotificationService.getConfig());
    };
    load();

    const handleNotifUpdate = (evt: Event) => {
      load();
      const remoteAlert = (evt as CustomEvent)?.detail?.remoteNewAlert as ErpNotificationItem | null | undefined;
      if (remoteAlert && user) {
        const cfg = NotificationService.getConfig();
        const permitted = NotificationService.filterForUser([remoteAlert], user, can, cfg);
        if (permitted.length > 0) {
          NotificationService.playChime(remoteAlert.severity);
        }
      }
    };
    window.addEventListener('erp_notifications_updated', handleNotifUpdate);
    window.addEventListener('erp_notification_config_updated', handleNotifUpdate);

    return () => {
      window.removeEventListener('erp_notifications_updated', handleNotifUpdate);
      window.removeEventListener('erp_notification_config_updated', handleNotifUpdate);
    };
  }, [user, can]);

  // Close notification dropdown on outside click or ESC key
  useEffect(() => {
    if (!isNotificationOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setIsNotificationOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsNotificationOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotificationOpen]);

  // Filter alerts specifically for this active user based on their role and module permissions
  const userNotifications = React.useMemo(() => {
    return NotificationService.filterForUser(allNotifications, user, can, notifConfig);
  }, [allNotifications, user, can, notifConfig]);

  const displayedNotifications = React.useMemo(() => {
    if (notifFilter === 'unread') return userNotifications.filter((n) => !isNotificationReadForUser(n, currentUserId));
    if (notifFilter === 'buyer') return userNotifications.filter((n) => n.module === 'buyer_order');
    if (notifFilter === 'production') {
      return userNotifications.filter((n) => n.module === 'production' || n.module === 'machine_maintenance');
    }
    if (notifFilter === 'quality') {
      return userNotifications.filter((n) =>
        ['inspections', 'defects_library', 'incoming_qc', 'testing', 'calibration', 'ppm_meeting'].includes(n.module)
      );
    }
    if (notifFilter === 'compliance') {
      return userNotifications.filter((n) =>
        ['capa', 'audit', 'risk_assessment', 'customer_complaint'].includes(n.module)
      );
    }
    if (notifFilter === 'ops') {
      return userNotifications.filter((n) =>
        ['inventory', 'sub_supplier', 'communication', 'sop_management', 'training'].includes(n.module)
      );
    }
    return userNotifications;
  }, [userNotifications, notifFilter, currentUserId]);

  const unreadCount = userNotifications.filter((n) => !isNotificationReadForUser(n, currentUserId)).length;

  // Listen to fullscreen changes across all browsers
  useEffect(() => {
    const handleFullscreenChange = () => {
      const doc = document as any;
      setIsFullscreen(
        Boolean(
          doc.fullscreenElement ||
          doc.webkitFullscreenElement ||
          doc.mozFullScreenElement ||
          doc.msFullscreenElement
        )
      );
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      const doc = document as any;
      const el = document.documentElement as any;

      const isFs = Boolean(
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      );

      if (!isFs) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        } else if (el.mozRequestFullScreen) {
          await el.mozRequestFullScreen();
        } else if (el.msRequestFullscreen) {
          await el.msRequestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        } else if (doc.mozCancelFullScreen) {
          await doc.mozCancelFullScreen();
        } else if (doc.msExitFullscreen) {
          await doc.msExitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch (err) {
      console.warn('Native fullscreen not permitted or failed, toggling state:', err);
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleMarkAllRead = () => {
    NotificationService.markAllRead(
      userNotifications.map((n) => n.id),
      currentUserId
    );
  };

  const handleNotificationClick = (notif: ErpNotificationItem) => {
    NotificationService.markRead(notif.id, currentUserId);
    if (notif.module && can(notif.module, 'view') && onNavigateTab) {
      onNavigateTab(notif.module);
      setIsNotificationOpen(false);
    }
  };

  const handleDeleteNotification = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    NotificationService.dismiss(id, currentUserId);
  };

  const handleClearAll = () => {
    NotificationService.clearAll(
      userNotifications.map((n) => n.id),
      currentUserId
    );
  };

  const handleOpenNotificationSettings = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('settings_active_tab', 'notification');
      window.dispatchEvent(new CustomEvent('navigate-settings-subtab', { detail: 'notification' }));
    }
    if (onNavigateTab) {
      onNavigateTab('settings');
    }
    setIsNotificationOpen(false);
  };

  const matchedModules = globalSearch.trim()
    ? SEARCHABLE_MODULES.map((m) =>
        m.id === 'settings' && !canViewSettings
          ? { ...m, label: 'User Profile & Appearance', category: 'ACCOUNT' }
          : m
      ).filter((m) => {
        if (m.id !== 'settings' && !can(m.id, 'view')) return false;
        return (
          m.label.toLowerCase().includes(globalSearch.toLowerCase()) ||
          m.category.toLowerCase().includes(globalSearch.toLowerCase())
        );
      })
    : [];

  const { appearance, updateAppearance } = useAppearance();

  // Live clock for Topbar Date & Time card (hydrated client-side to avoid SSR mismatch)
  const [clockNow, setClockNow] = useState<Date | null>(null);
  useEffect(() => {
    setClockNow(new Date());
    const timer = setInterval(() => setClockNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const firstName = React.useMemo(() => {
    const raw = (user?.name || 'Admin').trim();
    return raw.split(/\s+/)[0] || 'Admin';
  }, [user?.name]);

  const formattedDate = clockNow
    ? clockNow.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    : '';
  const formattedTime = clockNow
    ? clockNow.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })
    : '';

  const [mobileBrandLabel, setMobileBrandLabel] = useState('Garments ERP');
  useEffect(() => {
    const syncHeaderBrand = (raw?: any) => {
      try {
        const parsed = raw || JSON.parse(localStorage.getItem('garments_erp_general_settings') || 'null');
        if (parsed && typeof parsed === 'object') {
          const company = (parsed.tradeName || parsed.companyLegalName || '').trim();
          const cleanCompany = company && company !== 'Garments QMS ERP (Demo)' ? company : '';
          setMobileBrandLabel(cleanCompany || 'Garments ERP');
        }
      } catch {}
    };
    syncHeaderBrand();
    const onUpdated = (e: Event) => syncHeaderBrand((e as CustomEvent).detail);
    window.addEventListener('erp_general_settings_updated', onUpdated);
    return () => window.removeEventListener('erp_general_settings_updated', onUpdated);
  }, []);

  const activeModuleTitle = React.useMemo(() => {
    if (activeTab === 'settings' && !canViewSettings) return 'Profile & Appearance';
    const found = SEARCHABLE_MODULES.find((m) => m.id === activeTab);
    if (!found) return 'Garments ERP';
    return found.label.split('—')[0].split('(')[0].trim();
  }, [activeTab, canViewSettings]);

  const hasCustomTopbarBg = Boolean(appearance.topbarBgColor && appearance.topbarBgColor.trim());
  const isDarkTopbar = hasCustomTopbarBg
    ? isDarkBackgroundColor(appearance.topbarBgColor)
    : appearance.topbarStyle === 'dark_contrast';

  let headerBg = 'bg-white text-slate-800 border-b border-slate-200/80 sticky top-0 z-30 shadow-2xs transition-colors shrink-0 pt-[env(safe-area-inset-top)]';
  if (hasCustomTopbarBg) {
    headerBg = isDarkTopbar
      ? 'text-white border-b border-white/15 sticky top-0 z-30 shadow-md transition-colors shrink-0 pt-[env(safe-area-inset-top)]'
      : 'text-slate-800 border-b border-slate-200/80 sticky top-0 z-30 shadow-2xs transition-colors shrink-0 pt-[env(safe-area-inset-top)]';
  } else if (appearance.topbarStyle === 'glassmorphic') {
    headerBg = 'bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl text-slate-800 dark:text-slate-100 border-b border-white/40 dark:border-slate-800/60 sticky top-0 z-30 shadow-xs transition-colors shrink-0 pt-[env(safe-area-inset-top)]';
  } else if (appearance.topbarStyle === 'dark_contrast') {
    headerBg = 'bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md transition-colors shrink-0 pt-[env(safe-area-inset-top)]';
  } else if (appearance.topbarStyle === 'accent_tint') {
    headerBg = 'bg-blue-50/90 dark:bg-blue-950/70 backdrop-blur-md text-slate-900 dark:text-white border-b border-blue-200/80 dark:border-blue-900/60 sticky top-0 z-30 shadow-2xs transition-colors shrink-0 pt-[env(safe-area-inset-top)]';
  } else {
    headerBg = 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-30 shadow-2xs transition-colors shrink-0 pt-[env(safe-area-inset-top)]';
  }

  const topbarBtnClass = isDarkTopbar
    ? 'text-white/80 hover:text-white hover:bg-white/10 border-white/15 bg-white/5'
    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200 border-slate-200/80 dark:border-slate-700';

  const topbarSearchClass = isDarkTopbar
    ? 'bg-white/10 hover:bg-white/15 text-white/80 border-white/15 hover:border-white/30'
    : 'bg-slate-50/80 hover:bg-white dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500/60';

  return (
    <header
      id="erp-main-topbar"
      className={headerBg}
      style={hasCustomTopbarBg ? { background: appearance.topbarBgColor } : undefined}
    >
      <div className="w-full max-w-[1920px] mx-auto px-2.5 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 sm:gap-4">
        {isMobileSearchOpen ? (
          /* Mobile Full-Width Interactive Search Bar */
          <div className="flex items-center gap-2 w-full animate-in fade-in duration-150">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                placeholder="Search orders, styles, buyers, QC, audits..."
                className="w-full bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs pl-9 pr-8 py-2 rounded-xl border border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 shadow-2xs"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Mobile Quick Search Results Dropdown */}
              {isSearchFocused && matchedModules.length > 0 && (
                <div className="fixed inset-x-2 top-14 mt-1 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in zoom-in-95 max-h-[60vh] overflow-y-auto">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Matching Modules ({matchedModules.length})
                  </div>
                  {matchedModules.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (onNavigateTab) onNavigateTab(m.id);
                        setGlobalSearch('');
                        setIsSearchFocused(false);
                        setIsMobileSearchOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      <span className="font-medium truncate">{m.label}</span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">{m.category}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsMobileSearchOpen(false);
                setIsSearchFocused(false);
              }}
              className="px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <>
            {/* Left Section: Mobile Drawer Toggle / Desktop Collapse & Universal Search Bar */}
            <div className="flex items-center gap-1.5 sm:gap-3 flex-1 min-w-0">
              {/* Mobile Sidebar Toggle */}
              <button
                id="mobile-sidebar-toggle-btn"
                onClick={onToggleSidebar}
                aria-label="Toggle navigation drawer"
                title="Open navigation menu"
                className={`p-2 rounded-xl lg:hidden transition-colors cursor-pointer border shadow-2xs shrink-0 ${topbarBtnClass}`}
              >
                {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              {/* Desktop Sidebar Toggle Button */}
              {onToggleCollapse && (
                <button
                  id="desktop-sidebar-collapse-btn"
                  onClick={onToggleCollapse}
                  aria-label="Toggle sidebar collapse (Ctrl+B)"
                  title={isCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
                  className={`hidden lg:flex p-2 rounded-xl transition-colors cursor-pointer border shadow-2xs shrink-0 ${topbarBtnClass}`}
                >
                  <Menu className="w-4 h-4" />
                </button>
              )}

              {/* Welcome Greeting in Topbar */}
              <div className="hidden md:flex flex-col leading-tight shrink-0 pr-1">
                <div
                  className={`text-sm font-extrabold tracking-tight flex items-center gap-1.5 whitespace-nowrap ${isDarkTopbar ? 'text-white' : 'text-slate-900 dark:text-white'
                    }`}
                >
                  <span>Welcome, {firstName}</span>
                  <span role="img" aria-label="wave">
                    👋
                  </span>
                </div>
                <div
                  className={`hidden xl:block text-[11px] font-medium whitespace-nowrap ${isDarkTopbar ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'
                    }`}
                >
                  Here&apos;s what&apos;s happening at your factory today.
                </div>
              </div>

              {/* Mobile Search Icon Trigger Button (Shown only on mobile < sm) */}
              <button
                type="button"
                id="mobile-search-toggle-btn"
                onClick={() => openGlobalCommandPalette()}
                title="Search permitted modules & records (Ctrl+K)"
                aria-label="Open command palette search"
                className={`sm:hidden p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl transition-colors cursor-pointer border shadow-2xs shrink-0 ${topbarBtnClass}`}
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Mobile Active Module Context Label */}
              <div className="sm:hidden min-w-0 flex-1 px-0.5">
                <div className={`text-[9px] font-bold uppercase tracking-wider leading-none truncate ${isDarkTopbar ? 'text-sky-300' : 'text-blue-600 dark:text-blue-400'}`}>
                  {mobileBrandLabel}
                </div>
                <div className={`text-xs font-bold truncate leading-tight mt-0.5 ${isDarkTopbar ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {activeModuleTitle}
                </div>
              </div>

              {/* Desktop/Tablet Universal Command Palette Search Bar (Hidden on mobile < sm) */}
              <button
                type="button"
                onClick={() => openGlobalCommandPalette()}
                className={`hidden sm:flex items-center justify-between gap-2 flex-1 min-w-0 overflow-hidden max-w-xs lg:max-w-sm xl:max-w-md text-xs px-3 py-2 rounded-xl border transition-all shadow-2xs cursor-pointer group ${topbarSearchClass}`}
              >
                <span className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                  <Search className={`w-4 h-4 transition-colors shrink-0 ${isDarkTopbar ? 'text-white/60 group-hover:text-white' : 'text-slate-400 group-hover:text-blue-500'}`} />
                  <span className="truncate">
                    {(() => {
                      const items: string[] = [];
                      if (can('buyer_order', 'view')) items.push('POs', 'Styles', 'Buyers');
                      else if (can('inspections', 'view') || can('inventory', 'view')) items.push('Styles');
                      if (can('defects_library', 'view')) items.push('Defect Codes');
                      items.push('Modules');
                      return `Search ${items.join(', ')}...`;
                    })()}
                  </span>
                </span>
                <kbd className={`hidden md:inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold shrink-0 shadow-2xs ${isDarkTopbar ? 'bg-white/10 border-white/20 text-white/80' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300'}`}>
                  Ctrl K
                </kbd>
              </button>
            </div>

            {/* Right Section: Date & Time, Notification, Fullscreen, Theme, User Profile */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {/* Live Date & Time Card */}
              {clockNow && (
                <div
                  className={`hidden lg:flex items-center gap-2 px-3 py-1 rounded-xl border shrink-0 transition-colors ${isDarkTopbar
                      ? 'bg-white/10 border-white/15 text-white'
                      : 'bg-slate-50/90 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 text-slate-800 dark:text-slate-100'
                    }`}
                >
                  <Calendar
                    className={`w-3.5 h-3.5 shrink-0 ${isDarkTopbar ? 'text-sky-300' : 'text-blue-600 dark:text-blue-400'
                      }`}
                  />
                  <div className="leading-tight">
                    <div className="text-[11px] font-bold whitespace-nowrap">{formattedDate}</div>
                    <div
                      className={`text-[10px] font-mono whitespace-nowrap ${isDarkTopbar ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                      {formattedTime}
                    </div>
                  </div>
                </div>
              )}

              {/* Notifications Button & Dropdown with Role-Aware Filtering */}
              <div ref={notifContainerRef} className="relative">
                <button
                  type="button"
                  id="topbar-notifications-btn"
                  onClick={() => {
                    setIsNotificationOpen(!isNotificationOpen);
                    setIsUserMenuOpen(false);
                  }}
                  title="Quality & Plant Alerts"
                  aria-label="Quality & Plant Alerts"
                  className={`relative p-2 rounded-xl border transition-colors cursor-pointer shadow-2xs shrink-0 ${topbarBtnClass}`}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-[10px] font-extrabold text-white shadow-xs animate-pulse">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {/* Role-Based Notification Panel Dropdown */}
                {isNotificationOpen && (
                  <div className="fixed sm:absolute inset-x-2 sm:inset-x-auto top-14 sm:top-full sm:right-0 mt-1 sm:mt-2 w-auto sm:w-96 md:w-[420px] max-w-[calc(100vw-1rem)] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 animate-in fade-in zoom-in-95 duration-100 overflow-hidden flex flex-col max-h-[85vh]">
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 shrink-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Bell className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            Alert Center
                          </span>
                          {unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                              {unreadCount} new
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={handleMarkAllRead}
                              className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              Mark all read
                            </button>
                          )}
                          {userNotifications.length > 0 && (
                            <button
                              type="button"
                              onClick={handleClearAll}
                              className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                              title="Clear all alerts"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Role Targeting Banner */}
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <span className="truncate">
                          Role Access: <span className="font-bold text-slate-800 dark:text-slate-200">{user.role || 'Super Admin'}</span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {userNotifications.length} permitted {userNotifications.length === 1 ? 'alert' : 'alerts'}
                        </span>
                      </div>

                      {/* Category Filter Pills (Only Permitted Modules Shown) */}
                      <div className="flex items-center gap-1 mt-2.5 overflow-x-auto no-scrollbar pb-0.5 text-[11px]">
                        {[
                          { id: 'all', label: `All (${userNotifications.length})`, visible: true },
                          { id: 'unread', label: `Unread (${unreadCount})`, visible: true },
                          { id: 'buyer', label: 'Orders', visible: canViewBuyerNotifs },
                          { id: 'production', label: 'Production', visible: canViewProdNotifs },
                          { id: 'quality', label: 'Quality & QC', visible: canViewQualityNotifs },
                          { id: 'compliance', label: 'Compliance', visible: canViewComplianceNotifs },
                          { id: 'ops', label: 'Inventory & Ops', visible: canViewOpsNotifs },
                        ]
                          .filter((tab) => tab.visible)
                          .map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setNotifFilter(tab.id as any)}
                              className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition-colors cursor-pointer ${notifFilter === tab.id
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200/80 dark:border-slate-700/80'
                                }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* Notifications Scrollable List */}
                    <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 px-1 py-1 min-h-[160px] max-h-[380px]">
                      {displayedNotifications.length === 0 ? (
                        <div className="py-12 px-6 text-center text-slate-400 dark:text-slate-500 space-y-2">
                          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                            <Check className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            No notifications in this view
                          </p>
                          <p className="text-[11px] leading-relaxed max-w-xs mx-auto">
                            Alerts are filtered in real-time according to permissions for <span className="font-semibold text-slate-800 dark:text-slate-200">"{user.role || 'Viewer'}"</span>.
                          </p>
                        </div>
                      ) : (
                        displayedNotifications.map((notif) => {
                          const iconColor =
                            notif.severity === 'urgent'
                              ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900/60'
                              : notif.severity === 'warning'
                                ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-900/60'
                                : notif.severity === 'success'
                                  ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60'
                                  : 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900/60';

                          const moduleBadge = notif.module
                            ? notif.module.replace(/_/g, ' ').toUpperCase()
                            : 'SYSTEM';

                          const isRead = isNotificationReadForUser(notif, currentUserId);
                          return (
                            <div
                              key={notif.id}
                              onClick={() => handleNotificationClick(notif)}
                              className={`p-3 rounded-xl transition-all cursor-pointer flex items-start gap-3 group relative ${!isRead
                                ? 'bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-50 dark:hover:bg-blue-950/50'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                }`}
                            >
                              <div className={`p-2 rounded-xl shrink-0 border shadow-2xs ${iconColor}`}>
                                {notif.severity === 'urgent' && <AlertCircle className="w-4 h-4" />}
                                {notif.severity === 'warning' && <AlertTriangle className="w-4 h-4" />}
                                {notif.severity === 'success' && <CheckCircle2 className="w-4 h-4" />}
                                {notif.severity === 'info' && <Info className="w-4 h-4" />}
                              </div>

                              <div className="flex-1 min-w-0 pr-4">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    {moduleBadge}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    • {formatRelativeTimestamp(notif.createdAt || notif.timestamp, clockNow?.getTime())}
                                  </span>
                                </div>

                                <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                                  {notif.title}
                                </div>

                                <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-snug">
                                  {notif.message}
                                </p>

                                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <span>Open module view</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </div>
                              </div>

                              {/* Delete single notification button */}
                              <button
                                type="button"
                                onClick={(e) => handleDeleteNotification(e, notif.id)}
                                className="p-1 rounded-md text-slate-300 dark:text-slate-600 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 opacity-0 group-hover:opacity-100 transition-opacity absolute top-2.5 right-2 cursor-pointer"
                                title="Dismiss alert"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>

                              {!isRead && (
                                <div className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-2 absolute top-2 right-2.5 group-hover:opacity-0 transition-opacity" />
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Footer Link to Notification Settings (Only Shown When Permitted) */}
                    {canManageSystemSettings && (
                      <div className="p-2.5 px-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs shrink-0">
                        <button
                          type="button"
                          onClick={handleOpenNotificationSettings}
                          className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          <span>Notification Settings &amp; Role Matrix</span>
                        </button>

                        <span className="text-[10px] text-slate-400">
                          {notifConfig.inAppEnabled === false
                            ? 'In-App Muted'
                            : isWithinQuietHours(notifConfig)
                              ? 'Quiet Hours Active'
                              : 'Live Multi-PC Sync'}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Fullscreen Button (Visible on Desktop / Medium screens) */}
              <button
                type="button"
                id="topbar-fullscreen-toggle-btn"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleFullscreen();
                }}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen (F11)'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`hidden md:flex p-2 rounded-xl transition-all cursor-pointer shadow-2xs border shrink-0 ${isFullscreen
                  ? isDarkTopbar
                    ? 'bg-white/20 text-white border-white/30'
                    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                  : topbarBtnClass
                  }`}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>

              {/* Theme Mode Toggle synchronized with Appearance */}
              <button
                type="button"
                onClick={() => {
                  const next = appearance.theme === 'dark' ? 'light' : 'dark';
                  updateAppearance({ theme: next });
                }}
                title="Toggle Light/Dark Theme"
                className={`p-2 rounded-xl border transition-colors cursor-pointer shadow-2xs shrink-0 ${topbarBtnClass}`}
              >
                {appearance.theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
              </button>

              {/* User Profile: Responsive Avatar Button */}
              <div className="relative shrink-0">
                <button
                  id="user-profile-menu-btn"
                  onClick={() => {
                    setIsUserMenuOpen(!isUserMenuOpen);
                    setIsNotificationOpen(false);
                  }}
                  className={`flex items-center gap-2 p-1 md:pl-2 md:pr-3 md:py-1 rounded-xl transition-all text-left text-xs cursor-pointer border border-transparent ${isDarkTopbar
                      ? 'hover:bg-white/10 hover:border-white/15'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-200 dark:hover:border-slate-700'
                    }`}
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className={`w-8 h-8 rounded-full object-cover border shrink-0 ${isDarkTopbar ? 'border-white/25' : 'border-slate-200 dark:border-slate-700'}`}
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-2xs">
                      {user.name ? user.name.charAt(0) : 'F'}
                    </div>
                  )}
                  <div className="hidden md:block text-left">
                    <div className={`text-xs font-bold leading-tight ${isDarkTopbar ? 'text-white' : 'text-slate-900 dark:text-slate-100'}`}>
                      {user.name || 'Fahim'}
                    </div>
                    <div className={`text-[10px] font-medium leading-tight truncate max-w-[120px] ${isDarkTopbar ? 'text-white/70' : 'text-slate-400'}`}>
                      {user.designation || (user.role === 'ADMIN' ? 'QMS Executive' : (user.role as string).replace('_', ' '))}
                    </div>
                  </div>
                  <ChevronDown className={`hidden md:block w-3.5 h-3.5 transition-transform duration-200 ${isDarkTopbar ? 'text-white/70' : 'text-slate-400'} ${isUserMenuOpen ? 'rotate-180 text-blue-500' : ''}`} />
                </button>

                {/* User Dropdown Menu */}
                {isUserMenuOpen && (
                  <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full mt-1 sm:mt-2 w-[calc(100vw-1rem)] sm:w-72 max-w-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                    {/* User Summary Header */}
                    <div className="px-3 py-2.5 mb-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center gap-3">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-sm font-bold text-white shrink-0 shadow-xs">
                          {user.name ? user.name.charAt(0) : 'F'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate flex items-center justify-between">
                          <span>{user.name}</span>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            {user.role || 'Super Admin'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {user.designation || (user.role === 'ADMIN' ? 'QMS Executive' : (user.role as string).replace('_', ' '))}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate mt-0.5">
                          {user.email}
                        </div>
                      </div>
                    </div>

                    {/* Actions: Personal Profile & Appearance always available; Admin actions gated by RBAC */}
                    <div className="space-y-1">
                      <button
                        type="button"
                        id="header-user-profile-btn"
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            sessionStorage.setItem('settings_pending_subtab', 'user_profile');
                            localStorage.setItem('settings_active_tab', 'user_profile');
                            window.dispatchEvent(new CustomEvent('navigate-settings-subtab', { detail: 'user_profile' }));
                          }
                          if (onNavigateTab) {
                            onNavigateTab('settings');
                          }
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-all cursor-pointer group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform border border-blue-200/60 dark:border-blue-900/60 shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <div className="font-bold text-xs leading-tight">User Profile</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 font-normal leading-tight truncate">
                            Personal info, plant &amp; credentials
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all" />
                      </button>

                      <button
                        type="button"
                        id="header-appearance-btn"
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            sessionStorage.setItem('settings_pending_subtab', 'appearance');
                            localStorage.setItem('settings_active_tab', 'appearance');
                            window.dispatchEvent(new CustomEvent('navigate-settings-subtab', { detail: 'appearance' }));
                          }
                          if (onNavigateTab) {
                            onNavigateTab('settings');
                          }
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-all cursor-pointer group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform border border-purple-200/60 dark:border-purple-900/60 shrink-0">
                          <Palette className="w-4 h-4" />
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <div className="font-bold text-xs leading-tight">Appearance Setting</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 font-normal leading-tight truncate">
                            Visual themes, colors &amp; display styles
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-purple-500 group-hover:translate-x-0.5 transition-all" />
                      </button>

                      {/* Quick Access to MySQL Setup & Database Backup (Admin / System Settings Editors Only) */}
                      {canManageSystemSettings && (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              sessionStorage.setItem('settings_pending_subtab', 'database_backup');
                              localStorage.setItem('settings_active_tab', 'database_backup');
                              window.dispatchEvent(new CustomEvent('navigate-settings-subtab', { detail: 'database_backup' }));
                            }
                            if (onNavigateTab) {
                              onNavigateTab('settings');
                            }
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-all cursor-pointer group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform border border-emerald-200/60 dark:border-emerald-900/60 shrink-0">
                            <Database className="w-4 h-4" />
                          </div>
                          <div className="flex-1 text-left min-w-0">
                            <div className="font-bold text-xs leading-tight flex items-center gap-1.5">
                              <span>MySQL &amp; Database Backup</span>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-normal leading-tight truncate">
                              Enterprise sync, dumps &amp; connection wizard
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      )}

                      {/* Quick Access to Quality Calendar */}
                      {canViewEvents && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onNavigateTab) {
                              onNavigateTab('events');
                            }
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-all cursor-pointer group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform border border-blue-200/60 dark:border-blue-900/60 shrink-0">
                            <Calendar className="w-4 h-4" />
                          </div>
                          <div className="flex-1 text-left min-w-0">
                            <div className="font-bold text-xs leading-tight">Quality Calendar</div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-normal leading-tight truncate">
                              Buyer visits, inspection milestones &amp; audits
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      )}

                      {canViewSettings && isSuperAdmin && (
                        <button
                          type="button"
                          id="header-users-rbac-btn"
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              sessionStorage.setItem('settings_pending_subtab', 'users_rbac');
                              localStorage.setItem('settings_active_tab', 'users_rbac');
                              window.dispatchEvent(new CustomEvent('navigate-settings-subtab', { detail: 'users_rbac' }));
                            }
                            if (onNavigateTab) {
                              onNavigateTab('settings');
                            }
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-all cursor-pointer group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition-transform border border-indigo-200/60 dark:border-indigo-900/60 shrink-0">
                            <Shield className="w-4 h-4" />
                          </div>
                          <div className="flex-1 text-left min-w-0">
                            <div className="font-bold text-xs leading-tight">Users &amp; Roles</div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-normal leading-tight truncate">
                              RBAC permissions &amp; access control matrix
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      )}

                      <button
                        type="button"
                        id="header-logout-btn"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform border border-rose-200/60 dark:border-rose-900/60 shrink-0">
                          <LogOut className="w-4 h-4" />
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <div className="font-bold text-xs leading-tight">Logout</div>
                          <div className="text-[10px] text-rose-400/80 dark:text-rose-400/60 font-normal leading-tight">
                            Sign out of active host session
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-rose-300 dark:text-rose-700 group-hover:text-rose-500 group-hover:translate-x-0.5 transition-all" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Backdrop for open dropdown menus */}
      {(isUserMenuOpen || isNotificationOpen || isSearchFocused || isMobileSearchOpen) && (
        <div
          className="fixed inset-0 z-40 bg-black/20 dark:bg-black/40 backdrop-blur-2xs sm:bg-transparent"
          onClick={() => {
            setIsUserMenuOpen(false);
            setIsNotificationOpen(false);
            setIsSearchFocused(false);
            setIsMobileSearchOpen(false);
          }}
        />
      )}
    </header>
  );
}
