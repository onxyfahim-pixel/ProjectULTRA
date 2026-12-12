import { InspectionRecord, InspectionSizeBreakdownItem } from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';

export const STANDARD_INSPECTION_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL'];

/**
 * Collect all normalized PO numbers linked to an InspectionRecord (single or combined).
 */
export function collectInspectionPoNumbers(
  record?: Partial<InspectionRecord> | null
): string[] {
  if (!record) return [];
  const set = new Set<string>();
  const add = (raw?: string | null) => {
    if (!raw) return;
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((p) => set.add(p));
  };
  add(record.orderNumber);
  if (Array.isArray(record.poNumbers)) {
    record.poNumbers.forEach((p) => add(p));
  }
  if (Array.isArray(record.combinedOrders)) {
    record.combinedOrders.forEach((co) => add(co.poNumber));
  }
  return Array.from(set);
}

/**
 * Check whether a BuyerOrder matches a given InspectionRecord (by ID or PO number, including combined lots).
 */
export function doesOrderMatchInspection(
  order: BuyerOrder,
  record?: Partial<InspectionRecord> | null
): boolean {
  if (!order || !record) return false;
  if (record.buyerOrderId && record.buyerOrderId === order.id) return true;
  const ordPo = (order.orderNumber || '').trim().toLowerCase();
  if (!ordPo) return false;
  const inspPos = collectInspectionPoNumbers(record).map((p) => p.toLowerCase());
  return inspPos.includes(ordPo);
}

/**
 * Returns true if a BuyerOrder has already passed inspection (or is already marked SHIPPED)
 * and therefore should be excluded from creating new inspection records.
 */
export function isOrderAlreadyPassedOrShipped(
  order: BuyerOrder,
  inspections: InspectionRecord[] = [],
  excludeInspectionId?: string
): boolean {
  if (!order) return false;
  if (order.status === 'FINAL_AUDIT_PASS' || order.status === 'SHIPPED') return true;
  if (
    order.productionTracking?.currentStage === 'FINAL_AUDIT_PASS' ||
    order.productionTracking?.currentStage === 'SHIPPED'
  ) {
    return true;
  }
  return inspections.some((insp) => {
    if (!insp) return false;
    if (excludeInspectionId && insp.id === excludeInspectionId) return false;
    if (insp.status !== 'PASSED') return false;
    return doesOrderMatchInspection(order, insp);
  });
}

/**
 * Find all BuyerOrders matched to an InspectionRecord (supports both single and combined POs).
 */
export function findMatchedOrdersForInspection(
  record: Partial<InspectionRecord> | null | undefined,
  orders: BuyerOrder[] = []
): BuyerOrder[] {
  if (!record || !orders || orders.length === 0) return [];
  const matched: BuyerOrder[] = [];
  const seen = new Set<string>();

  // 1. Check explicit combinedOrders / poNumbers / comma-separated orderNumber in order
  const poList = collectInspectionPoNumbers(record);
  for (const po of poList) {
    const poLower = po.toLowerCase();
    const found = orders.find(
      (o) => (o.orderNumber || '').trim().toLowerCase() === poLower
    );
    if (found && !seen.has(found.id)) {
      seen.add(found.id);
      matched.push(found);
    }
  }

  // 2. Fallback to direct buyerOrderId match
  if (record.buyerOrderId) {
    const byId = orders.find((o) => o.id === record.buyerOrderId);
    if (byId && !seen.has(byId.id)) {
      seen.add(byId.id);
      matched.push(byId);
    }
  }

  return matched;
}

/**
 * Proportional Hamilton / Largest Remainder algorithm for calculating sample pickups per size.
 * Guarantees that the sum of all samplePickupQuantity values matches totalSampleSize exactly.
 */
export function calculateSizeSamplePickups(
  sizes: InspectionSizeBreakdownItem[],
  totalSampleSize: number
): InspectionSizeBreakdownItem[] {
  if (!sizes || sizes.length === 0) return [];
  if (totalSampleSize <= 0) {
    return sizes.map((s) => ({ ...s, samplePickupQuantity: 0 }));
  }

  const totalInspected = sizes.reduce((sum, s) => sum + (Math.max(0, Number(s.inspectedQuantity)) || 0), 0);

  if (totalInspected === 0) {
    // Distribute evenly if all inspected quantities are 0
    const basePerSize = Math.floor(totalSampleSize / sizes.length);
    const remainder = totalSampleSize - basePerSize * sizes.length;
    return sizes.map((s, idx) => ({
      ...s,
      samplePickupQuantity: basePerSize + (idx < remainder ? 1 : 0),
    }));
  }

  // Calculate proportional shares with fractional remainder
  const computed = sizes.map((s, index) => {
    const inspected = Math.max(0, Number(s.inspectedQuantity)) || 0;
    const exact = (inspected / totalInspected) * totalSampleSize;
    const base = Math.floor(exact);
    const fraction = exact - base;
    return {
      index,
      base,
      fraction,
    };
  });

  const sumBase = computed.reduce((acc, c) => acc + c.base, 0);
  const remainder = Math.max(0, totalSampleSize - sumBase);

  // Distribute remaining units to items with largest fractional parts
  const sortedByFraction = [...computed].sort((a, b) => b.fraction - a.fraction);
  const extraAllocations = new Set<number>();
  for (let i = 0; i < remainder && i < sortedByFraction.length; i++) {
    extraAllocations.add(sortedByFraction[i].index);
  }

  return sizes.map((s, idx) => {
    const calc = computed.find((c) => c.index === idx);
    const bonus = extraAllocations.has(idx) ? 1 : 0;
    const finalPickup = (calc ? calc.base : 0) + bonus;
    return {
      ...s,
      samplePickupQuantity: finalPickup,
    };
  });
}

/**
 * Derive & aggregate color + size breakdown items from ONE or MULTIPLE BuyerOrders
 * (handles both Single PO and Combined Multi-PO inspections accurately).
 */
export function deriveSizeBreakdownFromOrders(
  ordersList: BuyerOrder[] = [],
  fallbackLotQty = 0,
  targetSampleSize = 315
): InspectionSizeBreakdownItem[] {
  const validOrders = (ordersList || []).filter(Boolean);
  const merged = new Map<
    string,
    {
      size: string;
      colorName: string;
      orderQuantity: number;
    }
  >();

  let matchedAnyColorBreakdown = false;

  for (const order of validOrders) {
    const colors = Array.isArray(order.colorSizeBreakdown) ? order.colorSizeBreakdown : [];
    let orderAddedRows = 0;

    for (const color of colors) {
      const cName = (color.colorName || (color as any).color || '').trim() || 'Standard Color';
      const sizes = Array.isArray(color.sizeBreakdown) ? color.sizeBreakdown : [];
      let colorAddedSizes = 0;

      for (const sb of sizes) {
        const sName = String(sb.size || '').trim();
        const qty = Number(sb.quantity) || 0;
        if (!sName || qty <= 0) continue;
        const key = `${cName.toLowerCase()}__${sName.toLowerCase()}`;
        const existing = merged.get(key);
        if (existing) {
          existing.orderQuantity += qty;
        } else {
          merged.set(key, {
            size: sName,
            colorName: cName,
            orderQuantity: qty,
          });
        }
        colorAddedSizes++;
        orderAddedRows++;
        matchedAnyColorBreakdown = true;
      }

      // If colorway had totalQuantity without individual size ratios
      if (colorAddedSizes === 0 && (Number(color.totalQuantity) || 0) > 0) {
        const key = `${cName.toLowerCase()}__assorted`;
        const qty = Number(color.totalQuantity) || 0;
        const existing = merged.get(key);
        if (existing) {
          existing.orderQuantity += qty;
        } else {
          merged.set(key, {
            size: 'Assorted',
            colorName: cName,
            orderQuantity: qty,
          });
        }
        orderAddedRows++;
        matchedAnyColorBreakdown = true;
      }
    }

    // If this order in a combined lot has no colorSizeBreakdown, still include its qty proportionally so combined totals match
    if (orderAddedRows === 0 && (Number(order.orderQuantity) || 0) > 0 && validOrders.length > 1) {
      const cName = order.orderNumber || 'Standard Color';
      const totalQty = Number(order.orderQuantity) || 0;
      const ratioMap: Record<string, number> = {
        XS: 0.1,
        S: 0.2,
        M: 0.3,
        L: 0.25,
        XL: 0.1,
        '2XL': 0.05,
      };
      let allocated = 0;
      STANDARD_INSPECTION_SIZES.forEach((sz, idx) => {
        const ratio = ratioMap[sz] || 1 / STANDARD_INSPECTION_SIZES.length;
        let qty = Math.round(totalQty * ratio);
        if (idx === STANDARD_INSPECTION_SIZES.length - 1) {
          qty = Math.max(0, totalQty - allocated);
        } else {
          allocated += qty;
        }
        if (qty <= 0) return;
        const key = `${cName.toLowerCase()}__${sz.toLowerCase()}`;
        const existing = merged.get(key);
        if (existing) {
          existing.orderQuantity += qty;
        } else {
          merged.set(key, { size: sz, colorName: cName, orderQuantity: qty });
        }
      });
    }
  }

  if (merged.size > 0 && (matchedAnyColorBreakdown || validOrders.length > 1)) {
    const items: InspectionSizeBreakdownItem[] = Array.from(merged.values()).map((entry, idx) => ({
      id: `sz-${idx + 1}-${entry.colorName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${entry.size.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      size: entry.size,
      colorName: entry.colorName,
      orderQuantity: entry.orderQuantity,
      inspectedQuantity: entry.orderQuantity,
      samplePickupQuantity: 0,
      defectCount: 0,
      status: 'PASS',
    }));
    return calculateSizeSamplePickups(items, targetSampleSize);
  }

  // Fallback standard ratio curve if no colorSizeBreakdown exists on linked order(s)
  const ordersSum = validOrders.reduce((s, o) => s + (Number(o.orderQuantity) || 0), 0);
  const totalQty = ordersSum || fallbackLotQty || 10000;
  const ratioMap: Record<string, number> = {
    XS: 0.1,
    S: 0.2,
    M: 0.3,
    L: 0.25,
    XL: 0.1,
    '2XL': 0.05,
  };

  let allocated = 0;
  const items: InspectionSizeBreakdownItem[] = STANDARD_INSPECTION_SIZES.map((sz, idx) => {
    const ratio = ratioMap[sz] || 1 / STANDARD_INSPECTION_SIZES.length;
    let qty = Math.round(totalQty * ratio);
    if (idx === STANDARD_INSPECTION_SIZES.length - 1) {
      qty = Math.max(0, totalQty - allocated);
    } else {
      allocated += qty;
    }
    return {
      id: `sz-${idx + 1}-${sz.toLowerCase()}`,
      size: sz,
      orderQuantity: qty,
      inspectedQuantity: qty,
      samplePickupQuantity: 0,
      defectCount: 0,
      status: 'PASS',
    };
  });

  return calculateSizeSamplePickups(items, targetSampleSize);
}

/**
 * Derive size breakdown items from a single linked BuyerOrder or default distribution.
 */
export function deriveSizeBreakdownFromBuyerOrder(
  order?: BuyerOrder | null,
  fallbackLotQty = 10000,
  targetSampleSize = 315
): InspectionSizeBreakdownItem[] {
  return deriveSizeBreakdownFromOrders(order ? [order] : [], fallbackLotQty, targetSampleSize);
}

/**
 * Summary calculations for size breakdown table
 */
export function summarizeInspectionSizeBreakdown(items?: InspectionSizeBreakdownItem[]) {
  if (!items || items.length === 0) {
    return {
      totalOrderQuantity: 0,
      totalInspectedQuantity: 0,
      totalSamplePickup: 0,
      totalDefects: 0,
      variance: 0,
      isPlus: false,
      isShort: false,
      variancePercent: 0,
      sizeCount: 0,
    };
  }

  const totalOrderQuantity = items.reduce((s, i) => s + (Number(i.orderQuantity) || 0), 0);
  const totalInspectedQuantity = items.reduce((s, i) => s + (Number(i.inspectedQuantity) || 0), 0);
  const totalSamplePickup = items.reduce((s, i) => s + (Number(i.samplePickupQuantity) || 0), 0);
  const totalDefects = items.reduce((s, i) => s + (Number(i.defectCount) || 0), 0);
  const variance = totalInspectedQuantity - totalOrderQuantity;
  const isPlus = variance > 0;
  const isShort = variance < 0;
  const variancePercent = totalOrderQuantity > 0 ? (variance / totalOrderQuantity) * 100 : 0;

  return {
    totalOrderQuantity,
    totalInspectedQuantity,
    totalSamplePickup,
    totalDefects,
    variance,
    isPlus,
    isShort,
    variancePercent,
    sizeCount: items.length,
  };
}

/**
 * Proportionally scales inspectedQuantity across size breakdown rows using
 * Largest-Remainder allocation so Sum(inspectedQuantity) === targetLotQty exactly.
 */
export function scaleInspectedQuantitiesToLot(
  items: InspectionSizeBreakdownItem[],
  targetLotQty: number
): InspectionSizeBreakdownItem[] {
  if (!items || items.length === 0) return [];
  const cleanTarget = Math.max(0, Math.round(Number(targetLotQty) || 0));
  const basisSum = items.reduce(
    (sum, s) => sum + (Math.max(0, Number(s.orderQuantity || s.inspectedQuantity)) || 0),
    0
  );
  if (basisSum === 0 || cleanTarget === basisSum) {
    return items.map((s) => ({
      ...s,
      inspectedQuantity: Math.max(0, Math.round(Number(s.orderQuantity || s.inspectedQuantity) || 0)),
    }));
  }

  const raw = items.map((s, idx) => {
    const weight = Math.max(0, Number(s.orderQuantity || s.inspectedQuantity) || 0);
    const exact = (weight / basisSum) * cleanTarget;
    const floored = Math.floor(exact);
    return { idx, floored, rem: exact - floored };
  });

  const sumFloored = raw.reduce((s, r) => s + r.floored, 0);
  let leftover = cleanTarget - sumFloored;
  const byRem = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < leftover && i < byRem.length; i++) {
    byRem[i].floored += 1;
  }

  const allocMap = new Map(byRem.map((r) => [r.idx, r.floored]));
  return items.map((s, idx) => ({
    ...s,
    inspectedQuantity: allocMap.get(idx) ?? 0,
  }));
}

/**
 * Single canonical Size Breakdown resolver shared by InspectionDetailsPage,
 * Single PDF Export, and Single Excel Export so all three surfaces always display
 * 100% identical quantities, colorways, lot variances, and exact AQL sample pickups.
 */
export function resolveInspectionSizeBreakdown(
  record: InspectionRecord,
  orders?: BuyerOrder[]
): InspectionSizeBreakdownItem[] {
  let resolvedOrders: BuyerOrder[] = Array.isArray(orders) && orders.length > 0 ? orders : [];
  if (resolvedOrders.length === 0 && typeof window !== 'undefined') {
    try {
      const stored =
        localStorage.getItem('erp_buyer_orders_v1') ||
        localStorage.getItem('erp_buyer_orders') ||
        localStorage.getItem('buyer_orders');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) resolvedOrders = parsed;
      }
    } catch {
      // ignore storage errors
    }
  }

  const matchedOrders = findMatchedOrdersForInspection(record, resolvedOrders);
  const matchedOrderQtySum = matchedOrders.reduce(
    (sum, o) => sum + (Number(o.orderQuantity) || 0),
    0
  );
  const targetOrderQty = matchedOrderQtySum || Number(record.orderQuantity) || Number(record.lotQuantity) || 0;
  const targetLotQty = Number(record.lotQuantity) || targetOrderQty;
  const targetSampleSize = Number(record.sampleSize) || 0;

  const saved = Array.isArray(record.sizeBreakdown) ? record.sizeBreakdown : [];
  const ordersHaveColorBreakdown = matchedOrders.some(
    (o) => Array.isArray(o.colorSizeBreakdown) && o.colorSizeBreakdown.length > 0
  );

  const deriveFresh = (): InspectionSizeBreakdownItem[] => {
    const rawBase =
      matchedOrders.length > 0
        ? deriveSizeBreakdownFromOrders(matchedOrders, targetOrderQty || targetLotQty, targetSampleSize || 315)
        : deriveSizeBreakdownFromOrders([], targetOrderQty || targetLotQty || 10000, targetSampleSize || 315);

    const rawOrdSum = rawBase.reduce((s, i) => s + (Number(i.orderQuantity) || 0), 0);
    // If linked order's colorSizeBreakdown total drifted from orderQuantity, rescale orderQuantity cleanly
    const base =
      targetOrderQty > 0 && rawOrdSum > 0 && rawOrdSum !== targetOrderQty
        ? scaleInspectedQuantitiesToLot(rawBase, targetOrderQty).map((item) => ({
            ...item,
            orderQuantity: item.inspectedQuantity,
          }))
        : rawBase;

    const baseOrdSum = base.reduce((s, i) => s + (Number(i.orderQuantity) || 0), 0);
    const scaled =
      targetLotQty > 0 && targetLotQty !== baseOrdSum
        ? scaleInspectedQuantitiesToLot(base, targetLotQty)
        : base;

    return targetSampleSize > 0
      ? calculateSizeSamplePickups(scaled, targetSampleSize)
      : scaled;
  };

  let items: InspectionSizeBreakdownItem[];

  if (saved.length === 0) {
    items = deriveFresh();
  } else {
    const savedHasColors = saved.some((s) => Boolean(s.colorName && s.colorName.trim()));
    const savedOrderTotal = saved.reduce((sum, s) => sum + (Number(s.orderQuantity) || 0), 0);
    const savedInspTotal = saved.reduce((sum, s) => sum + (Number(s.inspectedQuantity) || 0), 0);

    // Detect stale/fallback sizeBreakdown (e.g., missing order colorways or wrong order total like legacy 10,000 template)
    const missingOrderColors = ordersHaveColorBreakdown && !savedHasColors;
    const staleOrderTotalMismatch =
      targetOrderQty > 0 && savedOrderTotal !== targetOrderQty;

    if (missingOrderColors || staleOrderTotalMismatch) {
      const fresh = deriveFresh();
      // Preserve real per-size defect counts/statuses when color+size match;
      // only preserve saved inspectedQuantity if saved totals weren't a stale fallback copy
      const canPreserveInspected = !staleOrderTotalMismatch && savedInspTotal === targetLotQty;
      items = fresh.map((d) => {
        const matchSaved = saved.find(
          (s) =>
            s.size.trim().toLowerCase() === d.size.trim().toLowerCase() &&
            (s.colorName || '').trim().toLowerCase() === (d.colorName || '').trim().toLowerCase()
        );
        if (!matchSaved) return d;
        return {
          ...d,
          inspectedQuantity: canPreserveInspected
            ? matchSaved.inspectedQuantity ?? d.inspectedQuantity
            : d.inspectedQuantity,
          defectCount: matchSaved.defectCount ?? d.defectCount,
          status: matchSaved.status || d.status,
        };
      });
    } else {
      items = saved;
    }
  }

  // Always guarantee Sum(samplePickupQuantity) === record.sampleSize when sampleSize is known
  if (targetSampleSize > 0 && items.length > 0) {
    const currentPickups = items.reduce((s, i) => s + (Number(i.samplePickupQuantity) || 0), 0);
    if (currentPickups !== targetSampleSize) {
      items = calculateSizeSamplePickups(items, targetSampleSize);
    }
  }

  return items;
}
