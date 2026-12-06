import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildFullDemoDataset } from '../lib/db/demo-seed-bundle';
import { getIntervalMinutes, localBackupScheduler } from '../lib/db/local-backup-scheduler';
import { sanitizePreviewHtml } from '../lib/utils/html-sanitize';

test('buildFullDemoDataset loads curated demo snapshot with zero secrets and returns independent clones', () => {
  const demoA = buildFullDemoDataset();
  const demoB = buildFullDemoDataset();

  assert.ok(demoA.buyerOrders.length > 0, 'Demo dataset should contain buyer orders');
  assert.ok(demoA.productionRecords.length > 0, 'Demo dataset should contain production records');
  assert.equal(demoA.modulesData.erp_totp_root_secret, undefined, 'Must not contain TOTP secrets');
  assert.equal(demoA.modulesData.erp_active_sessions, undefined, 'Must not contain active sessions');

  // Mutating demoA must not mutate demoB (records are fully editable/deletable)
  demoA.buyerOrders.pop();
  assert.equal(demoA.buyerOrders.length, demoB.buyerOrders.length - 1);
});

test('getIntervalMinutes resolves presets and clamps custom intervals safely', () => {
  assert.equal(getIntervalMinutes('every_5m', 30), 5);
  assert.equal(getIntervalMinutes('every_15m', 30), 15);
  assert.equal(getIntervalMinutes('hourly', 30), 60);
  assert.equal(getIntervalMinutes('daily', 30), 1440);
  assert.equal(getIntervalMinutes('custom', 45), 45);
  assert.equal(getIntervalMinutes('custom', 0), 30);
  assert.equal(getIntervalMinutes('custom', 999999), 10080);
});

test('localBackupScheduler.validateDirectory verifies writable temp folder cleanly', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-backup-test-'));
  try {
    const result = localBackupScheduler.validateDirectory(tempDir);
    assert.equal(result.valid, true);
    assert.equal(result.writable, true);
    assert.equal(result.resolvedPath, path.resolve(tempDir));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('sanitizePreviewHtml strips scripts, event handlers, and javascript URIs while keeping safe markup', () => {
  const dirty = `<div style="color:#000"><b>Factory</b><script>alert(1)</script><img src="logo.png" onerror="alert(2)" /><a href="javascript:evil()">x</a></div>`;
  const clean = sanitizePreviewHtml(dirty);
  assert.ok(clean.includes('<b>Factory</b>'));
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('onerror'));
  assert.ok(!clean.includes('javascript:'));
});
