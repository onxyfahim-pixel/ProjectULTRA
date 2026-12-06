import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SYSTEM_ROLES,
  resolveCanonicalRoleId,
  resolveRbacModuleId,
} from '../lib/auth/rbac-rules';
import { signToken, verifyTokenDetailed } from '../lib/auth/token-core';
import { hasModulePermissionForUser } from '../lib/auth/server-auth';
import { UserSession } from '../lib/types/erp';

test('resolveCanonicalRoleId maps aliases to canonical role IDs', () => {
  assert.equal(resolveCanonicalRoleId('Super Admin'), 'super_admin');
  assert.equal(resolveCanonicalRoleId('ADMIN'), 'super_admin');
  assert.equal(resolveCanonicalRoleId('QA_MANAGER'), 'qc_manager');
  assert.equal(resolveCanonicalRoleId('WAREHOUSE_INSPECTOR'), 'inspector');
  assert.equal(resolveCanonicalRoleId('Read Only'), 'viewer');
  assert.equal(resolveCanonicalRoleId('Buyer Representative'), 'buyer_rep');
});

test('resolveRbacModuleId maps persisted storage keys to Role Matrix module IDs', () => {
  assert.equal(resolveRbacModuleId('buyer_orders'), 'buyer_order');
  assert.equal(resolveRbacModuleId('ppm_meetings'), 'ppm_meeting');
  assert.equal(resolveRbacModuleId('inventory_receive_records'), 'inventory');
  assert.equal(resolveRbacModuleId('production_records'), 'production');
  assert.equal(resolveRbacModuleId('capa_records'), 'capa');
  assert.equal(resolveRbacModuleId('machine_master'), 'machine_maintenance');
});

test('Viewer role is strictly blocked from create, edit, delete, and startInspection', () => {
  const viewerUser: UserSession = {
    id: 'usr_viewer_test',
    name: 'Test Viewer',
    email: 'viewer@test.local',
    role: 'Viewer' as any,
    department: 'Reporting',
    isSuperAdmin: false,
  };

  assert.equal(hasModulePermissionForUser(viewerUser, 'buyer_order', 'view'), true);
  assert.equal(hasModulePermissionForUser(viewerUser, 'buyer_order', 'create'), false);
  assert.equal(hasModulePermissionForUser(viewerUser, 'buyer_order', 'edit'), false);
  assert.equal(hasModulePermissionForUser(viewerUser, 'buyer_order', 'delete'), false);
  assert.equal(hasModulePermissionForUser(viewerUser, 'buyer_order', 'startInspection'), false);
  assert.equal(hasModulePermissionForUser(viewerUser, 'inspections', 'startInspection'), false);
  assert.equal(hasModulePermissionForUser(viewerUser, 'settings', 'view'), false);
});

test('Inspector role can startInspection on buyer_order & inspections but cannot delete orders', () => {
  const inspectorUser: UserSession = {
    id: 'usr_insp_test',
    name: 'Test Inspector',
    email: 'inspector@test.local',
    role: 'Inspector' as any,
    department: 'Quality',
    isSuperAdmin: false,
  };

  assert.equal(hasModulePermissionForUser(inspectorUser, 'buyer_order', 'startInspection'), true);
  assert.equal(hasModulePermissionForUser(inspectorUser, 'inspections', 'startInspection'), true);
  assert.equal(hasModulePermissionForUser(inspectorUser, 'buyer_order', 'delete'), false);
});

test('Super Admin always has unrestricted permissions across all modules', () => {
  const adminUser: UserSession = {
    id: 'usr_admin_test',
    name: 'Test Super Admin',
    email: 'admin@test.local',
    role: 'Super Admin' as any,
    department: 'Management',
    isSuperAdmin: true,
  };

  assert.equal(hasModulePermissionForUser(adminUser, 'buyer_order', 'startInspection'), true);
  assert.equal(hasModulePermissionForUser(adminUser, 'buyer_order', 'delete'), true);
  assert.equal(hasModulePermissionForUser(adminUser, 'settings', 'edit'), true);
  assert.ok(DEFAULT_SYSTEM_ROLES.some((r) => r.id === 'super_admin'));
});

test('JWT signToken and verifyTokenDetailed round-trip and reject tampered tokens', () => {
  const user: UserSession = {
    id: 'usr_jwt_1',
    name: 'QA Lead',
    email: 'qalead@factory.local',
    username: 'qalead',
    role: 'QC Manager' as any,
    department: 'QMS',
    isSuperAdmin: false,
  };

  const { token, jti } = signToken(user);
  assert.ok(token.length > 20);
  assert.ok(jti.length > 10);

  const verified = verifyTokenDetailed(token);
  assert.ok(verified);
  assert.equal(verified.user.id, 'usr_jwt_1');
  assert.equal(verified.user.email, 'qalead@factory.local');
  assert.equal(verified.jti, jti);

  // Tampered token must fail verification
  const tampered = `${token.slice(0, -4)}xxxx`;
  assert.equal(verifyTokenDetailed(tampered), null);
});
