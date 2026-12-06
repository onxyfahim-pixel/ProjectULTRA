import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildFullDemoDataset } from '../lib/db/demo-seed-bundle';
import { getIntervalMinutes, localBackupScheduler } from '../lib/db/local-backup-scheduler';
import { sanitizePreviewHtml } from '../lib/utils/html-sanitize';
import {
  buildFastCsvContent,
  guardLargePdfExport,
  guardLargeExcelExport,
  MAX_SAFE_PDF_ROWS,
  MAX_SAFE_HTML_EXCEL_ROWS,
} from '../lib/utils/large-export-guard';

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

test('large-export-guard builds 15,000-row Fast CSV quickly, strips base64 blobs, and enforces PDF/Excel limits', () => {
  const hugeDataset = Array.from({ length: 15000 }, (_, i) => ({
    id: `rec-${i + 1}`,
    orderNumber: `PO-${10000 + i}`,
    buyerName: i % 2 === 0 ? 'H&M, Global' : 'Zara',
    quantity: 1000 + i,
    photoUrl: 'data:image/jpeg;base64,' + 'A'.repeat(400),
  }));

  const t0 = Date.now();
  const csv = buildFastCsvContent(hugeDataset);
  const elapsedMs = Date.now() - t0;

  assert.ok(csv.startsWith('\uFEFF'), 'Must include UTF-8 BOM for Microsoft Excel');
  assert.ok(!csv.includes('A'.repeat(100)), 'Must strip inline base64 image payloads from CSV');
  assert.ok(csv.includes('"H&M, Global"'), 'Must RFC-4180 quote commas properly');
  assert.ok(elapsedMs < 3000, `15,000-row CSV should build fast (took ${elapsedMs}ms)`);

  const pdfSafe = guardLargePdfExport(hugeDataset, 'Buyer Orders', 'buyer_orders');
  assert.equal(pdfSafe.length, MAX_SAFE_PDF_ROWS);

  const excelRedirected = guardLargeExcelExport(hugeDataset, 'Buyer Orders', 'buyer_orders');
  assert.equal(excelRedirected, true);

  const smallExcel = guardLargeExcelExport(hugeDataset.slice(0, MAX_SAFE_HTML_EXCEL_ROWS), 'Buyer Orders', 'buyer_orders');
  assert.equal(smallExcel, false);
});
