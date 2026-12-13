import { InventoryItem, QualityGrade } from '../types/erp';
import { IncomingQCLot } from '../types/modules';
import { INITIAL_INVENTORY } from './mock-data';
import { getClientAuthHeaders } from '../auth/client-auth';

const STORAGE_KEY_V1 = 'erp_inventory_v1';
const STORAGE_KEY_LEGACY = 'erp_inventory';
const ZERO_STATE_KEY = 'erp_zero_state';
const EVENT_INVENTORY_UPDATED = 'erp_inventory_updated';
const BROADCAST_CHANNEL_NAME = 'garments_erp_sync';

/**
 * Single source of truth for reading live inventory items
 */
export function getInventoryItems(): InventoryItem[] {
  if (typeof window === 'undefined') {
    return INITIAL_INVENTORY;
  }

  try {
    if (localStorage.getItem(ZERO_STATE_KEY) === 'true') {
      return [];
    }

    const raw = localStorage.getItem(STORAGE_KEY_V1) || localStorage.getItem(STORAGE_KEY_LEGACY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[inventory-store] Error reading inventory from localStorage:', err);
  }

  return INITIAL_INVENTORY;
}

/**
 * Persist inventory items to localStorage and notify all listeners / tabs
 */
export function saveInventoryItems(items: InventoryItem[]): void {
  if (typeof window === 'undefined') return;

  try {
    const json = JSON.stringify(items);
    localStorage.setItem(STORAGE_KEY_V1, json);
    localStorage.setItem(STORAGE_KEY_LEGACY, json);

    // Dispatch DOM event for same-window components
    window.dispatchEvent(
      new CustomEvent(EVENT_INVENTORY_UPDATED, {
        detail: items,
      })
    );

    // Cross-tab broadcast channel sync
    if ('BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.postMessage({
          type: 'INVENTORY_UPDATED',
          items,
          timestamp: Date.now(),
        });
        bc.close();
      } catch {}
    }
  } catch (err) {
    console.error('[inventory-store] Error saving inventory items:', err);
  }
}

/**
 * Pull freshest inventory list from Central Server / MySQL and refresh local cache
 */
export async function syncInventoryFromServer(): Promise<InventoryItem[]> {
  if (typeof window === 'undefined') return INITIAL_INVENTORY;
  if (!localStorage.getItem('erp_token')) return getInventoryItems();
  try {
    const res = await fetch('/api/inventory', {
      cache: 'no-store',
      headers: getClientAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (Array.isArray(data?.items)) {
        saveInventoryItems(data.items);
        return data.items;
      }
    }
  } catch (err) {
    console.warn('[inventory-store] Server sync failed:', err);
  }
  return getInventoryItems();
}

function pushInventoryItemToServer(item: InventoryItem, isNew: boolean): void {
  if (typeof window === 'undefined' || !localStorage.getItem('erp_token')) return;
  const endpoint = isNew ? '/api/inventory' : `/api/inventory/${encodeURIComponent(item.id)}`;
  const method = isNew ? 'POST' : 'PUT';
  fetch(endpoint, {
    method,
    headers: getClientAuthHeaders(true),
    body: JSON.stringify(item),
  }).catch((err) => {
    console.warn(`[inventory-store] Failed to sync item ${item.id} to server:`, err);
  });
}

/**
 * Update or insert a single inventory item (synced locally and to Server/MySQL)
 */
export function updateInventoryItem(updatedItem: InventoryItem): InventoryItem[] {
  const current = getInventoryItems();
  const index = current.findIndex(
    (i) => i.id === updatedItem.id || (updatedItem.sku && i.sku === updatedItem.sku)
  );

  let next: InventoryItem[];
  let mergedItem: InventoryItem;
  const isNew = index < 0;
  if (index >= 0) {
    next = [...current];
    mergedItem = {
      ...next[index],
      ...updatedItem,
      lastUpdatedAt: new Date().toISOString(),
    };
    next[index] = mergedItem;
  } else {
    mergedItem = {
      ...updatedItem,
      lastUpdatedAt: new Date().toISOString(),
    };
    next = [mergedItem, ...current];
  }

  saveInventoryItems(next);
  pushInventoryItemToServer(mergedItem, isNew);
  return next;
}

/**
 * Synchronize incoming QC inspection results directly to the linked inventory stock item.
 * Collects Quality Grade, QC Verdict, Lot Number, Inspector Name, and date from the QC inspection.
 */
export function syncQcResultToInventory(lot: IncomingQCLot): {
  updated: boolean;
  item?: InventoryItem;
} {
  const current = getInventoryItems();

  // Match by linked inventory item ID, or inventory SKU, or batch lot
  const itemIndex = current.findIndex((i) => {
    if (lot.inventoryItemId && (i.id === lot.inventoryItemId || i.sku === lot.inventoryItemId)) {
      return true;
    }
    if (lot.inventorySku && i.sku === lot.inventorySku) {
      return true;
    }
    if (lot.lotNumber && i.batchLot === lot.lotNumber) {
      return true;
    }
    return false;
  });

  if (itemIndex < 0) {
    return { updated: false };
  }

  const existingItem = current[itemIndex];

  // Determine stock status based on QC verdict
  let newStatus = existingItem.status;
  if (lot.result === 'ACCEPTED' || lot.result === 'CONDITIONAL_ACCEPT') {
    newStatus = 'IN_STOCK';
  } else if (lot.result === 'REJECTED') {
    newStatus = 'INSPECTING'; // quarantined in warehouse
  }

  // Construct updated item with complete QC inspection certificate linkage
  const updatedItem: InventoryItem = {
    ...existingItem,
    qualityGrade: lot.qualityGradeAssigned,
    status: newStatus,
    qcInspectionId: lot.id,
    qcInspectionLot: lot.lotNumber,
    qcInspectionVerdict: lot.result,
    qcInspectedAt: lot.inspectionDate || new Date().toISOString().split('T')[0],
    qcInspectorName: lot.inspectorName,
    lastUpdatedAt: new Date().toISOString(),
    updatedBy: lot.inspectorName || existingItem.updatedBy,
    // Sync fabric test physical measurements if available
    ...(lot.actualGsm ? { gsm: lot.actualGsm } : {}),
    ...(lot.rollWidthInches ? { widthInches: lot.rollWidthInches } : {}),
    ...(lot.deltaE !== undefined ? { deltaE: lot.deltaE } : {}),
    ...(lot.pointsPer100SqYd !== undefined ? { fourPointScore: lot.pointsPer100SqYd } : {}),
    ...(lot.washTestRequired && lot.shrinkageLengthPercent !== undefined && lot.shrinkageWidthPercent !== undefined
      ? { shrinkagePercent: `${lot.shrinkageLengthPercent}% x ${lot.shrinkageWidthPercent}%` }
      : {}),
  };

  const nextList = [...current];
  nextList[itemIndex] = updatedItem;
  saveInventoryItems(nextList);
  // Persist Incoming QC verdict, grade & lab parameters straight to Central Server / MySQL
  pushInventoryItemToServer(updatedItem, false);

  return { updated: true, item: updatedItem };
}

/**
 * Subscribe to real-time inventory updates across components and tabs
 */
export function subscribeToInventory(callback: (items: InventoryItem[]) => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleUpdate = () => {
    callback(getInventoryItems());
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_V1 || e.key === STORAGE_KEY_LEGACY || e.key === ZERO_STATE_KEY) {
      callback(getInventoryItems());
    }
  };

  window.addEventListener(EVENT_INVENTORY_UPDATED, handleUpdate);
  window.addEventListener('storage', handleStorage);

  let bc: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    try {
      bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = (e) => {
        if (e.data?.type === 'INVENTORY_UPDATED' || (e.data?.type === 'SYSTEM_RESET' && e.data?.mode === 'blank')) {
          callback(getInventoryItems());
        }
      };
    } catch {}
  }

  return () => {
    window.removeEventListener(EVENT_INVENTORY_UPDATED, handleUpdate);
    window.removeEventListener('storage', handleStorage);
    if (bc) bc.close();
  };
}
