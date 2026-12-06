import { RoleDefinition, DEFAULT_SYSTEM_ROLES, ALL_MODULE_IDS, resolveCanonicalRoleId } from './rbac-rules';
import { erpStore } from '../db/store';

export { resolveCanonicalRoleId };

const ROLES_MODULE_KEY = 'erp_roles_matrix';

export class RoleStorageManager {
  // Get all roles from store or seed with defaults
  public static getRoles(): RoleDefinition[] {
    const stored = erpStore.getModuleData<RoleDefinition[]>(ROLES_MODULE_KEY, []);
    if (!stored || !Array.isArray(stored) || stored.length === 0) {
      erpStore.saveModuleData(ROLES_MODULE_KEY, DEFAULT_SYSTEM_ROLES);
      return [...DEFAULT_SYSTEM_ROLES];
    }

    let needsSave = false;

    // Ensure Super Admin always exists
    const hasAdmin = stored.some((r) => r.id === 'super_admin' || r.isSystemRole);
    if (!hasAdmin) {
      stored.unshift(DEFAULT_SYSTEM_ROLES[0]);
      needsSave = true;
    }

    // Ensure all modules in ALL_MODULE_IDS are registered in super_admin
    const adminRole = stored.find((r) => r.id === 'super_admin');
    if (adminRole) {
      if (!adminRole.permissions) adminRole.permissions = {};
      ALL_MODULE_IDS.forEach((modId) => {
        if (!adminRole.permissions[modId]) {
          adminRole.permissions[modId] = {
            view: true,
            create: true,
            edit: true,
            delete: true,
            export: true,
            approve: true,
            review: true,
            startInspection: true,
          };
          needsSave = true;
        } else if (adminRole.permissions[modId].startInspection !== true) {
          adminRole.permissions[modId].startInspection = true;
          needsSave = true;
        }
      });
    }

    // Ensure default system roles exist and have newly added modules from DEFAULT_SYSTEM_ROLES
    DEFAULT_SYSTEM_ROLES.forEach((defRole) => {
      const existing = stored.find((r) => r.id === defRole.id);
      if (existing) {
        if (!existing.permissions) existing.permissions = {};
        Object.keys(defRole.permissions).forEach((modId) => {
          if (existing.permissions[modId] === undefined) {
            existing.permissions[modId] = { ...defRole.permissions[modId] };
            needsSave = true;
          } else if (existing.permissions[modId].startInspection === undefined) {
            existing.permissions[modId].startInspection = Boolean(defRole.permissions[modId].startInspection);
            needsSave = true;
          }
        });
      } else {
        stored.push({
          ...defRole,
          permissions: { ...defRole.permissions },
        });
        needsSave = true;
      }
    });

    if (needsSave) {
      erpStore.saveModuleData(ROLES_MODULE_KEY, stored);
    }

    return stored;
  }

  // Find a role by ID, normalized name, or legacy alias
  public static findRole(idOrName: string): RoleDefinition | undefined {
    const roles = this.getRoles();
    const rawLower = (idOrName || '').trim().toLowerCase();
    const clean = rawLower.replace(/[\s_-]+/g, '');
    const canonical = resolveCanonicalRoleId(idOrName).toLowerCase();
    return roles.find(
      (r) =>
        r.id.toLowerCase() === rawLower ||
        r.name.toLowerCase() === rawLower ||
        r.id.toLowerCase() === canonical ||
        r.id.toLowerCase().replace(/[\s_-]+/g, '') === clean ||
        r.name.toLowerCase().replace(/[\s_-]+/g, '') === clean
    );
  }

  // Save or update a role
  public static saveRole(role: RoleDefinition): { success: boolean; role?: RoleDefinition; error?: string } {
    if (!role.name || !role.name.trim()) {
      return { success: false, error: 'Role name is required.' };
    }

    const roles = this.getRoles();
    const existingIndex = roles.findIndex((r) => r.id === role.id);

    const now = new Date().toISOString();
    let updatedRole: RoleDefinition;

    if (existingIndex >= 0) {
      // If updating super_admin, keep system role flags
      if (roles[existingIndex].id === 'super_admin') {
        updatedRole = {
          ...roles[existingIndex],
          description: role.description || roles[existingIndex].description,
          updatedAt: now,
        };
      } else {
        updatedRole = {
          ...roles[existingIndex],
          ...role,
          updatedAt: now,
        };
      }
      roles[existingIndex] = updatedRole;
    } else {
      // Create new role
      const roleId = role.id || `role_${role.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
      updatedRole = {
        ...role,
        id: roleId,
        isSystemRole: false,
        createdAt: now,
        updatedAt: now,
      };
      roles.push(updatedRole);
    }

    erpStore.saveModuleData(ROLES_MODULE_KEY, roles);
    return { success: true, role: updatedRole };
  }

  // Delete a role (cannot delete system roles)
  public static deleteRole(roleId: string): { success: boolean; error?: string } {
    if (roleId === 'super_admin') {
      return { success: false, error: 'The Super Admin role cannot be deleted.' };
    }

    const roles = this.getRoles();
    const target = roles.find((r) => r.id === roleId);

    if (!target) {
      return { success: false, error: 'Role not found.' };
    }

    if (target.isSystemRole) {
      return { success: false, error: 'System roles cannot be deleted.' };
    }

    const filtered = roles.filter((r) => r.id !== roleId);
    erpStore.saveModuleData(ROLES_MODULE_KEY, filtered);
    return { success: true };
  }

  private static readonly MODULE_KEY_ALIASES: Record<string, string> = {
    buyer_order: 'buyer_orders',
    buyer_orders: 'buyer_orders',
    inventory: 'inventory',
    inspections: 'inspections',
    qms: 'inspections',
    production: 'production',
    cutting: 'cutting',
    sewing: 'sewing',
    finishing: 'finishing',
    packing: 'packing',
    shipment: 'shipment',
    maintenance: 'machine_maintenance',
    machine_maintenance: 'machine_maintenance',
    sub_supplier: 'sub_suppliers',
    sub_suppliers: 'sub_suppliers',
    capa: 'capa',
    audits: 'audits',
    settings: 'settings',
  };

  public static resolveModuleKey(rawKey: string): string {
    if (!rawKey) return '';
    const normalized = rawKey.trim().toLowerCase().replace(/[\s-]+/g, '_');
    return this.MODULE_KEY_ALIASES[normalized] || normalized;
  }

  // Check if a role has permission for a specific module action
  public static hasPermission(
    roleIdOrName: string,
    moduleKey: string,
    action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review'
  ): boolean {
    if (
      roleIdOrName === 'ADMIN' ||
      roleIdOrName === 'super_admin' ||
      roleIdOrName === 'Super Admin'
    ) {
      return true;
    }

    const role = this.findRole(roleIdOrName);
    if (!role) {
      return false;
    }

    if (role.isSystemRole || role.id === 'super_admin') {
      return true;
    }

    const resolvedKey = this.resolveModuleKey(moduleKey);
    const modPerm = role.permissions?.[resolvedKey] || role.permissions?.[moduleKey];
    if (!modPerm) {
      return false;
    }

    if (action === 'approve' || action === 'review') {
      return Boolean((modPerm as any)[action] ?? modPerm.edit);
    }

    return Boolean(modPerm[action]);
  }
}
