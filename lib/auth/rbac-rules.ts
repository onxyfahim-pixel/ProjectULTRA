export interface ModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  export: boolean;
  manage?: boolean;
  approve?: boolean;
  review?: boolean;
  startInspection?: boolean;
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  isSystemRole?: boolean;
  permissions: Record<string, ModulePermission>;
  createdAt?: string;
  updatedAt?: string;
}

export interface ModuleCategoryGroup {
  category: string;
  modules: Array<{
    id: string;
    name: string;
    icon?: string;
  }>;
}

export const ERP_MODULE_CATALOG: ModuleCategoryGroup[] = [
  {
    category: 'Core Operations',
    modules: [
      { id: 'dashboard', name: 'Dashboard' },
    ],
  },
  {
    category: 'Supply & Orders',
    modules: [
      { id: 'buyer_order', name: 'Orders & Buyers' },
      { id: 'sub_supplier', name: 'Sub Suppliers' },
      { id: 'inventory', name: 'Stock & Inventory' },
      { id: 'customer_complaint', name: 'Customer Complain' },
    ],
  },
  {
    category: 'Quality & Inspection',
    modules: [
      { id: 'ppm_meeting', name: 'Pre-Production Meeting (PPM)' },
      { id: 'incoming_qc', name: 'Incoming QC' },
      { id: 'production', name: 'Production Quality' },
      { id: 'inspections', name: 'Inspections' },
      { id: 'defects_library', name: 'Defects Library' },
      { id: 'testing', name: 'Lab Testing' },
      { id: 'calibration', name: 'Calibration' },
      { id: 'audit', name: 'Quality Audits' },
      { id: 'capa', name: 'CAPA' },
      { id: 'root_cause', name: 'Root Cause Analysis' },
    ],
  },
  {
    category: 'Compliance & Standards',
    modules: [
      { id: 'risk_assessment', name: 'Risk Assessment' },
      { id: 'traceability', name: 'Traceability Audit' },
      { id: 'certificate', name: 'Factory Certificates' },
      { id: 'document_control', name: 'Controlled Documents' },
      { id: 'sop_management', name: 'SOP Management' },
      { id: 'quality_manual', name: 'Quality Manual' },
      { id: 'procedure', name: 'Procedures Manual' },
      { id: 'process_flow', name: 'Process Flows' },
    ],
  },
  {
    category: 'Organization & Factory',
    modules: [
      { id: 'organogram', name: 'Organogram' },
      { id: 'job_description', name: 'Job Descriptions' },
      { id: 'training', name: 'Training & Exams' },
      { id: 'meeting_minutes', name: 'MRM' },
      { id: 'events', name: 'Factory Events' },
      { id: 'communication', name: 'Communication Portal' },
      { id: 'texpedia', name: 'Texpedia' },
      { id: 'machine_maintenance', name: 'Machine Maintenance Management' },
    ],
  },
  {
    category: 'Executive & Analytics',
    modules: [
      { id: 'kpi_management', name: 'KPI Management' },
      { id: 'quality_goals', name: 'Quality Goals' },
      { id: 'report_analysis', name: 'Reports & Analysis' },
    ],
  },
  {
    category: 'System Administration',
    modules: [
      { id: 'settings', name: 'Settings & Backup' },
    ],
  },
];

export const ALL_MODULE_IDS = ERP_MODULE_CATALOG.flatMap((g) => g.modules.map((m) => m.id));

export type RbacPermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'export'
  | 'manage'
  | 'approve'
  | 'review'
  | 'startInspection';

export const STANDARD_CRUD_ACTIONS: RbacPermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'export',
];

/**
 * Canonical per-module supported RBAC actions grounded strictly in the features
 * each module actually implements. Actions omitted here are not applicable to
 * the module and should not be shown as selectable toggles in the Role Matrix.
 */
export const MODULE_SUPPORTED_ACTIONS: Record<string, RbacPermissionAction[]> = {
  // Core Operations
  dashboard: ['view'],

  // Supply & Orders
  buyer_order: ['view', 'create', 'edit', 'delete', 'export', 'startInspection'],
  sub_supplier: STANDARD_CRUD_ACTIONS,
  inventory: ['view', 'create', 'edit', 'delete', 'export', 'approve'],
  customer_complaint: STANDARD_CRUD_ACTIONS,

  // Quality & Inspection
  ppm_meeting: STANDARD_CRUD_ACTIONS,
  incoming_qc: STANDARD_CRUD_ACTIONS,
  production: ['view', 'create', 'edit', 'delete', 'export', 'manage', 'review', 'approve'],
  inspections: ['view', 'create', 'edit', 'delete', 'export', 'startInspection'],
  defects_library: STANDARD_CRUD_ACTIONS,
  testing: STANDARD_CRUD_ACTIONS,
  calibration: STANDARD_CRUD_ACTIONS,
  audit: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
  capa: STANDARD_CRUD_ACTIONS,
  root_cause: STANDARD_CRUD_ACTIONS,

  // Compliance & Standards
  risk_assessment: STANDARD_CRUD_ACTIONS,
  traceability: STANDARD_CRUD_ACTIONS,
  certificate: STANDARD_CRUD_ACTIONS,
  document_control: STANDARD_CRUD_ACTIONS,
  sop_management: STANDARD_CRUD_ACTIONS,
  quality_manual: STANDARD_CRUD_ACTIONS,
  procedure: STANDARD_CRUD_ACTIONS,
  process_flow: STANDARD_CRUD_ACTIONS,

  // Organization & Factory
  organogram: STANDARD_CRUD_ACTIONS,
  job_description: STANDARD_CRUD_ACTIONS,
  training: ['view', 'create', 'edit', 'delete', 'export', 'review', 'approve'],
  meeting_minutes: STANDARD_CRUD_ACTIONS,
  events: STANDARD_CRUD_ACTIONS,
  communication: ['view', 'create', 'edit', 'delete', 'export', 'review', 'approve'],
  texpedia: ['view', 'create', 'edit', 'delete', 'export', 'review', 'approve'],
  machine_maintenance: STANDARD_CRUD_ACTIONS,

  // Executive & Analytics
  kpi_management: STANDARD_CRUD_ACTIONS,
  quality_goals: STANDARD_CRUD_ACTIONS,
  report_analysis: ['view', 'export'],

  // System Administration
  settings: ['view', 'edit'],
};

export interface ModuleWorkflowBadgeMeta {
  label: string;
  tone: 'indigo' | 'emerald' | 'purple' | 'amber';
  manageTooltip?: string;
  reviewTooltip?: string;
  approveTooltip?: string;
  startInspectionTooltip?: string;
}

export const MODULE_WORKFLOW_META: Record<string, ModuleWorkflowBadgeMeta> = {
  buyer_order: {
    label: 'Start Inspection',
    tone: 'indigo',
    startInspectionTooltip: 'Authorize starting Final / Inline AQL Inspections directly from Buyer Orders',
  },
  inspections: {
    label: 'Start Inspection',
    tone: 'indigo',
    startInspectionTooltip: 'Authorize initiating new Final / Inline AQL Inspections',
  },
  inventory: {
    label: 'GRN & SIV Approval',
    tone: 'emerald',
    approveTooltip: 'Authorize Inventory Receive (GRN) and Material Issue (SIV) stock approvals',
  },
  production: {
    label: 'Management & Sign-Off',
    tone: 'purple',
    manageTooltip: 'Access Production Management tab (Units, Floors, Sections, Lines & Floor Defect Masters)',
    reviewTooltip: 'Review and sign off daily production & floor quality records',
    approveTooltip: 'Approve and finalize daily production & quality sign-offs',
  },
  audit: {
    label: 'Audit Management',
    tone: 'amber',
    manageTooltip: 'Access Audit Management tab (Audit Types, Question Banks & Marking Systems)',
  },
  communication: {
    label: 'Notice Sign-Off',
    tone: 'purple',
    reviewTooltip: 'Review factory notices and formal communication acknowledgements',
    approveTooltip: 'Approve and sign off official factory notices',
  },
  texpedia: {
    label: 'Verify & Pin',
    tone: 'amber',
    reviewTooltip: 'Verify technical posts and accept best answers on Texpedia',
    approveTooltip: 'Verify, pin featured posts, and accept technical answers on Texpedia',
  },
  training: {
    label: 'Eval Sign-Off',
    tone: 'purple',
    reviewTooltip: 'Review employee training evaluations and exam results',
    approveTooltip: 'Approve employee training evaluations and competency sign-offs',
  },
};

export function getSupportedActionsForModule(moduleId: string): RbacPermissionAction[] {
  return MODULE_SUPPORTED_ACTIONS[moduleId] || STANDARD_CRUD_ACTIONS;
}

export function isActionSupportedForModule(moduleId: string, action: RbacPermissionAction): boolean {
  return getSupportedActionsForModule(moduleId).includes(action);
}

export function buildModulePermission(
  moduleId: string,
  level: 'none' | 'view' | 'operator' | 'full'
): ModulePermission {
  const supported = new Set(getSupportedActionsForModule(moduleId));
  if (level === 'none') {
    return {
      view: false,
      create: false,
      edit: false,
      delete: false,
      export: false,
      manage: false,
      approve: false,
      review: false,
      startInspection: false,
    };
  }
  if (level === 'view') {
    return {
      view: supported.has('view'),
      create: false,
      edit: false,
      delete: false,
      export: false,
      manage: false,
      approve: false,
      review: false,
      startInspection: false,
    };
  }
  if (level === 'operator') {
    return {
      view: supported.has('view'),
      create: supported.has('create'),
      edit: supported.has('edit'),
      delete: false,
      export: supported.has('export'),
      manage: false,
      approve: false,
      review: false,
      startInspection: supported.has('startInspection'),
    };
  }
  // 'full' — only enables actions actually supported by this module
  return {
    view: supported.has('view'),
    create: supported.has('create'),
    edit: supported.has('edit'),
    delete: supported.has('delete'),
    export: supported.has('export'),
    manage: supported.has('manage'),
    approve: supported.has('approve'),
    review: supported.has('review'),
    startInspection: supported.has('startInspection'),
  };
}

export function sanitizePermissionsForCatalog(
  permissions: Record<string, ModulePermission>,
  isSystemRole = false
): Record<string, ModulePermission> {
  if (isSystemRole) return createFullPermissions();
  const next: Record<string, ModulePermission> = {};
  ALL_MODULE_IDS.forEach((modId) => {
    const raw = permissions[modId];
    const supported = new Set(getSupportedActionsForModule(modId));
    const hasNonView =
      (supported.has('create') && Boolean(raw?.create)) ||
      (supported.has('edit') && Boolean(raw?.edit)) ||
      (supported.has('delete') && Boolean(raw?.delete)) ||
      (supported.has('export') && Boolean(raw?.export)) ||
      (supported.has('manage') && Boolean(raw?.manage)) ||
      (supported.has('approve') && Boolean(raw?.approve)) ||
      (supported.has('review') && Boolean(raw?.review)) ||
      (supported.has('startInspection') && Boolean(raw?.startInspection));

    next[modId] = {
      view: supported.has('view') && (Boolean(raw?.view) || hasNonView),
      create: supported.has('create') && Boolean(raw?.create),
      edit: supported.has('edit') && Boolean(raw?.edit),
      delete: supported.has('delete') && Boolean(raw?.delete),
      export: supported.has('export') && Boolean(raw?.export),
      manage: supported.has('manage') && Boolean(raw?.manage),
      approve: supported.has('approve') && Boolean(raw?.approve),
      review: supported.has('review') && Boolean(raw?.review),
      startInspection: supported.has('startInspection') && Boolean(raw?.startInspection),
    };
  });
  return next;
}

export function createFullPermissions(): Record<string, ModulePermission> {
  const perms: Record<string, ModulePermission> = {};
  ALL_MODULE_IDS.forEach((id) => {
    perms[id] = {
      view: true,
      create: true,
      edit: true,
      delete: true,
      export: true,
      manage: true,
      approve: true,
      review: true,
      startInspection: true,
    };
  });
  return perms;
}

export function createEmptyPermissions(): Record<string, ModulePermission> {
  const perms: Record<string, ModulePermission> = {};
  ALL_MODULE_IDS.forEach((id) => {
    perms[id] = {
      view: false,
      create: false,
      edit: false,
      delete: false,
      export: false,
      manage: false,
      approve: false,
      review: false,
      startInspection: false,
    };
  });
  return perms;
}

export const DEFAULT_SYSTEM_ROLES: RoleDefinition[] = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    description: 'Unrestricted access. Can do anything without restrictions.',
    isSystemRole: true,
    permissions: createFullPermissions(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'qc_manager',
    name: 'QC Manager',
    description: 'Can manage all QC data, reports, approve inventory inward/issues, and review production records.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      ALL_MODULE_IDS.forEach((id) => {
        if (id === 'settings') {
          p[id] = buildModulePermission(id, 'view');
        } else {
          p[id] = buildModulePermission(id, 'full');
        }
      });
      return p;
    })(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'inspector',
    name: 'Inspector',
    description: 'Can view and create QC records, export reports, and start Buyer Order / AQL inspections.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      const allowed = [
        'dashboard',
        'incoming_qc',
        'production',
        'inspections',
        'defects_library',
        'testing',
        'calibration',
        'buyer_order',
        'inventory',
        'audit',
        'report_analysis',
        'capa',
        'customer_complaint',
        'sub_supplier',
        'risk_assessment',
        'ppm_meeting',
        'machine_maintenance',
      ];
      allowed.forEach((id) => {
        const supported = new Set(getSupportedActionsForModule(id));
        p[id] = {
          view: true,
          create: supported.has('create'),
          edit: false,
          delete: false,
          export: supported.has('export'),
          approve: false,
          review: false,
          startInspection: supported.has('startInspection'),
        };
      });
      return p;
    })(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'buyer_rep',
    name: 'Buyer Representative',
    description: 'External Buyer Portal access scoped to assigned buyer orders, AQL inspections, PPM sign-offs, lab testing, traceability, and compliance certificates.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      const buyerModules = [
        'dashboard',
        'buyer_order',
        'ppm_meeting',
        'inspections',
        'testing',
        'traceability',
        'certificate',
        'report_analysis',
        'customer_complaint',
      ];
      buyerModules.forEach((id) => {
        const supported = new Set(getSupportedActionsForModule(id));
        p[id] = {
          view: true,
          create: false,
          edit: false,
          delete: false,
          export: supported.has('export'),
          approve: false,
          review: false,
          startInspection: false,
        };
      });
      return p;
    })(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'viewer',
    name: 'Viewer',
    description: 'Read-only access to operational modules, dashboards, and reports.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      ALL_MODULE_IDS.forEach((id) => {
        if (id === 'settings') return;
        const supported = new Set(getSupportedActionsForModule(id));
        p[id] = {
          view: true,
          create: false,
          edit: false,
          delete: false,
          export: id === 'report_analysis' && supported.has('export'),
          approve: false,
          review: false,
          startInspection: false,
        };
      });
      return p;
    })(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

const ROLE_ID_ALIASES: Record<string, string> = {
  admin: 'super_admin',
  superadmin: 'super_admin',
  super_admin: 'super_admin',
  qamanager: 'qc_manager',
  qcmanager: 'qc_manager',
  qualitymanager: 'qc_manager',
  warehouseinspector: 'inspector',
  qcinspector: 'inspector',
  productionhead: 'qc_manager',
  productionmanager: 'qc_manager',
  operator: 'viewer',
  readonly: 'viewer',
  buyerrep: 'buyer_rep',
  buyerrepresentative: 'buyer_rep',
  buyer: 'buyer_rep',
};

/**
 * Resolves a role ID, display name, or legacy alias to its canonical role ID.
 */
export function resolveCanonicalRoleId(idOrName: string): string {
  const clean = (idOrName || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  return ROLE_ID_ALIASES[clean] || idOrName;
}

/**
 * Maps persisted module storage keys (from /api/modules/[key]) to their canonical RBAC module ID
 * in ERP_MODULE_CATALOG so server-side API authorization enforces the live Role Matrix.
 */
export const MODULE_STORAGE_KEY_TO_RBAC_ID: Record<string, string> = {
  buyer_orders: 'buyer_order',
  erp_buyers_list: 'buyer_order',
  style_master: 'buyer_order',
  sub_suppliers: 'sub_supplier',
  customer_complaints: 'customer_complaint',
  inventory_receive_records: 'inventory',
  inventory_issue_records: 'inventory',
  incoming_qc_lots: 'incoming_qc',
  production_floors: 'production',
  production_units: 'production',
  production_sections: 'production',
  production_lines: 'production',
  production_defects: 'production',
  production_records: 'production',
  ppm_meetings: 'ppm_meeting',
  defects_library: 'defects_library',
  testing_records: 'testing',
  calibration_devices: 'calibration',
  kpi_metrics: 'kpi_management',
  quality_goals: 'quality_goals',
  audit_records: 'audit',
  audit_types: 'audit',
  audit_questions: 'audit',
  capa_records: 'capa',
  root_cause_cases: 'root_cause',
  risk_assessment: 'risk_assessment',
  traceability_records: 'traceability',
  factory_certificates: 'certificate',
  controlled_documents: 'document_control',
  sop_library: 'sop_management',
  quality_manual_chapters: 'quality_manual',
  procedure_library: 'procedure',
  process_flow_library: 'process_flow',
  organogram_nodes: 'organogram',
  job_descriptions: 'job_description',
  training_courses: 'training',
  training_exams: 'training',
  training_evaluations: 'training',
  training_annual_schedule: 'training',
  meeting_minutes: 'meeting_minutes',
  factory_events: 'events',
  communication_notices: 'communication',
  texpedia_posts: 'texpedia',
  machine_master: 'machine_maintenance',
  preventive_maintenance: 'machine_maintenance',
  breakdown_repairs: 'machine_maintenance',
};

export function resolveRbacModuleId(storageKey: string): string {
  return MODULE_STORAGE_KEY_TO_RBAC_ID[storageKey] || storageKey;
}
