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
import { isSafeWebhookUrl } from '../lib/notifications/webhook-url';
import {
  normalizeWhatsAppPhone,
  parseWhatsAppRecipients,
  shouldDispatchWhatsAppSeverity,
  formatWhatsAppAlertText,
  buildMetaCloudPayload,
  sanitizeNotificationConfigForNonAdmin,
} from '../lib/notifications/whatsapp-provider';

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
  assert.equal(cfg.whatsappEnabled, false);
  assert.equal(cfg.whatsappRecipients, '');
  assert.equal(cfg.whatsappMetaAccessToken, '');
  assert.equal(cfg.whatsappCallmebotApiKey, '');
  assert.equal(cfg.whatsappTwilioAuthToken, '');
});

test('WhatsApp helpers normalize E.164 phones, filter severity, build Meta payloads, and mask non-admin secrets', () => {
  assert.equal(normalizeWhatsAppPhone('+880 1712-345678'), '8801712345678');
  assert.equal(normalizeWhatsAppPhone('whatsapp:+1 (415) 523-8886'), '14155238886');
  assert.equal(normalizeWhatsAppPhone('123'), null);

  const parsed = parseWhatsAppRecipients('+8801712345678, 8801712345678\n+8801811223344; badnum');
  assert.deepEqual(parsed.valid, ['8801712345678', '8801811223344']);
  assert.deepEqual(parsed.invalid, ['badnum']);

  assert.equal(shouldDispatchWhatsAppSeverity('urgent', 'urgent_only'), true);
  assert.equal(shouldDispatchWhatsAppSeverity('warning', 'urgent_only'), false);
  assert.equal(shouldDispatchWhatsAppSeverity('warning', 'warning_and_urgent'), true);
  assert.equal(shouldDispatchWhatsAppSeverity('info', 'warning_and_urgent'), false);
  assert.equal(shouldDispatchWhatsAppSeverity('info', 'all'), true);

  const formatted = formatWhatsAppAlertText({
    title: 'DHU Spike Line 4',
    message: '4.6% DHU detected',
    module: 'production',
    severity: 'urgent',
    companyName: 'Valiant Ltd',
  });
  assert.ok(formatted.includes('🚨 *[URGENT] [PRODUCTION]*'));
  assert.ok(formatted.includes('*DHU Spike Line 4*'));
  assert.ok(formatted.includes('_Valiant Ltd — Garments ERP_'));

  const metaTpl = buildMetaCloudPayload(
    '8801712345678',
    { title: 'AQL Fail', message: 'Rejected', module: 'inspections', severity: 'urgent' },
    {
      provider: 'meta_cloud',
      recipients: '8801712345678',
      metaMessageMode: 'template',
      metaTemplateName: 'erp_alert',
      metaTemplateLanguage: 'en_US',
      metaTemplateIncludeParams: true,
    }
  );
  assert.equal(metaTpl.type, 'template');
  assert.equal(metaTpl.template.name, 'erp_alert');
  assert.equal(metaTpl.template.components[0].parameters.length, 3);

  const sanitized = sanitizeNotificationConfigForNonAdmin({
    whatsappEnabled: true,
    whatsappSeverityFilter: 'urgent_only',
    whatsappMetaAccessToken: 'EAAG_SECRET',
    whatsappTwilioAuthToken: 'TWILIO_SECRET',
    whatsappCallmebotApiKey: '123456',
    whatsappRecipients: '8801712345678',
  });
  assert.equal(sanitized.whatsappEnabled, true);
  assert.equal(sanitized.whatsappMetaAccessToken, '');
  assert.equal(sanitized.whatsappTwilioAuthToken, '');
  assert.equal(sanitized.whatsappCallmebotApiKey, '');
  assert.equal(sanitized.whatsappRecipients, '');
});

test('isSafeWebhookUrl blocks private/loopback/internal URLs and allows public Slack/Teams webhooks', () => {
  for (const blocked of [
    'http://localhost:3000/hook',
    'http://127.0.0.1:8080/hook',
    'http://10.0.0.5/hook',
    'http://192.168.1.10/hook',
    'http://172.16.0.1/hook',
    'http://172.31.255.1/hook',
    'http://169.254.169.254/latest/meta-data',
    'http://100.64.0.1/hook',
    'http://printer.local/hook',
    'http://service.internal/hook',
    'http://[::1]:3000/hook',
    'http://[fc00::1]/hook',
    'http://[fe80::1]/hook',
    'ftp://hooks.slack.com/services/A/B/C',
  ]) {
    assert.equal(isSafeWebhookUrl(blocked), false, `Expected blocked: ${blocked}`);
  }

  for (const allowed of [
    'https://hooks.slack.com/services/ABC/DEF/GHI',
    'https://discord.com/api/webhooks/123/token',
    'https://172.32.0.1/webhook',
  ]) {
    assert.equal(isSafeWebhookUrl(allowed), true, `Expected allowed: ${allowed}`);
  }
});

test('runAutomatedScan detects real shipDate, nextDueDate/deviceName, and rollCount/status fields cleanly', () => {
  const store = new Map<string, string>();
  const origWin = (globalThis as any).window;
  const origLs = (globalThis as any).localStorage;
  const origFetch = (globalThis as any).fetch;

  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };
  (globalThis as any).window = {
    dispatchEvent: () => true,
  };
  (globalThis as any).fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true }) });

  try {
    const inFiveDays = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    const fired = NotificationService.runAutomatedScan({
      buyerOrders: [
        { id: 'ord-1', orderNumber: 'PO-2026-99', buyerName: 'Zara', styleNumber: 'STY-99', shipDate: inFiveDays, status: 'SEWING' },
      ],
      inventory: [
        { id: 'inv-1', sku: 'FAB-LOW', fabricType: 'Single Jersey', quantityMeters: 80, rollCount: 1, unit: 'meters', status: 'LOW_STOCK' },
      ],
      calibrations: [
        { id: 'cal-1', deviceTag: 'CAL-09', deviceName: 'Digital GSM Balance', nextDueDate: yesterday },
      ],
    });

    assert.equal(fired, 3);
    const items = NotificationService.getNotifications();
    assert.equal(items.some((n) => n.alertTypeId === 'nearby_crd_order' && n.title.includes('PO-2026-99')), true);
    assert.equal(items.some((n) => n.alertTypeId === 'low_stock_warning' && n.title.includes('Single Jersey')), true);
    assert.equal(items.some((n) => n.alertTypeId === 'calibration_overdue' && n.title.includes('Digital GSM Balance')), true);

    // Re-running same day deduplicates cleanly
    const secondRun = NotificationService.runAutomatedScan({
      buyerOrders: [
        { id: 'ord-1', orderNumber: 'PO-2026-99', buyerName: 'Zara', styleNumber: 'STY-99', shipDate: inFiveDays, status: 'SEWING' },
      ],
      inventory: [
        { id: 'inv-1', sku: 'FAB-LOW', fabricType: 'Single Jersey', quantityMeters: 80, rollCount: 1, unit: 'meters', status: 'LOW_STOCK' },
      ],
      calibrations: [
        { id: 'cal-1', deviceTag: 'CAL-09', deviceName: 'Digital GSM Balance', nextDueDate: yesterday },
      ],
    });
    assert.equal(secondRun, 0);
  } finally {
    if (origWin === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = origWin;
    if (origLs === undefined) delete (globalThis as any).localStorage;
    else (globalThis as any).localStorage = origLs;
    if (origFetch === undefined) delete (globalThis as any).fetch;
    else (globalThis as any).fetch = origFetch;
  }
});
