import {
  BuyerOrder,
  OrderAttachment,
  StyleMasterRecord,
} from '@/lib/types/modules';

/**
 * Generates a canonical normalized key for linking multiple POs to a single Style Master.
 * Keyed by buyerName + styleNumber so two buyers using the same style code stay isolated.
 */
export function normalizeStyleKey(buyerName: string, styleNumber: string): string {
  const b = (buyerName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const s = (styleNumber || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return '';
  return `${b || 'general'}::${s}`;
}

export function findStyleMasterForOrder(
  styles: StyleMasterRecord[],
  order: Pick<BuyerOrder, 'styleMasterId' | 'buyerName' | 'styleNumber'>
): StyleMasterRecord | undefined {
  if (!Array.isArray(styles) || styles.length === 0) return undefined;
  if (order.styleMasterId) {
    const byId = styles.find((st) => st.id === order.styleMasterId);
    if (byId) return byId;
  }
  const key = normalizeStyleKey(order.buyerName, order.styleNumber);
  if (key) {
    const exact = styles.find(
      (st) => st.id === key || normalizeStyleKey(st.buyerName, st.styleNumber) === key
    );
    if (exact) return exact;
  }
  const cleanStyle = (order.styleNumber || '').trim().toLowerCase();
  if (cleanStyle) {
    return styles.find((st) => (st.styleNumber || '').trim().toLowerCase() === cleanStyle);
  }
  return undefined;
}

function dedupeAttachments(list: OrderAttachment[]): OrderAttachment[] {
  const seen = new Set<string>();
  const out: OrderAttachment[] = [];
  for (const att of list) {
    if (!att) continue;
    const key = att.id || `${att.category}::${(att.fileName || '').trim().toLowerCase()}`;
    const nameKey = `${att.category}::${(att.fileName || '').trim().toLowerCase()}`;
    if (seen.has(key) || seen.has(nameKey)) continue;
    seen.add(key);
    seen.add(nameKey);
    out.push(att);
  }
  return out;
}

/**
 * Builds an effective Style Master catalog by combining persisted `style_master` records
 * with legacy/existing BuyerOrder rows so existing styles immediately appear in selectors
 * and the "By Style" grouped view with zero manual migration.
 */
export function buildEffectiveStyleCatalog(
  persistedStyles: StyleMasterRecord[],
  orders: BuyerOrder[]
): StyleMasterRecord[] {
  const byKey = new Map<string, StyleMasterRecord>();

  for (const st of persistedStyles || []) {
    if (!st || !st.styleNumber) continue;
    const key = normalizeStyleKey(st.buyerName, st.styleNumber);
    if (!key) continue;
    byKey.set(key, {
      ...st,
      id: st.id || key,
      attachments: dedupeAttachments(Array.isArray(st.attachments) ? st.attachments : []),
    });
  }

  for (const ord of orders || []) {
    if (!ord || !ord.styleNumber) continue;
    const key = normalizeStyleKey(ord.buyerName, ord.styleNumber);
    if (!key) continue;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        id: ord.styleMasterId || key,
        styleNumber: ord.styleNumber.trim(),
        buyerName: ord.buyerName.trim(),
        brand: ord.brand,
        styleDescription: ord.styleDescription || '',
        season: ord.season,
        qualityStandard: ord.qualityStandard,
        productImage: ord.productImage,
        attachments: dedupeAttachments(ord.attachments || []),
        defaultFobPrice: ord.fobPrice,
        currency: ord.currency || 'USD',
        smv: ord.smv,
        dailyTarget: ord.dailyTarget,
        hourlyTarget: ord.hourlyTarget,
        sectionTargets: ord.sectionTargets,
        bomItems: ord.bomItems,
        merchandiserName: ord.merchandiserName,
        merchandiserEmail: ord.merchandiserEmail,
        merchandiserPhone: ord.merchandiserPhone,
        factoryUnit: ord.factoryUnit,
        updatedAt: ord.lastUpdatedAt || ord.createdAt || new Date().toISOString(),
        updatedBy: ord.lastUpdatedBy || ord.createdBy || ord.merchandiserName,
      });
    } else {
      // Backfill missing photo/description/BOM from child POs if the persisted master lacks them
      if (!existing.productImage && ord.productImage) existing.productImage = ord.productImage;
      if (!existing.styleDescription && ord.styleDescription) existing.styleDescription = ord.styleDescription;
      if ((!existing.bomItems || existing.bomItems.length === 0) && ord.bomItems?.length) {
        existing.bomItems = ord.bomItems;
      }
      if (!existing.smv && ord.smv) existing.smv = ord.smv;
    }
  }

  return Array.from(byKey.values()).sort((a, b) =>
    `${a.buyerName} ${a.styleNumber}`.localeCompare(`${b.buyerName} ${b.styleNumber}`)
  );
}

/**
 * Creates or updates a StyleMasterRecord from a BuyerOrder (or explicit shared attachment list).
 * Keeps previously uploaded shared docs and merges new ones without duplicating.
 */
export function upsertStyleMasterFromOrder(
  styles: StyleMasterRecord[],
  order: BuyerOrder,
  updatedBy?: string,
  sharedAttachmentsOverride?: OrderAttachment[]
): StyleMasterRecord[] {
  const key = normalizeStyleKey(order.buyerName, order.styleNumber);
  if (!key) return styles;

  const existing = styles.find(
    (s) => s.id === (order.styleMasterId || key) || normalizeStyleKey(s.buyerName, s.styleNumber) === key
  );

  const mergedAttachments =
    sharedAttachmentsOverride !== undefined
      ? dedupeAttachments(sharedAttachmentsOverride)
      : dedupeAttachments([...(existing?.attachments || []), ...(order.attachments || [])]);

  const record: StyleMasterRecord = {
    id: existing?.id || order.styleMasterId || key,
    styleNumber: order.styleNumber.trim(),
    buyerName: order.buyerName.trim(),
    brand: order.brand || existing?.brand,
    styleDescription: order.styleDescription || existing?.styleDescription || '',
    season: order.season || existing?.season,
    qualityStandard: order.qualityStandard || existing?.qualityStandard,
    productImage: order.productImage || existing?.productImage,
    attachments: mergedAttachments,
    defaultFobPrice: order.fobPrice || existing?.defaultFobPrice,
    currency: order.currency || existing?.currency || 'USD',
    smv: order.smv ?? existing?.smv,
    dailyTarget: order.dailyTarget ?? existing?.dailyTarget,
    hourlyTarget: order.hourlyTarget ?? existing?.hourlyTarget,
    sectionTargets: order.sectionTargets || existing?.sectionTargets,
    bomItems: order.bomItems && order.bomItems.length > 0 ? order.bomItems : existing?.bomItems,
    merchandiserName: order.merchandiserName || existing?.merchandiserName,
    merchandiserEmail: order.merchandiserEmail || existing?.merchandiserEmail,
    merchandiserPhone: order.merchandiserPhone || existing?.merchandiserPhone,
    factoryUnit: order.factoryUnit || existing?.factoryUnit,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || order.lastUpdatedBy || order.createdBy || existing?.updatedBy,
  };

  if (existing) {
    return styles.map((s) => (s.id === existing.id ? record : s));
  }
  return [record, ...styles];
}

export interface MergedOrderAssets {
  effectiveProductImage?: string;
  sharedAttachments: OrderAttachment[];
  poOnlyAttachments: OrderAttachment[];
  allAttachments: OrderAttachment[];
}

/**
 * Separates Style Master shared documents (Tech Pack, Measurement Sheet, etc.)
 * from PO-specific attachments while deduplicating cleanly.
 */
export function mergeOrderWithStyleMaster(
  order: BuyerOrder,
  styleMaster?: StyleMasterRecord
): MergedOrderAssets {
  const sharedAttachments = dedupeAttachments(styleMaster?.attachments || []);
  const sharedKeys = new Set<string>();
  for (const att of sharedAttachments) {
    if (att.id) sharedKeys.add(att.id);
    sharedKeys.add(`${att.category}::${(att.fileName || '').trim().toLowerCase()}`);
  }

  const poOnlyAttachments = dedupeAttachments(order.attachments || []).filter((att) => {
    const nameKey = `${att.category}::${(att.fileName || '').trim().toLowerCase()}`;
    return !sharedKeys.has(att.id) && !sharedKeys.has(nameKey);
  });

  return {
    effectiveProductImage: order.productImage || styleMaster?.productImage,
    sharedAttachments,
    poOnlyAttachments,
    allAttachments: [...sharedAttachments, ...poOnlyAttachments],
  };
}

export interface StyleGroupSummary {
  key: string;
  styleMaster: StyleMasterRecord;
  orders: BuyerOrder[];
  poCount: number;
  totalOrderQty: number;
  totalFobValueUsd: number;
  earliestShipDate: string;
  sharedDocsCount: number;
  techPackCount: number;
  measurementSpecCount: number;
  statuses: Record<string, number>;
}

/**
 * Groups BuyerOrders by Style (buyer + styleNumber) for the "By Style" view.
 */
export function groupOrdersByStyle(
  orders: BuyerOrder[],
  styles: StyleMasterRecord[]
): StyleGroupSummary[] {
  const effectiveStyles = buildEffectiveStyleCatalog(styles, orders);
  const styleMap = new Map<string, StyleMasterRecord>();
  for (const st of effectiveStyles) {
    styleMap.set(normalizeStyleKey(st.buyerName, st.styleNumber), st);
  }

  const groups = new Map<string, BuyerOrder[]>();
  for (const ord of orders || []) {
    const key = normalizeStyleKey(ord.buyerName, ord.styleNumber || ord.orderNumber);
    if (!key) continue;
    const arr = groups.get(key) || [];
    arr.push(ord);
    groups.set(key, arr);
  }

  const summaries: StyleGroupSummary[] = [];
  for (const [key, groupOrders] of groups.entries()) {
    const sortedOrders = [...groupOrders].sort((a, b) => {
      const da = a.shipDate ? Date.parse(a.shipDate) : Number.MAX_SAFE_INTEGER;
      const db = b.shipDate ? Date.parse(b.shipDate) : Number.MAX_SAFE_INTEGER;
      return da - db;
    });

    const master =
      styleMap.get(key) ||
      buildEffectiveStyleCatalog([], [sortedOrders[0]])[0];

    const totalOrderQty = sortedOrders.reduce((s, o) => s + (Number(o.orderQuantity) || 0), 0);
    const totalFobValueUsd = Number(
      sortedOrders.reduce((s, o) => s + (Number(o.orderQuantity) || 0) * (Number(o.fobPrice) || 0), 0).toFixed(2)
    );
    const earliestShipDate = sortedOrders.find((o) => o.shipDate)?.shipDate || '—';

    // Count unique shared docs (from master)
    const sharedDocs = master?.attachments || [];
    const techPackCount = sharedDocs.filter((a) => a.category === 'TECHNICAL_SPEC').length;
    const measurementSpecCount = sharedDocs.filter((a) => a.category === 'MEASUREMENT_SPEC').length;

    const statuses: Record<string, number> = {};
    for (const o of sortedOrders) {
      statuses[o.status] = (statuses[o.status] || 0) + 1;
    }

    summaries.push({
      key,
      styleMaster: master,
      orders: sortedOrders,
      poCount: sortedOrders.length,
      totalOrderQty,
      totalFobValueUsd,
      earliestShipDate,
      sharedDocsCount: sharedDocs.length,
      techPackCount,
      measurementSpecCount,
      statuses,
    });
  }

  return summaries.sort((a, b) => b.poCount - a.poCount || b.totalOrderQty - a.totalOrderQty);
}
