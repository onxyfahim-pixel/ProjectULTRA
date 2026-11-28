import { BuyerOrder } from '@/lib/types/modules';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import {
  OrderDeliveryHealth,
  OrderStageType,
  OrderStatusReportRecord,
} from './order-status-report-types';

const ORDER_REPORT_STORAGE_KEY = 'erp_order_status_reports_v1';

function computeDaysToShip(shipDate?: string): number | null {
  if (!shipDate) return null;
  const parsed = Date.parse(shipDate);
  if (Number.isNaN(parsed)) return null;
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  return Math.ceil((parsed - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
}

function resolveDeliveryHealth(
  stageStatus: OrderStageType,
  shippedQty: number,
  orderQty: number,
  daysToShip: number | null
): OrderDeliveryHealth {
  if (stageStatus === 'SHIPPED' || (orderQty > 0 && shippedQty >= orderQty)) {
    return 'SHIPPED';
  }
  if (daysToShip !== null && daysToShip < 0) return 'OVERDUE';
  if (daysToShip !== null && daysToShip <= 7) return 'DUE_SOON';
  return 'ON_TRACK';
}

function readStoredBuyerOrders(): BuyerOrder[] {
  if (typeof window === 'undefined') return [];
  if (localStorage.getItem('erp_zero_state') === 'true') return [];
  try {
    const raw =
      localStorage.getItem('erp_buyer_orders_v1') ||
      localStorage.getItem('erp_buyer_orders');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return [];
}

/**
 * Synchronize Order Status Report directly from live Buyer Orders module records
 */
export function syncOrderStatusReports(sourceOrders?: BuyerOrder[]): OrderStatusReportRecord[] {
  if (typeof window === 'undefined') return [];

  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      localStorage.setItem(ORDER_REPORT_STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    const buyerOrders = Array.isArray(sourceOrders) ? sourceOrders : readStoredBuyerOrders();

    const rows: OrderStatusReportRecord[] = buyerOrders.map((bo, idx) => {
      const wip = bo.wipRecord;
      const stages = bo.productionTracking?.stages || [];
      const findStageQty = (stageName: OrderStageType) =>
        Number(stages.find((s) => s.stage === stageName)?.actualPcs) || 0;

      const orderQty = Number(bo.orderQuantity) || 0;
      const fobPrice = Number(bo.fobPrice) || 0;
      const orderValue = Number((orderQty * fobPrice).toFixed(2));

      const cuttingPlanned = Number(wip?.cuttingPlanned) || Math.round(orderQty * 1.01);
      const cuttingActual = Number(wip?.cuttingActual) || findStageQty('CUTTING');
      const sewingInput = Number(wip?.sewingInput) || orderQty;
      const sewingComplete = Number(wip?.sewingComplete) || findStageQty('SEWING');
      const washApplicable = Boolean(wip?.washApplicable);
      const washSent = Number(wip?.washSent) || 0;
      const washReceived = Number(wip?.washReceived) || 0;
      const finishingQty = Number(wip?.finishingQuantity) || 0;
      const packedQty = Number(wip?.packedQuantity) || findStageQty('PACKING');
      const inspectedQty =
        Number(wip?.inspectionCompletedQuantity) || findStageQty('READY_AUDIT');
      const shippedQty = Number(wip?.shippedQuantity) || findStageQty('SHIPPED');
      const balanceToShip = Math.max(0, orderQty - shippedQty);

      const stageStatus: OrderStageType =
        (bo.productionTracking?.currentStage as OrderStageType) ||
        (bo.status as OrderStageType) ||
        'PLANNED';

      const leadQty = Math.max(
        shippedQty,
        inspectedQty,
        packedQty,
        finishingQty,
        sewingComplete,
        cuttingActual
      );
      const computedProgress =
        orderQty > 0 ? Math.min(100, Math.round((leadQty / orderQty) * 100)) : 0;
      const progressPercent =
        Number(bo.productionTracking?.overallProgressPercent) || computedProgress;

      const bomItems = Array.isArray(bo.bomItems) ? bo.bomItems : [];
      const bomTotalItems = bomItems.length;
      const bomReceivedItems = bomItems.filter(
        (b) => b.status === 'RECEIVED' || (Number(b.receivedQty) || 0) >= (Number(b.totalRequired) || 1)
      ).length;
      const bomProgressPercent =
        bomTotalItems > 0
          ? Math.round(
              (bomItems.reduce((sum, b) => {
                const req = Number(b.totalRequired) || 0;
                const rec = Number(b.receivedQty) || 0;
                if (b.status === 'RECEIVED') return sum + 1;
                if (req > 0) return sum + Math.min(1, rec / req);
                return sum;
              }, 0) /
                bomTotalItems) *
                100
            )
          : 0;

      const shipDate = bo.shipDate ? bo.shipDate.split('T')[0] : '';
      const cuttingStartDate = bo.cuttingStartDate ? bo.cuttingStartDate.split('T')[0] : '';
      const daysToShip = computeDaysToShip(shipDate);

      return {
        id: `osr-${bo.id || idx + 1}`,
        poNumber: bo.orderNumber || '-',
        buyer: bo.buyerName || '-',
        brand: bo.brand || '-',
        styleNumber: bo.styleNumber || '-',
        styleDescription: bo.styleDescription || '-',
        season: bo.season || '-',
        factoryUnit: bo.factoryUnit || 'Unit 01 (Dhaka Complex)',
        merchandiser: bo.merchandiserName || '-',
        qualityStandard: bo.qualityStandard || 'AQL 2.5',
        orderQty,
        fobPrice,
        currency: bo.currency || 'USD',
        orderValue,
        cuttingStartDate,
        shipDate,
        daysToShip,
        deliveryHealth: resolveDeliveryHealth(stageStatus, shippedQty, orderQty, daysToShip),
        stageStatus,
        progressPercent,
        cuttingPlanned,
        cuttingActual,
        sewingInput,
        sewingComplete,
        washApplicable,
        washSent,
        washReceived,
        finishingQty,
        packedQty,
        inspectedQty,
        shippedQty,
        balanceToShip,
        bomTotalItems,
        bomReceivedItems,
        bomProgressPercent,
        shippingTerms: bo.logistics?.shippingTerms || '-',
        customsStatus: bo.logistics?.customsStatus || 'PENDING_DOCS',
        lastUpdatedAt: bo.lastUpdatedAt || bo.createdAt || new Date().toISOString(),
      };
    });

    localStorage.setItem(ORDER_REPORT_STORAGE_KEY, JSON.stringify(rows));
    return rows;
  } catch (err) {
    console.error('Failed to sync Order Status Report:', err);
    return [];
  }
}

/**
 * Fetch latest Buyer Orders directly from MySQL REST API when available,
 * then recompute Order Status Report rows.
 */
export async function fetchAndSyncOrderStatusReports(): Promise<OrderStatusReportRecord[]> {
  if (typeof window === 'undefined') return [];
  try {
    const res = await fetch('/api/buyer-orders', {
      headers: getClientAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.orders)) {
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(data.orders));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(data.orders));
        return syncOrderStatusReports(data.orders);
      }
    }
  } catch {
    // Fallback cleanly to local synced store
  }
  return syncOrderStatusReports();
}
