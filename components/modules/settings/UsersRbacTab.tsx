'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Shield,
  PlusCircle,
  Plus,
  Search,
  Edit3,
  Trash2,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  Key,
  Eye,
  EyeOff,
  Copy,
  Image as ImageIcon,
  Sparkles,
  LogIn,
  RefreshCw,
  Info,
  CheckSquare,
  Square,
  Activity,
  ShoppingBag,
  Truck,
  Inbox,
  MessageSquareWarning,
  Layers,
  Factory,
  ClipboardCheck,
  BookOpen,
  FlaskConical,
  Gauge,
  GitPullRequest,
  HelpCircle,
  QrCode,
  Award,
  Files,
  BookMarked,
  Book,
  ClipboardList,
  GitCommit,
  Briefcase,
  GraduationCap,
  Calendar,
  CalendarDays,
  Send,
  Lightbulb,
  BarChart3,
  Target,
  FileBarChart,
  Sliders,
  Settings,
  Wrench,
  Wand2,
  ChevronsUpDown,
  ArrowRight,
} from 'lucide-react';
import { AppUser, Role } from '@/lib/types/erp';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { erpToast, useErpFeedback } from '@/components/ui/ErpFeedbackProvider';
import {
  RoleDefinition,
  ModulePermission,
  RbacPermissionAction,
  ERP_MODULE_CATALOG,
  ALL_MODULE_IDS,
  MODULE_WORKFLOW_META,
  getSupportedActionsForModule,
  isActionSupportedForModule,
  buildModulePermission,
  sanitizePermissionsForCatalog,
  createFullPermissions,
  createEmptyPermissions,
  DEFAULT_SYSTEM_ROLES,
} from '@/lib/auth/rbac-rules';

// Icon mapping for each module ID in the Access Control Matrix
const MODULE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: Activity,
  buyer_order: ShoppingBag,
  sub_supplier: Truck,
  inventory: Inbox,
  customer_complaint: MessageSquareWarning,
  ppm_meeting: ClipboardList,
  incoming_qc: CheckSquare,
  production: Factory,
  inspections: ClipboardCheck,
  defects_library: BookOpen,
  testing: FlaskConical,
  calibration: Gauge,
  audit: ShieldCheck,
  capa: GitPullRequest,
  root_cause: HelpCircle,
  risk_assessment: ShieldAlert,
  traceability: QrCode,
  certificate: Award,
  document_control: Files,
  sop_management: BookMarked,
  quality_manual: Book,
  procedure: ClipboardList,
  process_flow: GitCommit,
  organogram: Users,
  job_description: Briefcase,
  training: GraduationCap,
  meeting_minutes: Calendar,
  events: CalendarDays,
  communication: Send,
  texpedia: Lightbulb,
  machine_maintenance: Wrench,
  kpi_management: BarChart3,
  quality_goals: Target,
  report_analysis: FileBarChart,
  settings: Settings,
};

interface MatrixColumnDef {
  key: RbacPermissionAction;
  label: string;
  shortLabel: string;
  group: 'core' | 'workflow';
  defaultTooltip: string;
  activeBg: string;
  headerTint?: string;
}

const MATRIX_COLUMNS: MatrixColumnDef[] = [
  {
    key: 'view',
    label: 'View',
    shortLabel: 'View',
    group: 'core',
    defaultTooltip: 'View module pages and records',
    activeBg: 'bg-indigo-600 border-indigo-600 text-white shadow-xs shadow-indigo-600/25',
  },
  {
    key: 'create',
    label: 'Create',
    shortLabel: 'Create',
    group: 'core',
    defaultTooltip: 'Create new records in this module',
    activeBg: 'bg-indigo-600 border-indigo-600 text-white shadow-xs shadow-indigo-600/25',
  },
  {
    key: 'edit',
    label: 'Edit',
    shortLabel: 'Edit',
    group: 'core',
    defaultTooltip: 'Edit and update existing records',
    activeBg: 'bg-indigo-600 border-indigo-600 text-white shadow-xs shadow-indigo-600/25',
  },
  {
    key: 'delete',
    label: 'Delete',
    shortLabel: 'Delete',
    group: 'core',
    defaultTooltip: 'Delete records from this module',
    activeBg: 'bg-rose-600 border-rose-600 text-white shadow-xs shadow-rose-600/25',
  },
  {
    key: 'export',
    label: 'Export',
    shortLabel: 'Export',
    group: 'core',
    defaultTooltip: 'Export records to PDF / Excel',
    activeBg: 'bg-sky-600 border-sky-600 text-white shadow-xs shadow-sky-600/25',
  },
  {
    key: 'manage',
    label: 'Manage Tab',
    shortLabel: 'Manage',
    group: 'workflow',
    defaultTooltip: 'Access and configure the module Management tab',
    activeBg: 'bg-amber-600 border-amber-600 text-white shadow-xs shadow-amber-600/25',
    headerTint: 'text-amber-700 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/30',
  },
  {
    key: 'review',
    label: 'Review',
    shortLabel: 'Review',
    group: 'workflow',
    defaultTooltip: 'Review and sign off module records',
    activeBg: 'bg-purple-600 border-purple-600 text-white shadow-xs shadow-purple-600/25',
    headerTint: 'text-purple-700 dark:text-purple-300 bg-purple-50/60 dark:bg-purple-950/30',
  },
  {
    key: 'approve',
    label: 'Approve',
    shortLabel: 'Approve',
    group: 'workflow',
    defaultTooltip: 'Final approval authority for module transactions',
    activeBg: 'bg-emerald-600 border-emerald-600 text-white shadow-xs shadow-emerald-600/25',
    headerTint: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/30',
  },
  {
    key: 'startInspection',
    label: 'Start Insp.',
    shortLabel: 'Inspect',
    group: 'workflow',
    defaultTooltip: 'Start Final / Inline AQL Inspections',
    activeBg: 'bg-blue-600 border-blue-600 text-white shadow-xs shadow-blue-600/25',
    headerTint: 'text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/30',
  },
];

const CATEGORY_SHORT_LABELS: Record<string, string> = {
  'Core Operations': 'Core',
  'Supply & Orders': 'Supply',
  'Quality & Inspection': 'Quality',
  'Compliance & Standards': 'Compliance',
  'Organization & Factory': 'Organization',
  'Executive & Analytics': 'Analytics',
  'System Administration': 'Admin',
};

function getModuleAccessState(
  moduleId: string,
  perm: ModulePermission | undefined,
  isSuper: boolean
): 'off' | 'view' | 'partial' | 'full' {
  if (isSuper) return 'full';
  const supported = getSupportedActionsForModule(moduleId);
  if (!perm) return 'off';
  const enabled = supported.filter((a) => Boolean(perm[a]));
  if (enabled.length === 0) return 'off';
  if (enabled.length === supported.length) return 'full';
  if (enabled.length === 1 && enabled[0] === 'view') return 'view';
  return 'partial';
}

function getModuleCapabilityHint(moduleId: string): string | null {
  if (moduleId === 'dashboard') return 'View only';
  if (moduleId === 'report_analysis') return 'View & Export only';
  if (moduleId === 'settings') return 'View & Configure only';
  return null;
}

function getActionTooltip(moduleId: string, col: MatrixColumnDef): string {
  const wf = MODULE_WORKFLOW_META[moduleId];
  if (col.key === 'manage' && wf?.manageTooltip) return wf.manageTooltip;
  if (col.key === 'review' && wf?.reviewTooltip) return wf.reviewTooltip;
  if (col.key === 'approve' && wf?.approveTooltip) return wf.approveTooltip;
  if (col.key === 'startInspection' && wf?.startInspectionTooltip) return wf.startInspectionTooltip;
  if (moduleId === 'settings' && col.key === 'edit') {
    return 'Configure company profile, export templates, backup, and system settings';
  }
  return col.defaultTooltip;
}

function summarizeRolePermissions(role: RoleDefinition) {
  const isSuper = Boolean(role.isSystemRole || role.id === 'super_admin');
  let activeModules = 0;
  let fullModules = 0;
  let enabledActions = 0;
  let totalSupportedActions = 0;

  ALL_MODULE_IDS.forEach((modId) => {
    const supported = getSupportedActionsForModule(modId);
    totalSupportedActions += supported.length;
    const perm = role.permissions?.[modId];
    if (isSuper) {
      activeModules += 1;
      fullModules += 1;
      enabledActions += supported.length;
      return;
    }
    const count = supported.filter((a) => Boolean(perm?.[a])).length;
    if (count > 0) activeModules += 1;
    if (count === supported.length) fullModules += 1;
    enabledActions += count;
  });

  const specialPowers: Array<{ label: string; tone: 'emerald' | 'purple' | 'indigo' | 'amber' }> = [];
  if (isSuper || role.permissions?.production?.manage) {
    specialPowers.push({ label: 'Production Mgmt', tone: 'amber' });
  }
  if (isSuper || role.permissions?.audit?.manage) {
    specialPowers.push({ label: 'Audit Mgmt', tone: 'amber' });
  }
  if (isSuper || role.permissions?.inventory?.approve) {
    specialPowers.push({ label: 'Inventory Approver', tone: 'emerald' });
  }
  if (isSuper || role.permissions?.production?.review || role.permissions?.production?.approve) {
    specialPowers.push({ label: 'Production Sign-Off', tone: 'purple' });
  }
  if (isSuper || role.permissions?.buyer_order?.startInspection || role.permissions?.inspections?.startInspection) {
    specialPowers.push({ label: 'Start Inspection', tone: 'indigo' });
  }
  if (!isSuper && (role.permissions?.training?.review || role.permissions?.training?.approve)) {
    specialPowers.push({ label: 'Training Sign-Off', tone: 'purple' });
  }
  if (!isSuper && (role.permissions?.communication?.review || role.permissions?.communication?.approve)) {
    specialPowers.push({ label: 'Notice Sign-Off', tone: 'purple' });
  }
  if (!isSuper && (role.permissions?.texpedia?.review || role.permissions?.texpedia?.approve)) {
    specialPowers.push({ label: 'Texpedia Verify', tone: 'amber' });
  }

  return {
    isSuper,
    activeModules,
    fullModules,
    totalModules: ALL_MODULE_IDS.length,
    enabledActions,
    totalSupportedActions,
    specialPowers,
  };
}

export function UsersRbacTab() {
  const { user: currentUser, token, roles, refreshRoles, switchUser, switchRole } = useErpAuth();
  const { confirmAction } = useErpFeedback();

  const getAuthHeaders = (includeJson = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    const activeToken = token || (typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null);
    if (activeToken) {
      headers['Authorization'] = `Bearer ${activeToken}`;
    }
    return headers;
  };

  // Top tab: 'users' or 'roles'
  const [activeSubTab, setActiveSubTab] = useState<'roles' | 'users'>('roles');

  // Users State
  const [users, setUsers] = useState<AppUser[]>([]);
  const [activeSessions, setActiveSessions] = useState<Record<string, { lastActiveAt: string; device?: string; ipAddress?: string }>>({});
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [liveSyncNotice, setLiveSyncNotice] = useState<string | null>(null);

  // Add / Edit User Modal State
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [userForm, setUserForm] = useState({
    username: '',
    name: '',
    email: '',
    password: '',
    role: 'Inspector',
    department: 'Quality Inspection',
    avatarUrl: '',
    isActive: true,
  });

  // Role Modal State (Image 2)
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [roleForm, setRoleForm] = useState<{
    id: string;
    name: string;
    description: string;
    isSystemRole: boolean;
    permissions: Record<string, ModulePermission>;
  }>({
    id: '',
    name: '',
    description: '',
    isSystemRole: false,
    permissions: createEmptyPermissions(),
  });

  // Matrix accordion collapse & filter state
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    ERP_MODULE_CATALOG.forEach((cat) => {
      init[cat.category] = true; // All open by default
    });
    return init;
  });
  const [roleMatrixSearch, setRoleMatrixSearch] = useState('');
  const [roleMatrixCategoryFilter, setRoleMatrixCategoryFilter] = useState<string>('ALL');
  const [roleMatrixFilterMode, setRoleMatrixFilterMode] = useState<'all' | 'enabled' | 'workflow'>('all');

  // Action notifications
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch registered users + active live sessions
  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const [usersRes, sessionsRes] = await Promise.all([
        fetch('/api/auth/users', { headers: getAuthHeaders() }),
        fetch('/api/auth/sessions', { headers: getAuthHeaders() }),
      ]);
      if (usersRes.ok) {
        const data = await usersRes.json();
        if (data.users && Array.isArray(data.users)) {
          setUsers(data.users);
        }
      }
      if (sessionsRes.ok) {
        const sData = await sessionsRes.json();
        if (Array.isArray(sData.sessions)) {
          const map: Record<string, { lastActiveAt: string; device?: string; ipAddress?: string }> = {};
          for (const s of sData.sessions) {
            if (s.revoked) continue;
            const prev = map[s.userId];
            if (!prev || new Date(s.lastActiveAt).getTime() > new Date(prev.lastActiveAt).getTime()) {
              map[s.userId] = {
                lastActiveAt: s.lastActiveAt || s.loginTime,
                device: s.device,
                ipAddress: s.ipAddress,
              };
            }
          }
          setActiveSessions(map);
        }
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    refreshRoles();

    const handleUsersUpdate = () => fetchUsers();
    const handleLiveActivity = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      fetchUsers();
      if (detail?.type === 'USER_PROFILE_UPDATED' && detail?.user) {
        setLiveSyncNotice(
          `Live Update: @${detail.user.username} (${detail.user.name}) updated their profile / photo.`
        );
        setTimeout(() => setLiveSyncNotice(null), 6000);
      } else if (detail?.type === 'USER_PASSWORD_CHANGED') {
        setLiveSyncNotice(
          `Live Security Update: @${detail.username || 'user'} (${detail.name || 'User'}) changed their password.`
        );
        setTimeout(() => setLiveSyncNotice(null), 6000);
      }
    };
    const handleRolesUpdate = () => refreshRoles();

    window.addEventListener('erp_module_erp_users_list_updated', handleUsersUpdate);
    window.addEventListener('erp_user_live_activity', handleLiveActivity);
    window.addEventListener('erp_module_erp_roles_matrix_updated', handleRolesUpdate);

    const pollTimer = setInterval(fetchUsers, 15000);

    return () => {
      window.removeEventListener('erp_module_erp_users_list_updated', handleUsersUpdate);
      window.removeEventListener('erp_user_live_activity', handleLiveActivity);
      window.removeEventListener('erp_module_erp_roles_matrix_updated', handleRolesUpdate);
      clearInterval(pollTimer);
    };
  }, [refreshRoles]);

  // Count active users per role
  const userCountByRole = useMemo(() => {
    const counts: Record<string, number> = {};
    users.forEach((u) => {
      const rName = u.role || 'Viewer';
      counts[rName] = (counts[rName] || 0) + 1;
      // Also map normalized ADMIN to Super Admin
      if (u.role === 'ADMIN' || u.isSuperAdmin) {
        counts['Super Admin'] = (counts['Super Admin'] || 0) + 1;
        counts['super_admin'] = (counts['super_admin'] || 0) + 1;
      }
    });
    return counts;
  }, [users]);

  // -------------------------------------------------------------
  // Role Matrix Actions
  // -------------------------------------------------------------
  const resetMatrixFilters = () => {
    setRoleMatrixSearch('');
    setRoleMatrixCategoryFilter('ALL');
    setRoleMatrixFilterMode('all');
    const allOpen: Record<string, boolean> = {};
    ERP_MODULE_CATALOG.forEach((cat) => {
      allOpen[cat.category] = true;
    });
    setExpandedCategories(allOpen);
  };

  const handleOpenCreateRole = () => {
    setEditingRole(null);
    resetMatrixFilters();
    setRoleForm({
      id: '',
      name: '',
      description: '',
      isSystemRole: false,
      permissions: createEmptyPermissions(),
    });
    setIsRoleModalOpen(true);
  };

  const handleOpenEditRole = (role: RoleDefinition) => {
    setEditingRole(role);
    resetMatrixFilters();
    const isSys = Boolean(role.isSystemRole || role.id === 'super_admin');
    setRoleForm({
      id: role.id,
      name: role.name,
      description: role.description,
      isSystemRole: isSys,
      permissions: isSys
        ? createFullPermissions()
        : sanitizePermissionsForCatalog(role.permissions || createEmptyPermissions(), false),
    });
    setIsRoleModalOpen(true);
  };

  const handleDuplicateRole = (role: RoleDefinition) => {
    setEditingRole(null);
    resetMatrixFilters();
    const isSys = Boolean(role.isSystemRole || role.id === 'super_admin');
    const clonedPerms: Record<string, ModulePermission> = {};
    ALL_MODULE_IDS.forEach((modId) => {
      clonedPerms[modId] = isSys
        ? buildModulePermission(modId, 'full')
        : { ...(role.permissions?.[modId] || buildModulePermission(modId, 'none')) };
    });
    setRoleForm({
      id: '',
      name: `${role.name} (Copy)`,
      description: role.description,
      isSystemRole: false,
      permissions: sanitizePermissionsForCatalog(clonedPerms, false),
    });
    setIsRoleModalOpen(true);
  };

  const handleToggleCategoryAccordion = (category: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: prev[category] === false ? true : false,
    }));
  };

  const handleToggleAllAccordions = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    ERP_MODULE_CATALOG.forEach((cat) => {
      next[cat.category] = expand;
    });
    setExpandedCategories(next);
  };

  const handlePermissionChange = (
    moduleId: string,
    action: RbacPermissionAction,
    value: boolean
  ) => {
    if (roleForm.isSystemRole || roleForm.id === 'super_admin') return;
    if (!isActionSupportedForModule(moduleId, action)) return;

    setRoleForm((prev) => {
      const currentMod = prev.permissions[moduleId] || buildModulePermission(moduleId, 'none');

      // Turning OFF view clears all dependent permissions for this module
      if (action === 'view' && !value) {
        return {
          ...prev,
          permissions: {
            ...prev.permissions,
            [moduleId]: buildModulePermission(moduleId, 'none'),
          },
        };
      }

      const updatedMod: ModulePermission = { ...currentMod, [action]: value };
      // Enabling any non-view action automatically enables view
      if (value && action !== 'view') {
        updatedMod.view = true;
      }

      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [moduleId]: updatedMod,
        },
      };
    });
  };

  const handleSetModuleLevel = (moduleId: string, level: 'none' | 'view' | 'full') => {
    if (roleForm.isSystemRole || roleForm.id === 'super_admin') return;
    setRoleForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [moduleId]: buildModulePermission(moduleId, level),
      },
    }));
  };

  const handleToggleCategoryLevel = (
    categoryModules: Array<{ id: string; name: string }>,
    level: 'none' | 'view' | 'full'
  ) => {
    if (roleForm.isSystemRole || roleForm.id === 'super_admin') return;

    setRoleForm((prev) => {
      const nextPerms = { ...prev.permissions };
      categoryModules.forEach((m) => {
        nextPerms[m.id] = buildModulePermission(m.id, level);
      });
      return { ...prev, permissions: nextPerms };
    });
  };

  const handleApplyRolePreset = (preset: 'full_ops' | 'qc_manager' | 'inspector' | 'viewer' | 'clear') => {
    if (roleForm.isSystemRole || roleForm.id === 'super_admin') return;

    if (preset === 'clear') {
      setRoleForm((prev) => ({ ...prev, permissions: createEmptyPermissions() }));
      return;
    }

    if (preset === 'full_ops') {
      const next: Record<string, ModulePermission> = {};
      ALL_MODULE_IDS.forEach((id) => {
        next[id] = buildModulePermission(id, id === 'settings' ? 'view' : 'full');
      });
      setRoleForm((prev) => ({ ...prev, permissions: next }));
      return;
    }

    const templateId =
      preset === 'qc_manager' ? 'qc_manager' : preset === 'inspector' ? 'inspector' : 'viewer';
    const templateRole = DEFAULT_SYSTEM_ROLES.find((r) => r.id === templateId);
    if (templateRole) {
      setRoleForm((prev) => ({
        ...prev,
        permissions: sanitizePermissionsForCatalog(templateRole.permissions, false),
      }));
    }
  };

  const filteredMatrixCatalog = useMemo(() => {
    const q = roleMatrixSearch.trim().toLowerCase();
    const isSuper = roleForm.isSystemRole || roleForm.id === 'super_admin';

    return ERP_MODULE_CATALOG.filter(
      (group) => roleMatrixCategoryFilter === 'ALL' || group.category === roleMatrixCategoryFilter
    )
      .map((group) => {
        const modules = group.modules.filter((mod) => {
          if (q) {
            const hay = `${mod.name} ${mod.id} ${group.category} ${MODULE_WORKFLOW_META[mod.id]?.label || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          if (roleMatrixFilterMode === 'enabled') {
            return getModuleAccessState(mod.id, roleForm.permissions[mod.id], isSuper) !== 'off';
          }
          if (roleMatrixFilterMode === 'workflow') {
            return Boolean(MODULE_WORKFLOW_META[mod.id]);
          }
          return true;
        });
        return { ...group, modules };
      })
      .filter((group) => group.modules.length > 0);
  }, [roleMatrixSearch, roleMatrixCategoryFilter, roleMatrixFilterMode, roleForm.permissions, roleForm.isSystemRole, roleForm.id]);

  const roleFormStats = useMemo(() => {
    const isSuper = roleForm.isSystemRole || roleForm.id === 'super_admin';
    let activeModules = 0;
    let enabledActions = 0;
    let totalSupported = 0;
    ALL_MODULE_IDS.forEach((modId) => {
      const supported = getSupportedActionsForModule(modId);
      totalSupported += supported.length;
      if (isSuper) {
        activeModules += 1;
        enabledActions += supported.length;
      } else {
        const perm = roleForm.permissions[modId];
        const count = supported.filter((a) => Boolean(perm?.[a])).length;
        if (count > 0) activeModules += 1;
        enabledActions += count;
      }
    });
    return { activeModules, totalModules: ALL_MODULE_IDS.length, enabledActions, totalSupported };
  }, [roleForm.permissions, roleForm.isSystemRole, roleForm.id]);

  const handleToggleColumnForVisible = (action: RbacPermissionAction) => {
    if (roleForm.isSystemRole || roleForm.id === 'super_admin') return;
    const eligibleIds = filteredMatrixCatalog
      .flatMap((g) => g.modules.map((m) => m.id))
      .filter((id) => isActionSupportedForModule(id, action));
    if (eligibleIds.length === 0) return;

    const allChecked = eligibleIds.every((id) => Boolean(roleForm.permissions[id]?.[action]));
    const nextVal = !allChecked;

    setRoleForm((prev) => {
      const nextPerms = { ...prev.permissions };
      eligibleIds.forEach((modId) => {
        if (action === 'view' && !nextVal) {
          nextPerms[modId] = buildModulePermission(modId, 'none');
        } else {
          const cur = nextPerms[modId] || buildModulePermission(modId, 'none');
          nextPerms[modId] = {
            ...cur,
            [action]: nextVal,
            view: nextVal ? true : cur.view,
          };
        }
      });
      return { ...prev, permissions: nextPerms };
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) {
      erpToast('Please enter a role name.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const payload: RoleDefinition = {
        id: roleForm.id || `role_${roleForm.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`,
        name: roleForm.name.trim(),
        description: roleForm.description.trim(),
        isSystemRole: roleForm.isSystemRole,
        permissions: sanitizePermissionsForCatalog(roleForm.permissions, roleForm.isSystemRole),
      };

      const res = await fetch('/api/auth/roles', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsRoleModalOpen(false);
        refreshRoles();
        setNotification({
          type: 'success',
          text: `Role "${payload.name}" and access control matrix saved successfully!`,
        });
        setTimeout(() => setNotification(null), 4000);
      } else {
        erpToast(data.error || 'Failed to save role', 'error');
      }
    } catch (err: any) {
      erpToast(err.message || 'Network error saving role', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRole = async (roleId: string, roleName: string) => {
    const confirmed = await confirmAction({
      title: 'Delete Role',
      message: `Are you sure you want to delete role "${roleName}"? Users currently assigned to this role may lose access until reassigned.`,
      confirmLabel: 'Delete Role',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/auth/roles?id=${roleId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        refreshRoles();
        setNotification({ type: 'success', text: `Role "${roleName}" deleted successfully.` });
        setTimeout(() => setNotification(null), 4000);
      } else {
        erpToast(data.error || 'Failed to delete role', 'error');
      }
    } catch (err: any) {
      erpToast(err.message || 'Network error deleting role', 'error');
    }
  };

  // -------------------------------------------------------------
  // User Management Actions
  // -------------------------------------------------------------
  const togglePasswordReveal = (userId: string) => {
    setRevealedPasswords((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  const copyPassword = (userId: string, pass?: string) => {
    if (!pass) return;
    navigator.clipboard.writeText(pass);
    setCopiedUserId(userId);
    setTimeout(() => setCopiedUserId(null), 2000);
  };

  const handleOpenAddUser = () => {
    setEditingUser(null);
    setUserFormError(null);
    setShowModalPassword(true);
    setUserForm({
      username: '',
      name: '',
      email: '',
      password: '',
      role: 'Inspector',
      department: 'Quality Inspection',
      avatarUrl: `https://images.unsplash.com/photo-${['1535713875002-d1d0cf377fde', '1494790108377-be9c29b29330', '1507003211169-0a1dd7228f2d', '1534528741775-53994a69daeb', '1580489944761-15a19d654956'][Math.floor(Math.random() * 5)]}?w=150&h=150&fit=crop&crop=face`,
      isActive: true,
    });
    setIsAddUserModalOpen(true);
  };

  const handleOpenEditUser = (user: AppUser) => {
    setEditingUser(user);
    setUserFormError(null);
    setShowModalPassword(false);
    setUserForm({
      username: user.username || user.email.split('@')[0],
      name: user.name,
      email: user.email,
      password: '',
      role: user.role || 'Inspector',
      department: user.department || 'Operations',
      avatarUrl: user.avatarUrl || '',
      isActive: user.isActive !== false,
    });
    setIsAddUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError(null);

    if (!userForm.username.trim() || !userForm.name.trim() || !userForm.email.trim()) {
      setUserFormError('Username, display name, and email address are required.');
      return;
    }
    if (!editingUser && !userForm.password.trim()) {
      setUserFormError('Please set a password for the new user.');
      return;
    }

    setIsSaving(true);

    try {
      const isSuper = userForm.role === 'Super Admin' || userForm.role === 'ADMIN' || (userForm.role as string) === 'super_admin';

      if (editingUser) {
        // Update user
        const payload: any = {
          id: editingUser.id,
          name: userForm.name.trim(),
          username: userForm.username.trim(),
          email: userForm.email.trim(),
          role: userForm.role,
          department: userForm.department.trim(),
          isActive: userForm.isActive,
          isSuperAdmin: isSuper,
          avatarUrl: userForm.avatarUrl.trim() || undefined,
        };
        if (userForm.password.trim()) {
          payload.password = userForm.password.trim();
        }

        const res = await fetch('/api/auth/users', {
          method: 'PATCH',
          headers: getAuthHeaders(true),
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          setIsAddUserModalOpen(false);
          fetchUsers();
          setNotification({ type: 'success', text: `User "${data.user.name}" updated successfully!` });
          setTimeout(() => setNotification(null), 4000);
        } else {
          setUserFormError(data.error || `Failed to update user (HTTP ${res.status})`);
        }
      } else {
        // Create user
        const payload = {
          ...userForm,
          username: userForm.username.trim(),
          name: userForm.name.trim(),
          email: userForm.email.trim(),
          password: userForm.password.trim(),
          department: userForm.department.trim(),
          isSuperAdmin: isSuper,
          avatarUrl: userForm.avatarUrl.trim() || undefined,
        };

        const res = await fetch('/api/auth/users', {
          method: 'POST',
          headers: getAuthHeaders(true),
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          setIsAddUserModalOpen(false);
          fetchUsers();
          setNotification({
            type: 'success',
            text: `User "${data.user.name}" (@${data.user.username}) created successfully${isSuper ? ' as Super Administrator' : ''}!`,
          });
          setTimeout(() => setNotification(null), 4000);
        } else {
          setUserFormError(data.error || `Failed to create user (HTTP ${res.status})`);
        }
      }
    } catch (err: any) {
      setUserFormError(err.message || 'Network error saving user');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteUser = async (user: AppUser) => {
    if (user.id === 'usr_admin') {
      erpToast('The primary root Super Admin account cannot be deleted.', 'error');
      return;
    }

    const confirmed = await confirmAction({
      title: 'Delete User Account',
      message: `Are you sure you want to delete user account "${user.name}" (@${user.username})? This immediately revokes all active sessions.`,
      confirmLabel: 'Delete Account',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }

    try {
      const res = await fetch(`/api/auth/users?id=${user.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        fetchUsers();
        setNotification({ type: 'success', text: `User "${user.name}" deleted successfully.` });
        setTimeout(() => setNotification(null), 4000);
      } else {
        erpToast(data.error || 'Failed to delete user', 'error');
      }
    } catch (err: any) {
      erpToast(err.message || 'Network error deleting user', 'error');
    }
  };

  const handleQuickChangeUserRole = async (targetUser: AppUser, nextRole: string) => {
    if (targetUser.id === 'usr_admin') return;
    if (!nextRole || nextRole === targetUser.role) return;
    const isSuper = nextRole === 'Super Admin' || nextRole === 'ADMIN' || nextRole === 'super_admin';
    try {
      const res = await fetch('/api/auth/users', {
        method: 'PATCH',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          id: targetUser.id,
          role: nextRole,
          isSuperAdmin: isSuper,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        fetchUsers();
        erpToast(`Updated ${targetUser.name}'s role to "${nextRole}".`, 'success', 'Role Assigned');
      } else {
        erpToast(data.error || 'Failed to update user role', 'error');
      }
    } catch (err: any) {
      erpToast(err.message || 'Network error updating role', 'error');
    }
  };

  const handleQuickSwitchUser = async (user: AppUser) => {
    if (user.isActive === false) {
      erpToast('Cannot switch to a suspended user account. Activate the user first.', 'warning');
      return;
    }

    const result = await switchUser(user.id);
    if (result && !result.success) {
      const msg = result.error || 'Unable to switch user session.';
      erpToast(msg, 'error', 'Switch Failed');
      setNotification({
        type: 'error',
        text: msg,
      });
      setTimeout(() => setNotification(null), 5000);
      return;
    }

    erpToast(
      `Switched active session to ${user.name} (${user.role}).`,
      'success',
      'Session Switched'
    );
    setNotification({
      type: 'success',
      text: `Switched active session to ${user.name} (${user.role}). Testing live module permissions!`,
    });
    setTimeout(() => setNotification(null), 4000);
  };

  // Filtered users list
  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        u.email.toLowerCase().includes(q) ||
        (u.role && u.role.toLowerCase().includes(q))
    );
  }, [users, userSearchQuery]);

  return (
    <div className="w-full space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold border shadow-sm animate-in fade-in duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{notification.text}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header matching Images 1 & 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Users &amp; Roles
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage user access, assign roles, and configure module permissions.
          </p>
        </div>

        {/* Segmented Control Toggle: [Users] vs [Roles & Permissions] */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 self-start sm:self-auto">
          <button
            type="button"
            id="tab-users-toggle-btn"
            onClick={() => setActiveSubTab('users')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === 'users'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Users
          </button>

          <button
            type="button"
            id="tab-roles-toggle-btn"
            onClick={() => setActiveSubTab('roles')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === 'roles'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            Roles &amp; Permissions
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: ROLES & PERMISSIONS TAB (Exact Match to Image 1)                   */}
      {/* ========================================================================= */}
      {activeSubTab === 'roles' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Subheader & Create Role Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              Roles define what users can see and do within the application. Assign roles to users to grant them specific
              permissions.
            </p>

            <button
              type="button"
              id="create-role-btn"
              onClick={handleOpenCreateRole}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-md shadow-indigo-600/20 transition-all cursor-pointer self-start sm:self-auto shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              Create Role
            </button>
          </div>

          {/* Role Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((role) => {
              const assignedCount =
                userCountByRole[role.name] ||
                (role.id === 'super_admin' ? userCountByRole['Super Admin'] || 1 : 0);

              const summary = summarizeRolePermissions(role);
              const coveragePct = Math.round((summary.activeModules / Math.max(1, summary.totalModules)) * 100);
              const isDefaultSystem = Boolean(role.isSystemRole || role.id === 'super_admin');

              const powerToneClass = {
                emerald:
                  'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70',
                purple:
                  'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/70',
                indigo:
                  'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-800/70',
                amber:
                  'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70',
              };

              return (
                <div
                  key={role.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800/80 transition-all flex flex-col justify-between group"
                >
                  <div>
                    {/* Top Row: Shield + Title + Quick Actions */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`p-2.5 rounded-xl border shrink-0 ${
                            isDefaultSystem
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs shadow-indigo-600/20'
                              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/50'
                          }`}
                        >
                          {isDefaultSystem ? (
                            <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                          ) : (
                            <Shield className="w-4 h-4 stroke-[2]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {role.name}
                            </h3>
                            {isDefaultSystem && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800 shrink-0">
                                System
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                            {assignedCount} {assignedCount === 1 ? 'assigned user' : 'assigned users'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDuplicateRole(role)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title={`Duplicate "${role.name}" into a new role`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditRole(role)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title={`Edit ${role.name} Permissions`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {!isDefaultSystem && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRole(role.id, role.name)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title={`Delete ${role.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Role Description */}
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed line-clamp-2 min-h-[34px]">
                      {role.description || 'Custom role with tailored module-level access permissions.'}
                    </p>

                    {/* Module Coverage Bar */}
                    <div className="mt-4 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Module Access
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {summary.activeModules} / {summary.totalModules}
                          <span className="text-slate-400 font-normal ml-1">({coveragePct}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isDefaultSystem
                              ? 'bg-indigo-600'
                              : coveragePct >= 75
                              ? 'bg-emerald-500'
                              : coveragePct >= 30
                              ? 'bg-indigo-500'
                              : 'bg-slate-400'
                          }`}
                          style={{ width: `${coveragePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                        <span>{summary.fullModules} full control</span>
                        <span>{summary.enabledActions} active permissions</span>
                      </div>
                    </div>

                    {/* Special Workflow Capabilities */}
                    {summary.specialPowers.length > 0 && (
                      <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                        {summary.specialPowers.slice(0, 4).map((power) => (
                          <span
                            key={power.label}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${powerToneClass[power.tone]}`}
                          >
                            <Check className="w-2.5 h-2.5 shrink-0" />
                            {power.label}
                          </span>
                        ))}
                        {summary.specialPowers.length > 4 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            +{summary.specialPowers.length - 4} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom CTA */}
                  <div className="pt-3.5 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                      {isDefaultSystem ? 'Unrestricted Policy' : 'Customizable Policy'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleOpenEditRole(role)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer"
                    >
                      <span>{isDefaultSystem ? 'Inspect Matrix' : 'Edit Permissions'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: USERS TAB (Exact Match to Image 3)                                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4 animate-in fade-in duration-150">
          {liveSyncNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
              <span>{liveSyncNotice}</span>
            </div>
          )}
          {/* Search bar + Add User button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                id="search-users-input"
                placeholder="Search users..."
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
            </div>

            <button
              type="button"
              id="add-user-btn"
              onClick={handleOpenAddUser}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-md shadow-indigo-600/20 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add User
            </button>
          </div>

          {/* Users Table matching Image 3 with Profile Photo & Password Visibility */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Password</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Active</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      {loadingUsers ? 'Loading users...' : 'No users found.'}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const initial = (u.name || u.username || 'U').charAt(0).toUpperCase();
                    const isCurrentUser = currentUser?.id === u.id;
                    const isSuperAdminAccount = u.id === 'usr_admin' || u.isSuperAdmin || u.role === 'Super Admin' || u.role === 'ADMIN';

                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                      >
                        {/* User: Avatar Photo + Name + @username • email */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-9 h-9 rounded-full overflow-hidden bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-center text-xs shrink-0 border border-indigo-200 dark:border-indigo-800 shadow-2xs">
                              {u.avatarUrl ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLElement).style.display = 'none';
                                  }}
                                />
                              ) : null}
                              <span className="absolute inset-0 flex items-center justify-center -z-10 select-none">
                                {initial}
                              </span>
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                <span>{u.name}</span>
                                {isCurrentUser && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200">
                                    You
                                  </span>
                                )}
                                {isSuperAdminAccount && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    <ShieldCheck className="w-2.5 h-2.5" />
                                    Super Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                                @{u.username || 'user'} • {u.email}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Role: Inline Quick Role Selector for instant role assignment */}
                        <td className="py-3.5 px-4">
                          {u.id === 'usr_admin' ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-medium text-xs border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                              <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                              Super Admin
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <select
                                aria-label={`Role for ${u.name}`}
                                value={u.role || 'Viewer'}
                                onChange={(e) => handleQuickChangeUserRole(u, e.target.value)}
                                className={`px-2.5 py-1.5 rounded-lg border font-semibold text-xs outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition-colors ${
                                  isSuperAdminAccount
                                    ? 'border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300'
                                }`}
                              >
                                {!roles.some((r) => r.name === u.role) && u.role && (
                                  <option value={u.role}>{u.role}</option>
                                )}
                                {roles.map((r) => {
                                  const s = summarizeRolePermissions(r);
                                  return (
                                    <option key={r.id} value={r.name}>
                                      {r.name} ({s.activeModules}/{s.totalModules} mod)
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          )}
                        </td>

                        {/* Password: Encrypted with bcrypt; Reset via Edit User */}
                        <td className="py-3.5 px-4 font-mono text-xs">
                          <div className="flex flex-col gap-1 items-start">
                            <div className="inline-flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700/80 px-2.5 py-1 rounded-lg">
                              <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                Encrypted
                              </span>
                              <button
                                type="button"
                                onClick={() => handleOpenEditUser(u)}
                                className="text-[10px] font-sans font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                title="Set a new password for this user"
                              >
                                Reset
                              </button>
                            </div>
                            {(u as any).passwordUpdatedAt && (
                              <span className="text-[10px] font-sans text-emerald-600 dark:text-emerald-400 font-medium">
                                Changed {new Date((u as any).passwordUpdatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Status: Pill with green dot + Active */}
                        <td className="py-3.5 px-4">
                          {u.isActive !== false ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 font-medium text-[11px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-medium text-[11px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                              Suspended
                            </span>
                          )}
                        </td>

                        {/* Last Active (Real Timestamp + Live Session Status) */}
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 text-xs">
                          {(() => {
                            const sessionInfo = activeSessions[u.id];
                            const ts =
                              sessionInfo?.lastActiveAt ||
                              (u as any).lastActiveAt ||
                              u.lastLoginAt ||
                              (u as any).profileUpdatedAt;
                            if (!ts) {
                              return <span className="text-slate-400 italic">Never logged in</span>;
                            }
                            const dateObj = new Date(ts);
                            if (isNaN(dateObj.getTime())) {
                              return <span className="text-slate-400 italic">Unknown</span>;
                            }
                            const diffSec = Math.max(0, Math.floor((Date.now() - dateObj.getTime()) / 1000));
                            let rel = '';
                            if (diffSec < 60) rel = 'Just now';
                            else if (diffSec < 3600) rel = `${Math.floor(diffSec / 60)}m ago`;
                            else if (diffSec < 86400) rel = `${Math.floor(diffSec / 3600)}h ago`;
                            else rel = `${Math.floor(diffSec / 86400)}d ago`;

                            const isOnline = Boolean(sessionInfo) || diffSec < 300;
                            return (
                              <div
                                className="flex flex-col"
                                title={`${dateObj.toLocaleString()}${sessionInfo?.device ? ` • ${sessionInfo.device}` : ''}`}
                              >
                                <span
                                  className={`font-semibold inline-flex items-center gap-1.5 ${
                                    isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {isOnline && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                                  {sessionInfo ? `Live • ${rel}` : rel}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  {dateObj.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        {/* Actions: Edit + Delete + Switch User */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {/* Switch to this user for live RBAC testing */}
                            {!isCurrentUser && (
                              <button
                                type="button"
                                disabled={u.isActive === false}
                                onClick={() => handleQuickSwitchUser(u)}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  u.isActive === false
                                    ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                    : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer'
                                }`}
                                title={
                                  u.isActive === false
                                    ? 'Suspended account cannot be switched into'
                                    : `Switch to ${u.name} session to test ${u.role} access`
                                }
                              >
                                <LogIn className="w-4 h-4" />
                              </button>
                            )}

                            {/* Edit user */}
                            <button
                              type="button"
                              onClick={() => handleOpenEditUser(u)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                              title="Edit user details"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            {/* Delete user */}
                            {u.id !== 'usr_admin' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Delete user"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: REDESIGNED ROLE DETAILS & SMART ACCESS CONTROL MATRIX              */}
      {/* ========================================================================= */}
      {isRoleModalOpen && (() => {
        const isSuperAdminRole = roleForm.isSystemRole || roleForm.id === 'super_admin';
        const allExpanded = ERP_MODULE_CATALOG.every((g) => expandedCategories[g.category] !== false);
        const visibleModuleIds = filteredMatrixCatalog.flatMap((g) => g.modules.map((m) => m.id));

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-150">
              {/* Sticky Top Header */}
              <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4 bg-white dark:bg-slate-900 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900 shrink-0">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {editingRole ? `Edit Role: ${editingRole.name}` : 'Create New Role'}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                        {roleFormStats.activeModules}/{roleFormStats.totalModules} modules • {roleFormStats.enabledActions} permissions
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Only permissions supported by each module are selectable. Unsupported actions are marked with —.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {/* Compact Role Identity Row */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Role Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={roleForm.name}
                      onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                      disabled={isSuperAdminRole}
                      placeholder="e.g. QC Supervisor"
                      className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                      required
                    />
                  </div>

                  <div className="md:col-span-8">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={roleForm.description}
                      onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                      placeholder="Briefly describe what this role is responsible for..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Super Admin Lock Banner OR Quick-Apply Templates */}
                {isSuperAdminRole ? (
                  <div className="px-4 py-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-900/60 flex items-center gap-3 text-indigo-900 dark:text-indigo-200 text-xs">
                    <ShieldAlert className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>
                      <strong>Super Admin</strong> is a protected system role with unrestricted access across all modules and workflows.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Wand2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Quick Fill Preset:</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'full_ops' as const, label: 'Full Operations' },
                        { id: 'qc_manager' as const, label: 'QC Manager' },
                        { id: 'inspector' as const, label: 'Floor Inspector' },
                        { id: 'viewer' as const, label: 'Read-Only Viewer' },
                      ].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyRolePreset(preset.id)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleApplyRolePreset('clear')}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                )}

                {/* Matrix Filter & Search Toolbar */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    {/* Module Search */}
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={roleMatrixSearch}
                        onChange={(e) => setRoleMatrixSearch(e.target.value)}
                        placeholder="Search modules (e.g. Inventory, MRM, Production)..."
                        className="w-full pl-8 pr-7 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      {roleMatrixSearch && (
                        <button
                          type="button"
                          onClick={() => setRoleMatrixSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Filter Mode Pills + Expand/Collapse */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                        {[
                          { id: 'all' as const, label: 'All Modules' },
                          { id: 'enabled' as const, label: 'Enabled Only' },
                          { id: 'workflow' as const, label: 'Manage / Sign-Off' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setRoleMatrixFilterMode(tab.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                              roleMatrixFilterMode === tab.id
                                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleAllAccordions(!allExpanded)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400" />
                        <span>{allExpanded ? 'Collapse All' : 'Expand All'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setRoleMatrixCategoryFilter('ALL')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors shrink-0 cursor-pointer border ${
                        roleMatrixCategoryFilter === 'ALL'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      All ({ALL_MODULE_IDS.length})
                    </button>
                    {ERP_MODULE_CATALOG.map((cat) => {
                      const activeInCat = cat.modules.filter(
                        (m) => getModuleAccessState(m.id, roleForm.permissions[m.id], isSuperAdminRole) !== 'off'
                      ).length;
                      const isSelected = roleMatrixCategoryFilter === cat.category;
                      return (
                        <button
                          key={cat.category}
                          type="button"
                          onClick={() => setRoleMatrixCategoryFilter(cat.category)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors shrink-0 cursor-pointer border inline-flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          <span>{CATEGORY_SHORT_LABELS[cat.category] || cat.category}</span>
                          <span
                            className={`text-[10px] tabular-nums px-1 rounded-full ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : activeInCat > 0
                                ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300'
                                : 'text-slate-400'
                            }`}
                          >
                            {activeInCat}/{cat.modules.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Smart Permissions Matrix Table */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto bg-white dark:bg-slate-900 shadow-2xs">
                  <table className="w-full min-w-[930px] text-left border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-slate-50 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <th className="py-3 px-4 min-w-[240px]">Module</th>
                        <th className="py-3 px-2.5 text-center min-w-[126px]">Quick Access</th>
                        {MATRIX_COLUMNS.map((col, idx) => {
                          const eligibleIds = visibleModuleIds.filter((id) => isActionSupportedForModule(id, col.key));
                          const checkedCount = eligibleIds.filter((id) =>
                            isSuperAdminRole ? true : Boolean(roleForm.permissions[id]?.[col.key])
                          ).length;
                          const allChecked = eligibleIds.length > 0 && checkedCount === eligibleIds.length;
                          const isFirstWorkflow = col.group === 'workflow' && MATRIX_COLUMNS[idx - 1]?.group === 'core';

                          return (
                            <th
                              key={col.key}
                              className={`py-2.5 px-2 text-center min-w-[66px] ${
                                isFirstWorkflow ? 'border-l border-slate-200 dark:border-slate-700' : ''
                              } ${col.headerTint || ''}`}
                            >
                              <button
                                type="button"
                                disabled={isSuperAdminRole || eligibleIds.length === 0}
                                onClick={() => handleToggleColumnForVisible(col.key)}
                                title={
                                  eligibleIds.length === 0
                                    ? `No visible modules support ${col.label}`
                                    : `${allChecked ? 'Uncheck' : 'Check'} ${col.label} for all ${eligibleIds.length} supported visible modules`
                                }
                                className="inline-flex flex-col items-center gap-0.5 group/col disabled:cursor-default cursor-pointer"
                              >
                                <span className="group-hover/col:text-indigo-600 dark:group-hover/col:text-indigo-400 transition-colors">
                                  {col.label}
                                </span>
                                <span className="text-[9px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                                  {eligibleIds.length > 0 ? `${checkedCount}/${eligibleIds.length}` : '—'}
                                </span>
                              </button>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                      {filteredMatrixCatalog.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="py-12 text-center text-slate-400 text-xs">
                            No modules match your current filter.{' '}
                            <button
                              type="button"
                              onClick={resetMatrixFilters}
                              className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                            >
                              Reset filters
                            </button>
                          </td>
                        </tr>
                      ) : (
                        filteredMatrixCatalog.map((group) => {
                          const isExpanded = expandedCategories[group.category] !== false;
                          const activeInGroup = group.modules.filter(
                            (m) => getModuleAccessState(m.id, roleForm.permissions[m.id], isSuperAdminRole) !== 'off'
                          ).length;

                          return (
                            <React.Fragment key={group.category}>
                              {/* Category Accordion Header Row */}
                              <tr
                                onClick={() => handleToggleCategoryAccordion(group.category)}
                                className="bg-slate-50/90 dark:bg-slate-800/50 hover:bg-slate-100/70 dark:hover:bg-slate-800/80 cursor-pointer select-none transition-colors border-t border-slate-200/80 dark:border-slate-800"
                              >
                                <td colSpan={11} className="py-2 px-4">
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                      {isExpanded ? (
                                        <ChevronDown className="w-4 h-4 text-slate-400" />
                                      ) : (
                                        <ChevronRight className="w-4 h-4 text-slate-400" />
                                      )}
                                      <span className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                                        {group.category}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700 tabular-nums">
                                        {activeInGroup}/{group.modules.length} active
                                      </span>
                                    </div>

                                    {!isSuperAdminRole && (
                                      <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex items-center gap-1 text-[10px] font-semibold"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => handleToggleCategoryLevel(group.modules, 'full')}
                                          className="px-2 py-0.5 rounded-md text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors cursor-pointer"
                                        >
                                          Full
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleToggleCategoryLevel(group.modules, 'view')}
                                          className="px-2 py-0.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                        >
                                          View Only
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleToggleCategoryLevel(group.modules, 'none')}
                                          className="px-2 py-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                        >
                                          Clear
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>

                              {/* Category Module Rows */}
                              {isExpanded &&
                                group.modules.map((mod) => {
                                  const IconComponent = MODULE_ICON_MAP[mod.id] || CheckSquare;
                                  const perm = roleForm.permissions[mod.id] || buildModulePermission(mod.id, 'none');
                                  const accessState = getModuleAccessState(mod.id, perm, isSuperAdminRole);
                                  const workflowMeta = MODULE_WORKFLOW_META[mod.id];
                                  const capabilityHint = getModuleCapabilityHint(mod.id);

                                  const wfBadgeStyles = {
                                    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
                                    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
                                    purple: 'bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
                                    amber: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
                                  };

                                  return (
                                    <tr
                                      key={mod.id}
                                      className={`transition-colors ${
                                        accessState === 'off'
                                          ? 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                                          : 'bg-indigo-50/15 dark:bg-indigo-950/10 hover:bg-indigo-50/35 dark:hover:bg-indigo-950/20'
                                      }`}
                                    >
                                      {/* Module Name + Icon + Workflow Tag */}
                                      <td className="py-2.5 px-4 pl-7">
                                        <div className="flex items-center gap-2.5">
                                          <div
                                            className={`p-1.5 rounded-lg shrink-0 ${
                                              accessState !== 'off'
                                                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                            }`}
                                          >
                                            <IconComponent className="w-3.5 h-3.5" />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span
                                                className={`font-semibold ${
                                                  accessState !== 'off'
                                                    ? 'text-slate-900 dark:text-white'
                                                    : 'text-slate-600 dark:text-slate-400'
                                                }`}
                                              >
                                                {mod.name}
                                              </span>
                                              {workflowMeta && (
                                                <span
                                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${wfBadgeStyles[workflowMeta.tone]}`}
                                                >
                                                  {workflowMeta.label}
                                                </span>
                                              )}
                                            </div>
                                            {capabilityHint && (
                                              <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                                {capabilityHint}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </td>

                                      {/* 1-Click Row Access Segmented Control */}
                                      <td className="py-2 px-2 text-center">
                                        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/80">
                                          {(['none', 'view', 'full'] as const).map((lvl) => {
                                            const isActive =
                                              (lvl === 'none' && accessState === 'off') ||
                                              (lvl === 'view' && accessState === 'view') ||
                                              (lvl === 'full' && accessState === 'full');
                                            const label = lvl === 'none' ? 'Off' : lvl === 'view' ? 'View' : 'Full';
                                            return (
                                              <button
                                                key={lvl}
                                                type="button"
                                                disabled={isSuperAdminRole}
                                                onClick={() => handleSetModuleLevel(mod.id, lvl)}
                                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                                                  isActive
                                                    ? lvl === 'full'
                                                      ? 'bg-indigo-600 text-white shadow-2xs'
                                                      : lvl === 'view'
                                                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 shadow-2xs'
                                                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                                }`}
                                              >
                                                {label}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </td>

                                      {/* Smart Per-Action Toggle Cells */}
                                      {MATRIX_COLUMNS.map((col, idx) => {
                                        const supported = isActionSupportedForModule(mod.id, col.key);
                                        const checked = isSuperAdminRole || Boolean(perm[col.key]);
                                        const isFirstWorkflow =
                                          col.group === 'workflow' && MATRIX_COLUMNS[idx - 1]?.group === 'core';

                                        return (
                                          <td
                                            key={col.key}
                                            className={`py-2 px-2 text-center ${
                                              isFirstWorkflow ? 'border-l border-slate-100 dark:border-slate-800' : ''
                                            }`}
                                          >
                                            {supported ? (
                                              <button
                                                type="button"
                                                role="checkbox"
                                                aria-checked={checked}
                                                aria-label={`${mod.name}: ${col.label}`}
                                                disabled={isSuperAdminRole}
                                                onClick={() => handlePermissionChange(mod.id, col.key, !checked)}
                                                title={getActionTooltip(mod.id, col)}
                                                className={`w-6 h-6 rounded-lg inline-flex items-center justify-center border transition-all cursor-pointer disabled:cursor-not-allowed ${
                                                  checked
                                                    ? `${col.activeBg} ${isSuperAdminRole ? 'opacity-65' : 'hover:brightness-110'}`
                                                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30'
                                                }`}
                                              >
                                                <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                                              </button>
                                            ) : (
                                              <span
                                                title={`Not applicable to ${mod.name}`}
                                                className="inline-flex items-center justify-center w-6 h-6 text-slate-300 dark:text-slate-700 select-none text-xs"
                                              >
                                                —
                                              </span>
                                            )}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Modal Sticky Footer */}
              <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-indigo-600 text-white">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                    Enabled
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center justify-center w-4 h-4 text-slate-300 dark:text-slate-600 font-bold">
                      —
                    </span>
                    Not applicable to module
                  </span>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setIsRoleModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveRole}
                    disabled={isSaving}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-md shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? 'Saving...' : 'Save Role & Permissions'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT USER                                                     */}
      {/* ========================================================================= */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg p-6 space-y-4 my-auto animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                {editingUser ? `Edit User & Credentials: ${editingUser.name}` : 'Add New User'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              {userFormError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{userFormError}</span>
                </div>
              )}

              {/* Profile Photo / Avatar URL with Live Preview */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center gap-3.5">
                <div className="relative w-14 h-14 rounded-full overflow-hidden bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-center text-lg shrink-0 border-2 border-indigo-200 dark:border-indigo-800 shadow-sm">
                  {userForm.avatarUrl ? (
                    <img
                      src={userForm.avatarUrl}
                      alt="Preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : null}
                  <span className="absolute inset-0 flex items-center justify-center -z-10 select-none">
                    {(userForm.name || userForm.username || 'U').charAt(0).toUpperCase()}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Profile Photo URL
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const randomAvatars = [
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
                          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face',
                          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=face',
                          'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face',
                          'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&h=150&fit=crop&crop=face',
                          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&h=150&fit=crop&crop=face',
                        ];
                        const pick = randomAvatars[Math.floor(Math.random() * randomAvatars.length)];
                        setUserForm({ ...userForm, avatarUrl: pick });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Random Photo
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="https://images.unsplash.com/photo-..."
                    value={userForm.avatarUrl}
                    onChange={(e) => setUserForm({ ...userForm, avatarUrl: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Username & Password */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. javed_qc"
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      {editingUser ? 'Password' : 'Password'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowModalPassword((prev) => !prev)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 cursor-pointer"
                    >
                      {showModalPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showModalPassword ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showModalPassword ? 'text' : 'password'}
                      placeholder={editingUser ? 'Leave blank to keep current password' : 'Set password'}
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                      className="w-full px-3 py-2 pr-9 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                      required={!editingUser}
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalPassword((prev) => !prev)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showModalPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Display Name & Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Full Display Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Javed Hossain"
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="user@garmentserp.com"
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
              </div>

              {/* Role & Department */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Assigned Role
                  </label>
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    disabled={editingUser?.id === 'usr_admin'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                  >
                    {/* Ensure Super Admin is always selectable by Super Admin */}
                    {!roles.some((r) => r.name === 'Super Admin' || r.id === 'super_admin') && (
                      <option value="Super Admin">Super Admin</option>
                    )}
                    {roles.map((r) => {
                      const s = summarizeRolePermissions(r);
                      return (
                        <option key={r.id} value={r.name}>
                          {r.name === 'Super Admin' || r.id === 'super_admin'
                            ? '👑 Super Admin (All Modules)'
                            : `${r.name} (${s.activeModules}/${s.totalModules} modules)`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Cutting / Quality"
                    value={userForm.department}
                    onChange={(e) => setUserForm({ ...userForm, department: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Super Admin Special Callout */}
              {(userForm.role === 'Super Admin' || userForm.role === 'ADMIN') && (
                <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-amber-900 dark:text-amber-200 text-xs animate-in fade-in">
                  <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="leading-relaxed text-[11px]">
                    <span className="font-bold">Super Administrator Account:</span> This user will have unrestricted permissions across all modules, security matrix policies, user management, and system settings.
                  </div>
                </div>
              )}

              {editingUser && editingUser.id !== 'usr_admin' && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="user-active-toggle"
                    checked={userForm.isActive}
                    onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-600 accent-indigo-600"
                  />
                  <label htmlFor="user-active-toggle" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    Account Active (uncheck to suspend login)
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingUser ? 'Update User & Password' : 'Save & Register User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
