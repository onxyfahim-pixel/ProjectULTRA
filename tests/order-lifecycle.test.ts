import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isFinalInspectionRecord,
  orderMatchesInspectionRecord,
  isOrderFinalAuditPassedOrShipped,
  applyFinalAuditPassToOrder,
  collectPoNumbersFromPpm,
  isOrderPpmGatePassed,
  filterEligibleOrdersForPpm,
} from '../lib/utils/order-lifecycle-utils';
import { BuyerOrder, PpmMeetingItem } from '../lib/types/modules';
import { InspectionRecord } from '../lib/types/erp';
import {
  parsePastedSpreadsheetText,
  autoMapColumns,
  buildValidatedBulkRows,
  convertBulkRowToBuyerOrder,
} from '../components/modules/buyer-order/bulk-po-import-utils';

const sampleOrder: BuyerOrder = {
  id: 'bo_test_1',
  orderNumber: 'PO-TEST-1001',
  buyerName: 'H&M',
  styleNumber: 'ST-500',
  garmentType: 'T-Shirt',
  orderQuantity: 5000,
  deliveryDate: '2026-12-30',
  status: 'IN_PRODUCTION',
  season: 'SS27',
  merchandiser: 'Test Merch',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
} as unknown as BuyerOrder;

test('Final Inspection pass transitions Buyer Order to FINAL_AUDIT_PASS and excludes from active entry', () => {
  const finalPassInsp: InspectionRecord = {
    id: 'insp_1',
    orderNumber: 'PO-TEST-1001',
    inspectionType: 'FINAL',
    stage: 'FINISHING_PACKING',
    result: 'PASS',
    status: 'PASSED',
    lotQuantity: 5000,
    sampleSize: 200,
    majorDefects: 2,
    minorDefects: 5,
    criticalDefects: 0,
    inspectorName: 'Inspector A',
    inspectionDate: '2026-12-05',
  } as unknown as InspectionRecord;

  assert.equal(isFinalInspectionRecord(finalPassInsp), true);
  assert.equal(orderMatchesInspectionRecord(sampleOrder, finalPassInsp), true);
  assert.equal(isOrderFinalAuditPassedOrShipped(sampleOrder, [finalPassInsp]), true);

  const updated = applyFinalAuditPassToOrder(sampleOrder, finalPassInsp);
  assert.equal(updated.status, 'FINAL_AUDIT_PASS');
});

test('Combined PPM Gate Pass matches all included POs and filters them out of new PPM eligibility', () => {
  const order2: BuyerOrder = {
    ...sampleOrder,
    id: 'bo_test_2',
    orderNumber: 'PO-TEST-1002',
  };
  const order3: BuyerOrder = {
    ...sampleOrder,
    id: 'bo_test_3',
    orderNumber: 'PO-TEST-1003',
  };

  const passedCombinedPpm: PpmMeetingItem = {
    id: 'ppm_1',
    ppmCode: 'PPM-2026-001',
    poNumber: 'PO-TEST-1001',
    poNumbers: ['PO-TEST-1001', 'PO-TEST-1002'],
    isCombinedPpm: true,
    combinedOrders: [
      { orderId: 'bo_test_1', poNumber: 'PO-TEST-1001', styleNumber: 'ST-500', buyerName: 'H&M', orderQuantity: 5000 },
      { orderId: 'bo_test_2', poNumber: 'PO-TEST-1002', styleNumber: 'ST-500', buyerName: 'H&M', orderQuantity: 5000 },
    ],
    buyerName: 'H&M',
    styleNumber: 'ST-500',
    meetingDate: '2026-12-04',
    status: 'PASSED',
    gatePassStatus: 'PASSED',
  } as unknown as PpmMeetingItem;

  const pos = collectPoNumbersFromPpm(passedCombinedPpm);
  assert.deepEqual(pos.sort(), ['PO-TEST-1001', 'PO-TEST-1002']);

  assert.equal(isOrderPpmGatePassed(sampleOrder, [passedCombinedPpm]), true);
  assert.equal(isOrderPpmGatePassed(order2, [passedCombinedPpm]), true);
  assert.equal(isOrderPpmGatePassed(order3, [passedCombinedPpm]), false);

  const eligible = filterEligibleOrdersForPpm([sampleOrder, order2, order3], {
    meetings: [passedCombinedPpm],
  });
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].orderNumber, 'PO-TEST-1003');
});

test('Bulk PO import parses pasted Excel TSV with size breakdown, flags duplicates/errors, and builds WIP-ready BuyerOrder', () => {
  const tsv = [
    'PO#\tBuyer\tStyle No\tDescription\tFOB\tEx-Factory\tColor\tS\tM\tL\tXL',
    'PO-NEW-9001\tH&M\tSTY-HM-901\tCotton Tee\t$5.25\t2027-08-10\tNavy\t1000\t2000\t1500\t500',
    'PO-TEST-1001\tH&M\tSTY-HM-902\tDuplicate PO\t6.00\t15/08/2027\tBlack\t500\t500\t500\t500',
    '\tH&M\tSTY-HM-903\tMissing PO Row\t4.50\t2027-09-01\tWhite\t100\t100\t100\t100',
  ].join('\n');

  const sheet = parsePastedSpreadsheetText(tsv);
  assert.equal(sheet.rows.length, 3);

  const mapping = autoMapColumns(sheet.headers);
  assert.equal(mapping.orderNumber, 0);
  assert.equal(mapping.buyerName, 1);
  assert.equal(mapping.styleNumber, 2);
  assert.equal(mapping.shipDate, 5);

  const validated = buildValidatedBulkRows(
    sheet.headers,
    sheet.rows,
    mapping,
    [sampleOrder],
    [],
    'Test Merch'
  );

  // Row 1: Valid, qty auto-summed from S/M/L/XL = 5000
  assert.equal(validated[0].validationStatus, 'VALID');
  assert.equal(validated[0].orderQuantity, 5000);
  assert.equal(validated[0].fobPrice, 5.25);
  assert.equal(validated[0].sizeQuantities.length, 4);

  // Row 2: Duplicate of existing PO-TEST-1001, DD/MM/YYYY normalized cleanly
  assert.equal(validated[1].validationStatus, 'DUPLICATE');
  assert.equal(validated[1].shipDate, '2027-08-15');
  assert.equal(validated[1].orderQuantity, 2000);

  // Row 3: Missing PO# => ERROR
  assert.equal(validated[2].validationStatus, 'ERROR');
  assert.equal(validated[2].included, false);

  const built = convertBulkRowToBuyerOrder(validated[0], [], 'Test Merch', 0);
  assert.equal(built.orderNumber, 'PO-NEW-9001');
  assert.equal(built.orderQuantity, 5000);
  assert.ok(built.wipRecord, 'Expected 9-stage WIP record to be initialized');
  assert.equal(built.colorSizeBreakdown?.[0]?.totalQuantity, 5000);
});
