export interface ModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  export: boolean;
  approve?: boolean;
  review?: boolean;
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
      { id: 'ppm_meeting', name: 'PPM Meeting Management' },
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
      { id: 'meeting_minutes', name: 'Meeting Minutes' },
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
      { id: 'planning_ie', name: 'Planning & IE' },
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

export function createFullPermissions(): Record<string, ModulePermission> {
  const perms: Record<string, ModulePermission> = {};
  ALL_MODULE_IDS.forEach((id) => {
    perms[id] = {
      view: true,
      create: true,
      edit: true,
      delete: true,
      export: true,
      approve: true,
      review: true,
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
      approve: false,
      review: false,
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
    description: 'Can manage all QC data, reports, settings, approve inventory inward/issues, and review production records.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      ALL_MODULE_IDS.forEach((id) => {
        // Can view and export almost all operational modules
        p[id] = {
          view: true,
          create: true,
          edit: true,
          delete: id !== 'settings',
          export: true,
          approve: id === 'inventory' || id === 'incoming_qc' || id === 'inspections',
          review: id === 'production' || id === 'incoming_qc' || id === 'inspections' || id === 'audit',
        };
      });
      // Restrict critical system administration
      p['settings'] = { view: true, create: false, edit: false, delete: false, export: false, approve: false, review: false };
      return p;
    })(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'inspector',
    name: 'Inspector',
    description: 'Can view and create QC records.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      // Inspection and quality modules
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
        'planning_ie',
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
        p[id] = {
          view: true,
          create: id !== 'dashboard',
          edit: false,
          delete: false,
          export: true,
        };
      });
      return p;
    })(),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'planning_ie_manager',
    name: 'Planning & IE Manager',
    description: 'Can manage Master Production Schedules, Operation Bulletins, line capacity and IE analytics.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      const operational = [
        'dashboard',
        'planning_ie',
        'production',
        'buyer_order',
        'inventory',
        'kpi_management',
        'report_analysis',
        'quality_goals',
        'audit',
        'ppm_meeting',
      ];
      operational.forEach((id) => {
        p[id] = {
          view: true,
          create: true,
          edit: true,
          delete: id !== 'dashboard',
          export: true,
          approve: id === 'inventory' || id === 'planning_ie',
          review: id === 'production' || id === 'planning_ie',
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
        p[id] = {
          view: true,
          create: false,
          edit: false,
          delete: false,
          export: true,
          approve: id === 'ppm_meeting' || id === 'inspections',
          review: id === 'ppm_meeting' || id === 'inspections',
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
    description: 'Read-only access to dashboards and reports.',
    isSystemRole: false,
    permissions: (() => {
      const p = createEmptyPermissions();
      // Read only on dashboard and reports
      ALL_MODULE_IDS.forEach((id) => {
        p[id] = {
          view: id !== 'settings',
          create: false,
          edit: false,
          delete: false,
          export: id === 'dashboard' || id === 'report_analysis',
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
  productionhead: 'planning_ie_manager',
  productionmanager: 'planning_ie_manager',
  planningmanager: 'planning_ie_manager',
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
