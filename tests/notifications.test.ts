import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NotificationService,
  buildDefaultNotificationConfig,
  formatRelativeTimestamp,
  isWithinQuietHours,
  isNotificationReadForUser,
  ErpNotificationItem,
} from '../lib/notifications/notification-service';

test('formatRelativeTimestamp formats ISO timestamps accurately and preserves legacy strings', () => {
  const now = Date.parse('2026-12-13T16:00:00.000Z');
  assert.equal(formatRelativeTimestamp('2026-12-13T15:59:30.000Z', now), 'Just now');
  assert.equal(formatRelativeTimestamp('2026-12-13T15:52:00.000Z', now), '8m ago');
  assert.equal(formatRelativeTimestamp('2026-12-13T13:00:00.000Z', now), '3h ago');
  assert.equal(formatRelativeTimestamp('2026-12-12T10:00:00.000Z', now), 'Yesterday');
  assert.equal(formatRelativeTimestamp('2026-12-10T10:00:00.000Z', now), '3d ago');
  assert.equal(formatRelativeTimestamp('Legacy Label', now), 'Legacy Label');
});

test('isWithinQuietHours supports both daytime and overnight quiet windows', () => {
  const cfg = buildDefaultNotificationConfig();
  cfg.quietHoursEnabled = true;
  cfg.quietHoursStart = '22:00';
  cfg.quietHoursEnd = '06:00';

  assert.equal(isWithinQuietHours(cfg, new Date(2026, 11, 13, 23, 30)), true);
  assert.equal(isWithinQuietHours(cfg, new Date(2026, 11, 13, 5, 15)), true);
  assert.equal(isWithinQuietHours(cfg, new Date(2026, 11, 13, 14, 0)), false);

  cfg.quietHoursStart = '13:00';
  cfg.quietHoursEnd = '15:00';
  assert.equal(isWithinQuietHours(cfg, new Date(2026, 11, 13, 13, 45)), true);
  assert.equal(isWithinQuietHours(cfg, new Date(2026, 11, 13, 16, 0)), false);

  cfg.quietHoursEnabled = false;
  assert.equal(isWithinQuietHours(cfg, new Date(2026, 11, 13, 13, 45)), false);
});

test('NotificationService.filterForUser enforces inAppEnabled, per-user dismissedBy, readBy, and RBAC', () => {
  const cfg = buildDefaultNotificationConfig();
  const sample: ErpNotificationItem[] = [
    {
      id: 'n1',
      alertTypeId: 'aql_critical_failure',
      title: 'AQL Failed',
      message: 'FRI failed',
      module: 'inspections',
      severity: 'urgent',
      createdAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
      read: false,
      readBy: ['u-manager'],
      dismissedBy: ['u-dismissed'],
    },
  ];

  const canAll = () => true;
  const canNone = () => false;

  // Per-user read check
  assert.equal(isNotificationReadForUser(sample[0], 'u-manager'), true);
  assert.equal(isNotificationReadForUser(sample[0], 'u-inspector'), false);

  // Dismissed user does not see alert; other permitted user still sees it
  assert.equal(
    NotificationService.filterForUser(sample, { id: 'u-dismissed', role: 'Inspector' }, canAll, cfg).length,
    0
  );
  assert.equal(
    NotificationService.filterForUser(sample, { id: 'u-inspector', role: 'Inspector' }, canAll, cfg).length,
    1
  );

  // RBAC module gate blocks user without view permission
  assert.equal(
    NotificationService.filterForUser(sample, { id: 'u-inspector', role: 'Inspector' }, canNone, cfg).length,
    0
  );

  // Turning off inAppEnabled hides all alerts
  const mutedCfg = { ...cfg, inAppEnabled: false };
  assert.equal(
    NotificationService.filterForUser(sample, { id: 'u-admin', role: 'Super Admin', isSuperAdmin: true }, canAll, mutedCfg).length,
    0
  );
});

test('buildDefaultNotificationConfig has clean empty external endpoints (no fake placeholders)', () => {
  const cfg = buildDefaultNotificationConfig();
  assert.equal(cfg.webhookUrl, '');
  assert.equal(cfg.emailRecipients, '');
  assert.equal(cfg.smtpHost, '');
  assert.equal(cfg.webhookEnabled, false);
  assert.equal(cfg.emailEnabled, false);
});
