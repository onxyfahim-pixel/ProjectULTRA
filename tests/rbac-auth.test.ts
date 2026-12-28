import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SYSTEM_ROLES,
  resolveCanonicalRoleId,
  resolveRbacModuleId,
  getSupportedActionsForModule,
  isActionSupportedForModule,
  buildModulePermission,
  sanitizePermissionsForCatalog,
} from '../lib/auth/rbac-rules';
import { signToken, verifyTokenDetailed } from '../lib/auth/token-core';
import { hasModulePermissionForUser, scopeRecordsForBuyerRep, extractClientIp } from '../lib/auth/server-auth';
import {
  filterLiveEventForUser,
  checkModuleReadAccess,
  checkModuleWriteAccess,
  buildSafeAttachmentResponseHeaders,
  validateAttachmentUploadPayload,
} from '../lib/auth/live-event-guard';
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

test('per-module supported actions only expose capabilities each module implements', () => {
  // Dashboard is view-only
  assert.deepEqual(getSupportedActionsForModule('dashboard'), ['view']);
  assert.equal(isActionSupportedForModule('dashboard', 'delete'), false);
  assert.equal(isActionSupportedForModule('dashboard', 'approve'), false);

  // Reports & Analysis supports view + export only
  assert.deepEqual(getSupportedActionsForModule('report_analysis'), ['view', 'export']);

  // Settings supports view + edit only
  assert.deepEqual(getSupportedActionsForModule('settings'), ['view', 'edit']);

  // Standard CRUD modules do not expose review/approve/startInspection
  assert.equal(isActionSupportedForModule('defects_library', 'review'), false);
  assert.equal(isActionSupportedForModule('defects_library', 'approve'), false);
  assert.equal(isActionSupportedForModule('defects_library', 'startInspection'), false);
  assert.equal(isActionSupportedForModule('capa', 'approve'), false);

  // Workflow-enabled modules expose only their real workflow capabilities
  assert.equal(isActionSupportedForModule('inventory', 'approve'), true);
  assert.equal(isActionSupportedForModule('inventory', 'review'), false);
  assert.equal(isActionSupportedForModule('inventory', 'manage'), false);
  assert.equal(isActionSupportedForModule('production', 'manage'), true);
  assert.equal(isActionSupportedForModule('production', 'review'), true);
  assert.equal(isActionSupportedForModule('production', 'approve'), true);
  assert.equal(isActionSupportedForModule('audit', 'manage'), true);
  assert.equal(isActionSupportedForModule('audit', 'approve'), false);
  assert.equal(isActionSupportedForModule('buyer_order', 'startInspection'), true);
  assert.equal(isActionSupportedForModule('buyer_order', 'approve'), false);
  assert.equal(isActionSupportedForModule('defects_library', 'manage'), false);

  // buildModulePermission('full') and sanitizePermissionsForCatalog never enable unsupported actions
  const fullDashboard = buildModulePermission('dashboard', 'full');
  assert.equal(fullDashboard.view, true);
  assert.equal(fullDashboard.delete, false);
  assert.equal(fullDashboard.approve, false);

  const sanitized = sanitizePermissionsForCatalog({
    defects_library: {
      view: true,
      create: true,
      edit: true,
      delete: true,
      export: true,
      review: true,
      approve: true,
      startInspection: true,
    },
  });
  assert.equal(sanitized.defects_library.review, false);
  assert.equal(sanitized.defects_library.approve, false);
  assert.equal(sanitized.defects_library.startInspection, false);
  assert.equal(sanitized.defects_library.edit, true);
});

test('scopeRecordsForBuyerRep isolates external Buyer Rep data server-side', () => {
  const buyerRep: UserSession = {
    id: 'usr_buyer_hm',
    name: 'Henrik QA',
    email: 'henrik@hm.com',
    role: 'Buyer Representative' as any,
    department: 'Buyer Portal',
    assignedBuyer: 'H&M',
    isSuperAdmin: false,
  };
  const adminUser: UserSession = {
    id: 'usr_admin',
    name: 'Admin',
    email: 'admin@factory.local',
    role: 'Super Admin' as any,
    department: 'QMS',
    isSuperAdmin: true,
  };

  const sampleOrders = [
    { id: '1', buyerName: 'H&M Group' },
    { id: '2', buyerName: 'Inditex / Zara' },
    { id: '3', buyerName: 'PVH Corp' },
  ];

  const scoped = scopeRecordsForBuyerRep(buyerRep, sampleOrders);
  assert.equal(scoped.length, 1);
  assert.equal(scoped[0].id, '1');

  // Super Admin sees all records unrestricted
  assert.equal(scopeRecordsForBuyerRep(adminUser, sampleOrders).length, 3);
});

test('filterLiveEventForUser blocks restricted secrets, masks notification tokens, and isolates Buyer Rep streams', () => {
  const buyerRep: UserSession = {
    id: 'usr_buyer_hm_live',
    name: 'Henrik QA',
    email: 'henrik@hm.com',
    role: 'Buyer Representative' as any,
    department: 'Buyer Portal',
    assignedBuyer: 'H&M',
    isSuperAdmin: false,
  };
  const adminUser: UserSession = {
    id: 'usr_admin_live',
    name: 'Admin',
    email: 'admin@factory.local',
    role: 'Super Admin' as any,
    department: 'QMS',
    isSuperAdmin: true,
  };

  // 1. Restricted admin keys must NEVER leak over live streams to non-admins
  assert.equal(
    filterLiveEventForUser(
      { type: 'MODULE_DATA_UPDATED', moduleKey: 'erp_users_list', data: [{ password: 'hash' }] } as any,
      buyerRep
    ),
    null
  );
  assert.equal(
    filterLiveEventForUser(
      { type: 'MODULE_DATA_UPDATED', moduleKey: 'erp_totp_root_secret', data: { secret: 'BASE32SECRET' } } as any,
      buyerRep
    ),
    null
  );
  assert.ok(
    filterLiveEventForUser(
      { type: 'MODULE_DATA_UPDATED', moduleKey: 'erp_users_list', data: [] } as any,
      adminUser
    )
  );

  // 2. Notification config secrets must be masked for non-admins on live broadcasts
  const notifBroadcast = filterLiveEventForUser(
    {
      type: 'MODULE_DATA_UPDATED',
      moduleKey: 'notification_config',
      data: {
        inAppEnabled: true,
        whatsappMetaAccessToken: 'EAA_SUPER_SECRET_META_TOKEN',
        webhookUrl: 'https://hooks.slack.com/services/SECRET',
        smtpPass: 'SMTP_SECRET_PASS',
      },
    } as any,
    buyerRep
  ) as any;
  assert.ok(notifBroadcast);
  assert.equal(notifBroadcast.data.whatsappMetaAccessToken, '');
  assert.equal(notifBroadcast.data.webhookUrl, '');
  assert.equal(notifBroadcast.data.smtpPass, '');
  assert.equal(notifBroadcast.data.inAppEnabled, true);

  // 3. Cross-buyer orders must be stripped from Buyer Representative live broadcasts
  assert.equal(
    filterLiveEventForUser(
      { type: 'BUYER_ORDER_UPSERTED', order: { id: 'o-zara', buyerName: 'Inditex / Zara' } } as any,
      buyerRep
    ),
    null
  );
  assert.ok(
    filterLiveEventForUser(
      { type: 'BUYER_ORDER_UPSERTED', order: { id: 'o-hm', buyerName: 'H&M Group' } } as any,
      buyerRep
    )
  );

  // 4. Write access checks block Buyer Representative from modifying buyer_orders
  assert.equal(checkModuleWriteAccess(buyerRep, 'buyer_orders', ['create', 'edit']).allowed, false);
  assert.equal(checkModuleReadAccess(buyerRep, 'erp_users_list').allowed, false);
});

test('buildSafeAttachmentResponseHeaders prevents inline SVG/HTML stored XSS and enforces 20MB upload cap', () => {
  // SVG and HTML must be forced to attachment download with nosniff + sandbox CSP even when inline is requested
  const svgHeaders = buildSafeAttachmentResponseHeaders('image/svg+xml', 'malicious.svg', 'inline');
  assert.ok(svgHeaders['Content-Disposition'].startsWith('attachment;'));
  assert.equal(svgHeaders['Content-Type'], 'application/octet-stream');
  assert.equal(svgHeaders['X-Content-Type-Options'], 'nosniff');
  assert.ok(svgHeaders['Content-Security-Policy'].includes('sandbox'));

  const htmlHeaders = buildSafeAttachmentResponseHeaders('text/html', 'exploit.html', 'inline');
  assert.ok(htmlHeaders['Content-Disposition'].startsWith('attachment;'));

  // Safe raster images and PDFs are permitted inline with nosniff + sandbox CSP
  const pngHeaders = buildSafeAttachmentResponseHeaders('image/png', 'techpack.png', 'inline');
  assert.ok(pngHeaders['Content-Disposition'].startsWith('inline;'));
  assert.equal(pngHeaders['Content-Type'], 'image/png');

  // Upload size validation rejects >20 MB payloads
  const smallCheck = validateAttachmentUploadPayload('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(smallCheck.valid, true);

  // Simulate >20 MB base64 string (~28 MB characters => ~21 MB decoded)
  const hugePayload = 'data:application/pdf;base64,' + 'A'.repeat(28 * 1024 * 1024);
  const hugeCheck = validateAttachmentUploadPayload(hugePayload);
  assert.equal(hugeCheck.valid, false);
});

test('extractClientIp ignores spoofed X-Forwarded-For on untrusted direct LAN hosting', () => {
  const fakeReq = {
    headers: {
      get(name: string) {
        if (name.toLowerCase() === 'x-forwarded-for') return '127.0.0.1';
        if (name.toLowerCase() === 'x-erp-verified-socket-ip') return '192.168.0.55';
        return null;
      },
    },
  } as any;
  assert.equal(extractClientIp(fakeReq), '192.168.0.55');
});
