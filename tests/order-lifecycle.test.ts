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
