import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeStyleKey,
  upsertStyleMasterFromOrder,
  mergeOrderWithStyleMaster,
  groupOrdersByStyle,
  findStyleMasterForOrder,
} from '../components/modules/buyer-order/style-master-utils';
import { BuyerOrder, StyleMasterRecord } from '../lib/types/modules';

function makeOrder(overrides: Partial<BuyerOrder> = {}): BuyerOrder {
  return {
    id: overrides.id || 'ord-1',
    orderNumber: overrides.orderNumber || 'PO-ZARA-01',
    buyerName: overrides.buyerName || 'Inditex / Zara',
    brand: overrides.brand || 'Zara Man',
    styleNumber: overrides.styleNumber || 'STY-ZR-CHN-04',
    styleDescription: overrides.styleDescription || 'Relaxed Fit Chino',
    season: overrides.season || 'SS27',
    orderQuantity: overrides.orderQuantity ?? 5000,
    fobPrice: overrides.fobPrice ?? 6.5,
    currency: 'USD',
    shipDate: overrides.shipDate || '2027-06-15',
    cuttingStartDate: overrides.cuttingStartDate || '2027-05-01',
    status: overrides.status || 'PLANNED',
    qualityStandard: 'AQL 2.5',
    attachments: overrides.attachments || [],
    ...overrides,
  };
}

test('normalizeStyleKey normalizes whitespace/casing and isolates different buyers with same style code', () => {
  assert.equal(normalizeStyleKey('  Inditex / Zara ', ' STY-ZR-04 '), 'inditex / zara::sty-zr-04');
  assert.notEqual(
    normalizeStyleKey('Zara', 'STY-100'),
    normalizeStyleKey('H&M', 'STY-100')
  );
});

test('upsertStyleMasterFromOrder merges shared docs without duplicates and links across child POs', () => {
  const po1 = makeOrder({
    id: 'ord-1',
    orderNumber: 'PO-EU-01',
    productImage: 'https://example.com/chino.jpg',
    attachments: [
      { id: 'att-tp', category: 'TECHNICAL_SPEC', fileName: 'TechPack_Rev1.pdf', uploadedAt: '2026-12-16' },
      { id: 'att-ms', category: 'MEASUREMENT_SPEC', fileName: 'MeasureSheet.xlsx', uploadedAt: '2026-12-16' },
    ],
  });

  let styles: StyleMasterRecord[] = [];
  styles = upsertStyleMasterFromOrder(styles, po1, 'Merchandiser A');
  assert.equal(styles.length, 1);
  assert.equal(styles[0].attachments.length, 2);

  // Second PO with same tech pack filename + 1 new test record
  const po2 = makeOrder({
    id: 'ord-2',
    orderNumber: 'PO-US-02',
    attachments: [
      { id: 'att-tp-dup', category: 'TECHNICAL_SPEC', fileName: 'techpack_rev1.pdf', uploadedAt: '2026-12-16' },
      { id: 'att-lab', category: 'TEST_RECORD', fileName: 'WashFastness.pdf', uploadedAt: '2026-12-16' },
    ],
  });

  styles = upsertStyleMasterFromOrder(styles, po2, 'Merchandiser B');
  assert.equal(styles.length, 1);
  assert.equal(styles[0].attachments.length, 3);
  assert.equal(findStyleMasterForOrder(styles, po2)?.styleNumber, 'STY-ZR-CHN-04');
});

test('mergeOrderWithStyleMaster inherits shared photo and separates shared vs PO-specific attachments', () => {
  const master: StyleMasterRecord = {
    id: 'inditex / zara::sty-zr-chn-04',
    styleNumber: 'STY-ZR-CHN-04',
    buyerName: 'Inditex / Zara',
    styleDescription: 'Relaxed Fit Chino',
    productImage: 'https://example.com/shared-style.jpg',
    attachments: [
      { id: 'att-tp', category: 'TECHNICAL_SPEC', fileName: 'TechPack_Rev2.pdf', uploadedAt: '2026-12-16' },
    ],
    updatedAt: '2026-12-16T00:00:00Z',
  };

  const childPo = makeOrder({
    id: 'ord-us',
    orderNumber: 'PO-US-02',
    productImage: undefined,
    attachments: [
      { id: 'att-po-sheet', category: 'ETC', fileName: 'PO-US-02_PackingSheet.pdf', uploadedAt: '2026-12-16' },
    ],
  });

  const merged = mergeOrderWithStyleMaster(childPo, master);
  assert.equal(merged.effectiveProductImage, 'https://example.com/shared-style.jpg');
  assert.equal(merged.sharedAttachments.length, 1);
  assert.equal(merged.poOnlyAttachments.length, 1);
  assert.equal(merged.allAttachments.length, 2);
});

test('groupOrdersByStyle rolls up multi-PO totals, FOB value, and earliest CRD cleanly', () => {
  const orders = [
    makeOrder({ id: 'o1', orderNumber: 'PO-UK', orderQuantity: 4000, fobPrice: 7.0, shipDate: '2027-06-30' }),
    makeOrder({ id: 'o2', orderNumber: 'PO-EU', orderQuantity: 6000, fobPrice: 6.5, shipDate: '2027-06-10' }),
    makeOrder({
      id: 'o3',
      orderNumber: 'PO-HM-01',
      buyerName: 'H&M',
      styleNumber: 'STY-HM-POLO',
      orderQuantity: 3000,
      fobPrice: 5.0,
      shipDate: '2027-07-01',
    }),
  ];

  const groups = groupOrdersByStyle(orders, []);
  assert.equal(groups.length, 2);
  // Group with 2 POs sorts first
  assert.equal(groups[0].styleMaster.styleNumber, 'STY-ZR-CHN-04');
  assert.equal(groups[0].poCount, 2);
  assert.equal(groups[0].totalOrderQty, 10000);
  assert.equal(groups[0].totalFobValueUsd, 4000 * 7.0 + 6000 * 6.5);
  assert.equal(groups[0].earliestShipDate, '2027-06-10');
  assert.equal(groups[0].orders[0].orderNumber, 'PO-EU');
});
