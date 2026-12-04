import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  AuditLog,
  QualityGrade,
  RealTimeEvent,
  UserSession,
  AttachmentRecord,
} from '../types/erp';
import { BuyerOrder } from '../types/modules';
import { CentralStorageManager, CentralErpData } from './central-storage';
import { mysqlManager } from './mysql-client';
import { firebaseSyncManager } from './firebase-sync-manager';
import { MOCK_BUYER_ORDERS } from './modules-mock-data';
import { INITIAL_INVENTORY, INITIAL_INSPECTIONS, INITIAL_PRODUCTION_ORDERS } from './mock-data';
import { buildFullDemoDataset } from './demo-seed-bundle';
import {
  diffRecordFields,
  getModuleMeta,
  getRecordCode,
  normalizeEntityName,
} from '../services/audit-diff-utils';
import {
  isFinalInspectionRecord,
  orderMatchesInspectionRecord,
  applyFinalAuditPassToOrder,
} from '../utils/order-lifecycle-utils';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');

const SYSTEM_CONFIG_MODULE_KEYS = new Set([
  'erp_users_list',
  'erp_roles_matrix',
  'erp_totp_root_secret',
  'erp_active_sessions',
  'system_settings',
  'pdf_header_settings',
  'notification_config',
  'security_settings',
  'cloud_integration',
  'appearance_settings',
  'erp_setup_state',
  'system_zero_state',
]);

function getDiskAttachmentPath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(UPLOADS_DIR, `${safeId}.dat`);
}

function generateEntityId(prefix: string): string {
  const shortUuid = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  return `${prefix}-${Date.now().toString(36)}-${shortUuid}`;
}

function computeArrayDiff(prevArr: any[], nextArr: any[]): { upserts: any[]; deletes: string[] } {
  const prevById = new Map<string, any>();
  for (const item of prevArr) {
    if (item && typeof item === 'object' && item.id !== undefined && item.id !== null) {
      prevById.set(String(item.id), item);
    }
  }

  const nextIds = new Set<string>();
  const upserts: any[] = [];
  for (const item of nextArr) {
    if (item && typeof item === 'object' && item.id !== undefined && item.id !== null) {
      const idStr = String(item.id);
      nextIds.add(idStr);
      const existing = prevById.get(idStr);
      if (!existing || JSON.stringify(existing) !== JSON.stringify(item)) {
        upserts.push(item);
      }
    }
  }

  const deletes: string[] = [];
  for (const idStr of prevById.keys()) {
    if (!nextIds.has(idStr)) {
      deletes.push(idStr);
    }
  }

  return { upserts, deletes };
}

// Persistent repository backed by Host MySQL Database with Local JSON Fallback & Dual-Sync
class ErpDataStore {
  private buyerOrders: BuyerOrder[] = [];
  private productionRecords: ProductionOrder[] = [];
  private inventory: InventoryItem[] = [];
  private inspections: InspectionRecord[] = [];
  private productionOrders: ProductionOrder[] = [];
  private auditLogs: AuditLog[] = [];
  private attachments: AttachmentRecord[] = [];
  private modulesData: Record<string, any> = {};
  private listeners: Set<(event: RealTimeEvent) => void> = new Set();
  private mysqlConnected: boolean = false;
  private isSyncingMysql: boolean = false;
  private mysqlInitPromise: Promise<void> | null = null;

  constructor() {
    // 1. Instantly load from local disk so in-memory cache is ready for incoming requests
    this.loadFromDisk();
    // 2. Skip live MySQL / Firebase network sync during Next.js build phase
    if (process.env.NEXT_PHASE !== 'phase-production-build') {
      // Asynchronously initialize MySQL, create tables if needed, and sync data
      this.initMysqlSync();
    }
  }

  public loadFromDisk(): void {
    const central: CentralErpData = CentralStorageManager.loadCentralData();
    this.modulesData = central.modulesData || {};

    if (this.isZeroState()) {
      this.inventory = [];
      this.inspections = [];
      this.productionOrders = [];
      this.productionRecords = [];
      this.buyerOrders = [];
      this.auditLogs = central.auditLogs || [];
      this.attachments = [];
      return;
    }

    this.inventory = central.inventory !== undefined ? central.inventory : [];
    this.inspections = central.inspections !== undefined ? central.inspections : [];
    this.productionOrders = central.productionOrders !== undefined ? central.productionOrders : [];
    this.auditLogs = central.auditLogs || [];
    this.attachments = central.attachments || [];
    this.modulesData = central.modulesData || {};

    // Buyer orders from modulesData (respect user deletions even if empty [])
    if (this.modulesData.buyer_orders && Array.isArray(this.modulesData.buyer_orders)) {
      this.buyerOrders = this.modulesData.buyer_orders;
    } else {
      this.buyerOrders = [];
    }

    // Production floor records (respect user deletions even if empty [])
    if (this.modulesData.production_records && Array.isArray(this.modulesData.production_records)) {
      this.productionRecords = this.modulesData.production_records;
    } else if (central.productionOrders !== undefined) {
      this.productionRecords = this.productionOrders;
    } else {
      this.productionRecords = [];
    }

    console.log(
      `[ERP Host Central] Loaded ${this.buyerOrders.length} buyer orders, ${this.inventory.length} inventory items, ${this.inspections.length} inspections, ${this.productionRecords.length} production records from central store.`
    );
    this.persistToDisk();
  }

  public isZeroState(): boolean {
    return Boolean(this.modulesData._is_zero_state);
  }

  public async waitForReady(): Promise<void> {
    if (this.mysqlInitPromise) {
      try {
        await this.mysqlInitPromise;
      } catch {
        // Ignore MySQL init failure; disk store remains available
      }
    }
  }

  public async initMysqlSync(): Promise<void> {
    if (this.mysqlInitPromise) return this.mysqlInitPromise;
    this.isSyncingMysql = true;

    this.mysqlInitPromise = (async () => {
    try {
      const connected = await mysqlManager.initializeSchema();
      this.mysqlConnected = connected;

      if (connected) {
        // Only seed MySQL if it is NOT marked as a zero state fresh start
        if (!this.modulesData._is_zero_state) {
          await mysqlManager.seedIfEmpty({
            buyerOrders: this.buyerOrders,
            productionRecords: this.productionRecords,
            inventory: this.inventory,
            inspections: this.inspections,
            productionOrders: this.productionOrders,
            auditLogs: this.auditLogs,
            modulesData: this.modulesData,
          });
        }

        // Load latest state from MySQL relational tables
        const [mysqlOrders, mysqlRecords, mysqlInv, mysqlInsp, mysqlPo, mysqlAudit, mysqlModules, mysqlAttachments] =
          await Promise.all([
            mysqlManager.loadBuyerOrders(),
            mysqlManager.loadProductionRecords(),
            mysqlManager.loadInventory(),
            mysqlManager.loadInspections(),
            mysqlManager.loadProductionOrders(),
            mysqlManager.loadAuditLogs(),
            mysqlManager.loadAllModulesData(),
            mysqlManager.loadAttachments(),
          ]);

        const hasAnyMysqlRecords =
          mysqlOrders.length > 0 ||
          mysqlRecords.length > 0 ||
          mysqlInv.length > 0 ||
          mysqlInsp.length > 0;

        if (mysqlModules && mysqlModules.system_zero_state?.isZeroState && !hasAnyMysqlRecords) {
          this.modulesData._is_zero_state = true;
        } else if (hasAnyMysqlRecords) {
          delete this.modulesData._is_zero_state;
          delete this.modulesData.system_zero_state;
        }

        if (mysqlOrders.length > 0 || this.isZeroState()) {
          this.buyerOrders = mysqlOrders;
          this.modulesData.buyer_orders = mysqlOrders;
        }
        if (mysqlRecords.length > 0 || this.isZeroState()) {
          this.productionRecords = mysqlRecords;
          this.modulesData.production_records = mysqlRecords;
        }
        if (mysqlInv.length > 0 || this.isZeroState()) this.inventory = mysqlInv;
        if (mysqlInsp.length > 0 || this.isZeroState()) this.inspections = mysqlInsp;
        if (mysqlPo.length > 0 || this.isZeroState()) this.productionOrders = mysqlPo;
        if (mysqlAudit.length > 0 || this.isZeroState()) this.auditLogs = mysqlAudit;
        if (mysqlAttachments.length > 0 || this.isZeroState()) this.attachments = mysqlAttachments;
        if (Object.keys(mysqlModules).length > 0) {
          this.modulesData = { ...this.modulesData, ...mysqlModules };
          if (hasAnyMysqlRecords) {
            delete this.modulesData._is_zero_state;
            delete this.modulesData.system_zero_state;
          }
        }

        // Sync back to disk for local backup
        this.persistToDisk();
        console.log('[ERP Host MySQL] Live sync complete. Host PC MySQL Database is ACTIVE.');
      } else if (firebaseSyncManager.isConfigured() && !this.modulesData._is_zero_state) {
        // Cloud / Netlify serverless cold start: auto-hydrate live records from Firebase Firestore!
        try {
          const pulled = await firebaseSyncManager.pullFullSnapshot();
          if (pulled.ok && pulled.recordsLoaded > 0) {
            if (pulled.buyerOrders.length > 0) {
              this.buyerOrders = pulled.buyerOrders;
              this.modulesData.buyer_orders = pulled.buyerOrders;
            }
            if (pulled.inventory.length > 0) {
              this.inventory = pulled.inventory;
            }
            if (pulled.inspections.length > 0) {
              this.inspections = pulled.inspections;
            }
            if (pulled.productionRecords.length > 0) {
              this.productionRecords = pulled.productionRecords;
              this.productionOrders = pulled.productionRecords;
              this.modulesData.production_records = pulled.productionRecords;
            }
            for (const [k, v] of Object.entries(pulled.modulesData || {})) {
              if (Array.isArray(v) && v.length > 0) {
                this.modulesData[k] = v;
              }
            }
            delete this.modulesData._is_zero_state;
            delete this.modulesData.system_zero_state;
            this.persistToDisk();
            console.log(
              `[ERP Host Firebase] Auto-hydrated ${pulled.recordsLoaded} records across ${pulled.modulesLoaded} modules from Firestore.`
            );
          }
        } catch (fbErr: any) {
          console.warn('[ERP Host Firebase] Startup hydration skipped:', fbErr?.message || fbErr);
        }
      }
    } catch (err: any) {
      this.mysqlConnected = false;
      console.warn('[ERP Host MySQL] MySQL sync deferred:', err.message);
    } finally {
      this.isSyncingMysql = false;
      this.mysqlInitPromise = null;
    }
    })();

    return this.mysqlInitPromise;
  }

  private persistToDisk(immediate = false): void {
    this.modulesData.buyer_orders = this.buyerOrders;
    this.modulesData.production_records = this.productionRecords;

    const payload: CentralErpData = {
      version: 2,
      lastSavedAt: new Date().toISOString(),
      hostSystem: 'Garments QMS ERP Host Center (MySQL Dual-Engine)',
      inventory: this.inventory,
      inspections: this.inspections,
      productionOrders: this.productionOrders,
      auditLogs: this.auditLogs,
      modulesData: this.modulesData,
      attachments: this.attachments,
    };

    if (immediate) {
      CentralStorageManager.flushSync();
      CentralStorageManager.saveCentralData(payload);
    } else {
      CentralStorageManager.scheduleSaveCentralData(payload);
    }
  }

  public isMysqlActive(): boolean {
    return this.mysqlConnected && mysqlManager.getConnectedStatus();
  }

  public getStorageFilePath(): string {
    return CentralStorageManager.getDataFilePath();
  }

  public subscribe(callback: (event: RealTimeEvent) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  public broadcast(event: RealTimeEvent) {
    this.listeners.forEach((callback) => {
      try {
        callback(event);
      } catch (err) {
        console.error('Error in event listener:', err);
      }
    });
  }

  // --- Buyer Orders (With WIP Record) ---
  public getBuyerOrders(): BuyerOrder[] {
    return this.buyerOrders.map((bo) => {
      let updated = bo;
      const mockMatch = MOCK_BUYER_ORDERS.find((m) => m.orderNumber === bo.orderNumber || m.id === bo.id);
      if (!bo.wipRecord || Object.keys(bo.wipRecord).length === 0) {
        if (mockMatch && mockMatch.wipRecord) {
          updated = {
            ...updated,
            productionTracking: updated.productionTracking || mockMatch.productionTracking,
            wipRecord: mockMatch.wipRecord,
          };
        }
      }
      if (!updated.colorSizeBreakdown || updated.colorSizeBreakdown.length === 0) {
        if (mockMatch && mockMatch.colorSizeBreakdown) {
          updated = {
            ...updated,
            colorSizeBreakdown: mockMatch.colorSizeBreakdown,
          };
        }
      }
      return updated;
    });
  }

  public getBuyerOrder(idOrPo: string): BuyerOrder | undefined {
    const clean = (idOrPo || '').trim().toLowerCase();
    return this.buyerOrders.find(
      (o) => o.id === idOrPo || o.orderNumber.toLowerCase() === clean
    );
  }

  public upsertBuyerOrder(order: BuyerOrder, user?: UserSession): BuyerOrder {
    const index = this.buyerOrders.findIndex(
      (o) => o.id === order.id || o.orderNumber.toLowerCase() === (order.orderNumber || '').trim().toLowerCase()
    );

    const existingOrder = index >= 0 ? { ...this.buyerOrders[index] } : null;
    let savedOrder: BuyerOrder;
    if (index >= 0) {
      savedOrder = {
        ...this.buyerOrders[index],
        ...order,
      };
      this.buyerOrders[index] = savedOrder;
    } else {
      savedOrder = {
        ...order,
        id: order.id || generateEntityId('bo'),
      };
      this.buyerOrders.unshift(savedOrder);
    }

    delete this.modulesData._is_zero_state;
    this.persistToDisk();

    // Commit to MySQL asynchronously
    mysqlManager.upsertBuyerOrder(savedOrder).catch((err) => {
      console.error('[MySQL Error] Failed upserting buyer order to MySQL:', err);
    });

    if (user) {
      const changes = diffRecordFields(existingOrder, savedOrder);
      const action = existingOrder
        ? changes.some((c) => c.field === 'status')
          ? 'STATUS_CHANGE'
          : 'UPDATE_BUYER_ORDER'
        : 'CREATE_BUYER_ORDER';
      const topDiff = changes
        .slice(0, 3)
        .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
        .join(', ');
      this.addAuditLog({
        action,
        entity: 'BuyerOrder',
        entityId: savedOrder.id,
        entityCode: savedOrder.orderNumber,
        moduleName: 'Buyer Order Management',
        performedBy: user.name,
        userRole: user.role,
        userId: user.id,
        details: existingOrder
          ? `Updated PO ${savedOrder.orderNumber} (${savedOrder.buyerName})${topDiff ? ` — ${topDiff}` : ''}`
          : `Created PO ${savedOrder.orderNumber} (${savedOrder.buyerName} - ${savedOrder.styleNumber})`,
        changes: changes.slice(0, 25),
      });
    }

    this.broadcast({
      type: 'BUYER_ORDER_UPSERTED',
      order: savedOrder,
      user: user?.name || 'System',
      timestamp: new Date().toISOString(),
    });

    return savedOrder;
  }

  public deleteBuyerOrder(id: string, user?: UserSession): boolean {
    const index = this.buyerOrders.findIndex((o) => o.id === id || o.orderNumber === id);
    if (index === -1) return false;

    const removed = this.buyerOrders[index];
    this.buyerOrders.splice(index, 1);
    this.persistToDisk();

    mysqlManager.deleteBuyerOrder(removed.id).catch((err) => {
      console.error('[MySQL Error] Failed deleting buyer order from MySQL:', err);
    });

    if (user) {
      this.addAuditLog({
        action: 'DELETE_BUYER_ORDER',
        entity: 'BuyerOrder',
        entityId: removed.id,
        entityCode: removed.orderNumber,
        moduleName: 'Buyer Order Management',
        performedBy: user.name,
        userRole: user.role,
        userId: user.id,
        details: `Deleted PO ${removed.orderNumber} (${removed.buyerName})`,
        changes: [
          {
            field: 'status',
            fieldLabel: 'Status',
            oldValue: removed.status || 'ACTIVE',
            newValue: 'DELETED',
          },
        ],
      });
    }

    this.broadcast({
      type: 'BUYER_ORDER_DELETED',
      id: removed.id,
      orderNumber: removed.orderNumber,
      user: user?.name || 'System',
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  // --- Production Records (Floor Output) ---
  public getProductionRecords(): ProductionOrder[] {
    return [...this.productionRecords];
  }

  public upsertProductionRecord(record: ProductionOrder, user?: UserSession): ProductionOrder {
    const index = this.productionRecords.findIndex((r) => r.id === record.id);
    const existingRecord = index >= 0 ? { ...this.productionRecords[index] } : null;
    let saved: ProductionOrder;
    if (index >= 0) {
      saved = { ...this.productionRecords[index], ...record };
      this.productionRecords[index] = saved;
    } else {
      saved = { ...record, id: record.id || generateEntityId('pr') };
      this.productionRecords.unshift(saved);
    }

    // Clear zero-state flag whenever a real production record is created or saved
    if (this.modulesData._is_zero_state || this.modulesData.system_zero_state) {
      delete this.modulesData._is_zero_state;
      delete this.modulesData.system_zero_state;
    }
    this.modulesData.production_records = this.productionRecords;

    this.persistToDisk();

    mysqlManager.upsertProductionRecord(saved).catch((err) => {
      console.error('[MySQL Error] Failed upserting production record:', err);
    });

    if (user) {
      const changes = diffRecordFields(existingRecord, saved);
      const topDiff = changes
        .slice(0, 3)
        .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
        .join(', ');
      this.addAuditLog({
        action: existingRecord ? (changes.some((c) => c.field === 'status') ? 'STATUS_CHANGE' : 'UPDATE') : 'CREATE',
        entity: 'ProductionOrder',
        entityId: saved.id,
        entityCode: saved.orderNumber,
        moduleName: 'Production & Quality',
        performedBy: user.name,
        userRole: user.role,
        userId: user.id,
        details: existingRecord
          ? `Updated Production record ${saved.orderNumber} (${saved.section || saved.sewingLine})${topDiff ? ` — ${topDiff}` : ''}`
          : `Created Production record ${saved.orderNumber} (${saved.section || saved.sewingLine})`,
        changes: changes.slice(0, 25),
      });
    }

    this.broadcast({
      type: 'PRODUCTION_RECORD_UPSERTED',
      record: saved,
      user: user?.name || 'System',
      timestamp: new Date().toISOString(),
    });

    return saved;
  }

  public deleteProductionRecord(id: string, user?: UserSession): boolean {
    let index = this.productionRecords.findIndex((r) => r.id === id);
    if (index === -1) {
      // Fallback only if legacy caller passed an orderNumber when ID doesn't match
      index = this.productionRecords.findIndex((r) => r.orderNumber === id);
    }
    if (index === -1) return false;

    const removed = this.productionRecords[index];
    this.productionRecords.splice(index, 1);
    this.modulesData.production_records = this.productionRecords;
    this.persistToDisk();

    mysqlManager.deleteProductionRecord(removed.id).catch((err) => {
      console.error('[MySQL Error] Failed deleting production record from MySQL:', err);
    });

    if (user) {
      this.addAuditLog({
        action: 'DELETE_PRODUCTION_RECORD',
        entity: 'ProductionOrder',
        entityId: removed.id,
        entityCode: removed.orderNumber,
        moduleName: 'Production & Quality',
        performedBy: user.name,
        userRole: user.role,
        userId: user.id,
        details: `Deleted production record ${removed.orderNumber} (${removed.buyer})`,
        changes: [
          {
            field: 'status',
            fieldLabel: 'Status',
            oldValue: removed.status || 'ACTIVE',
            newValue: 'DELETED',
          },
        ],
      });
    }

    this.broadcast({
      type: 'PRODUCTION_RECORD_DELETED',
      id: removed.id,
      orderNumber: removed.orderNumber,
      user: user?.name || 'System',
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  // --- Inventory Operations ---
  public getInventory(): InventoryItem[] {
    return [...this.inventory];
  }

  public getInventoryItem(id: string): InventoryItem | undefined {
    return this.inventory.find((item) => item.id === id);
  }

  public updateInventoryItem(
    id: string,
    updates: Partial<Omit<InventoryItem, 'id' | 'createdAt'>>,
    user: UserSession
  ): InventoryItem {
    const index = this.inventory.findIndex((item) => item.id === id);
    const nowIso = new Date().toISOString();

    if (index === -1) {
      // Upsert gracefully if item existed on client/legacy cache before host sync
      const created: InventoryItem = {
        id,
        sku: updates.sku || `SKU-${id.slice(-6).toUpperCase()}`,
        category: updates.category || 'FABRIC',
        styleNumber: updates.styleNumber || 'GENERAL-STOCK',
        fabricType: updates.fabricType || 'Raw Material Item',
        color: updates.color || 'Standard',
        batchLot: updates.batchLot || 'LOT-001',
        rollCount: Number(updates.rollCount) || 0,
        quantityMeters: Number(updates.quantityMeters) || 0,
        unit: updates.unit || 'Meters',
        qualityGrade: updates.qualityGrade || 'PENDING',
        warehouseLocation: updates.warehouseLocation || 'WH-R01-B01',
        status: updates.status || 'IN_STOCK',
        unitCost: Number(updates.unitCost) || 0,
        supplierName: updates.supplierName,
        poNumber: updates.poNumber,
        buyerOrderId: updates.buyerOrderId,
        buyerName: updates.buyerName,
        bomItemId: updates.bomItemId,
        linkedOrderNumber: updates.linkedOrderNumber,
        ...updates,
        updatedBy: user.name,
        createdAt: nowIso,
        lastUpdatedAt: nowIso,
      };
      this.inventory.unshift(created);
      this.persistToDisk();
      mysqlManager.upsertInventoryItem(created).catch((err) => {
        console.error('[MySQL Error] Failed upserting inventory item:', err);
      });
      firebaseSyncManager.scheduleAutoSyncRecords('inventory_items', [created]);
      this.broadcast({
        type: 'STOCK_UPDATED',
        item: created,
        user: user.name,
        timestamp: nowIso,
      });
      return created;
    }

    const previous = this.inventory[index];
    const updated: InventoryItem = {
      ...previous,
      ...updates,
      updatedBy: user.name,
      lastUpdatedAt: nowIso,
    };

    this.inventory[index] = updated;
    this.persistToDisk();
    firebaseSyncManager.scheduleAutoSyncRecords('inventory_items', [updated]);

    // Async commit to MySQL
    mysqlManager.upsertInventoryItem(updated).catch((err) => {
      console.error('[MySQL Error] Failed updating inventory item:', err);
    });

    // Log audit with exact field-level changes
    const changes = diffRecordFields(previous, updated);
    const topDiff = changes
      .slice(0, 3)
      .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
      .join(', ');
    this.addAuditLog({
      action: changes.some((c) => c.field === 'qualityGrade')
        ? 'GRADE_CHANGE'
        : changes.some((c) => c.field === 'status')
          ? 'STATUS_CHANGE'
          : 'STOCK_UPDATE',
      entity: 'InventoryItem',
      entityId: id,
      entityCode: updated.sku,
      moduleName: 'Raw Material Inventory',
      performedBy: user.name,
      userRole: user.role,
      userId: user.id,
      details: `Updated SKU ${updated.sku}${topDiff ? ` — ${topDiff}` : ` (Now ${updated.quantityMeters}m / ${updated.rollCount} rolls)`}`,
      changes: changes.slice(0, 25),
    });

    // Broadcast real-time event to all connected users
    this.broadcast({
      type: 'STOCK_UPDATED',
      item: updated,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  public batchUpdateGrade(
    ids: string[],
    grade: QualityGrade,
    user: UserSession
  ): InventoryItem[] {
    const updatedItems: InventoryItem[] = [];
    const previousGrades = new Map<string, QualityGrade>();

    this.inventory = this.inventory.map((item) => {
      if (ids.includes(item.id)) {
        previousGrades.set(item.id, item.qualityGrade);
        const updated = {
          ...item,
          qualityGrade: grade,
          updatedBy: user.name,
          lastUpdatedAt: new Date().toISOString(),
        };
        updatedItems.push(updated);
        return updated;
      }
      return item;
    });

    this.persistToDisk();

    // Async batch update in MySQL
    mysqlManager.batchUpdateGrade(ids, grade, user.name).catch((err) => {
      console.error('[MySQL Error] Failed batch update in MySQL:', err);
    });

    for (const updatedItem of updatedItems) {
      const oldGrade = previousGrades.get(updatedItem.id) || 'PENDING';
      this.addAuditLog({
        action: 'GRADE_CHANGE',
        entity: 'InventoryItem',
        entityId: updatedItem.id,
        entityCode: updatedItem.sku,
        moduleName: 'Raw Material Inventory',
        performedBy: user.name,
        userRole: user.role,
        userId: user.id,
        details: `Batch grade updated for SKU ${updatedItem.sku}: Quality Grade: ${oldGrade} → ${grade}`,
        changes: [
          {
            field: 'qualityGrade',
            fieldLabel: 'Quality Grade',
            oldValue: oldGrade,
            newValue: grade,
          },
        ],
      });
    }

    this.broadcast({
      type: 'BATCH_GRADE_CHANGED',
      ids,
      grade,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    return updatedItems;
  }

  public addInventoryItem(
    item: Omit<InventoryItem, 'id' | 'createdAt' | 'lastUpdatedAt'> & { id?: string },
    user: UserSession
  ): InventoryItem {
    const requestedId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
    const hasCollision = requestedId ? this.inventory.some((i) => i.id === requestedId) : false;
    const newItem: InventoryItem = {
      ...item,
      id: requestedId && !hasCollision ? requestedId : generateEntityId('inv'),
      updatedBy: user.name,
      createdAt: new Date().toISOString(),
      lastUpdatedAt: new Date().toISOString(),
    };

    this.inventory.unshift(newItem);
    this.persistToDisk();

    // Async commit to MySQL
    mysqlManager.upsertInventoryItem(newItem).catch((err) => {
      console.error('[MySQL Error] Failed adding inventory item to MySQL:', err);
    });

    this.addAuditLog({
      action: 'CREATE',
      entity: 'InventoryItem',
      entityId: newItem.id,
      entityCode: newItem.sku,
      moduleName: 'Raw Material Inventory',
      performedBy: user.name,
      userRole: user.role,
      userId: user.id,
      details: `Inward stock registered for SKU ${newItem.sku} (${newItem.quantityMeters} ${newItem.unit || 'Meters'})`,
      changes: diffRecordFields(null, newItem).slice(0, 20),
    });
    firebaseSyncManager.scheduleAutoSyncRecords('inventory_items', [newItem]);

    this.broadcast({
      type: 'STOCK_UPDATED',
      item: newItem,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    return newItem;
  }

  public deleteInventoryItem(id: string, user: UserSession): boolean {
    const idx = this.inventory.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    const [removed] = this.inventory.splice(idx, 1);
    this.persistToDisk();

    mysqlManager.deleteInventoryItem(id).catch((err) => {
      console.error('[MySQL Error] Failed deleting inventory item from MySQL:', err);
    });
    firebaseSyncManager.scheduleAutoSyncRecords('inventory_items', [], [id]);

    this.addAuditLog({
      action: 'DELETE',
      entity: 'InventoryItem',
      entityId: id,
      entityCode: removed.sku,
      moduleName: 'Raw Material Inventory',
      performedBy: user.name,
      userRole: user.role,
      userId: user.id,
      details: `Deleted inventory item SKU ${removed.sku} (${removed.fabricType})`,
      changes: [
        {
          field: 'status',
          fieldLabel: 'Status',
          oldValue: removed.status || 'IN_STOCK',
          newValue: 'DELETED',
        },
      ],
    });

    this.broadcast({
      type: 'INVENTORY_DELETED',
      itemId: id,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  // --- QMS Inspection Operations ---
  public getInspections(): InspectionRecord[] {
    return [...this.inspections];
  }

  public addInspection(
    data: Omit<InspectionRecord, 'id' | 'createdAt' | 'inspectionCode'> & {
      id?: string;
      inspectionCode?: string;
    },
    user: UserSession
  ): InspectionRecord {
    const requestedId = typeof data.id === 'string' && data.id.trim() ? data.id.trim() : '';
    const idExists = requestedId ? this.inspections.some((i) => i.id === requestedId) : false;
    const code =
      typeof data.inspectionCode === 'string' && data.inspectionCode.trim()
        ? data.inspectionCode.trim()
        : `QMS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const lot = Number(data.lotQuantity) || 0;
    const ord = Number(data.orderQuantity) || 0;
    const diff = lot - ord;
    const newRecord: InspectionRecord = {
      ...data,
      lotQuantity: lot,
      orderQuantity: ord,
      excessQuantity:
        data.excessQuantity !== undefined && data.excessQuantity !== null && Number(data.excessQuantity) > 0
          ? Number(data.excessQuantity)
          : (diff > 0 ? diff : 0),
      shortQuantity:
        data.shortQuantity !== undefined && data.shortQuantity !== null && Number(data.shortQuantity) > 0
          ? Number(data.shortQuantity)
          : (diff < 0 ? Math.abs(diff) : 0),
      quantityVariance:
        data.quantityVariance !== undefined && data.quantityVariance !== null
          ? Number(data.quantityVariance)
          : diff,
      id: requestedId && !idExists ? requestedId : generateEntityId('insp'),
      inspectionCode: code,
      inspectorId: data.inspectorId || user.id,
      inspectorName:
        typeof data.inspectorName === 'string' && data.inspectorName.trim()
          ? data.inspectorName.trim()
          : user.name,
      createdAt: new Date().toISOString(),
    };

    this.inspections.unshift(newRecord);
    this.persistToDisk();

    // Async commit to MySQL
    mysqlManager.insertInspection(newRecord).catch((err) => {
      console.error('[MySQL Error] Failed inserting inspection to MySQL:', err);
    });
    firebaseSyncManager.scheduleAutoSyncRecords('qms_inspections', [newRecord]);

    this.addAuditLog({
      action: 'CREATE',
      entity: 'InspectionRecord',
      entityId: newRecord.id,
      entityCode: newRecord.inspectionCode,
      moduleName: 'Quality Inspections',
      performedBy: user.name,
      userRole: user.role,
      userId: user.id,
      details: `Conducted ${newRecord.stage} inspection (${newRecord.status}) for PO ${newRecord.orderNumber || newRecord.styleNumber}`,
      changes: diffRecordFields(null, newRecord).slice(0, 20),
    });

    this.broadcast({
      type: 'INSPECTION_RECORDED',
      record: newRecord,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    if (newRecord.status === 'PASSED' && isFinalInspectionRecord(newRecord)) {
      this.syncPassedInspectionOrdersStatus(newRecord, user);
    }

    return newRecord;
  }

  private syncPassedInspectionOrdersStatus(record: InspectionRecord, user: UserSession): void {
    const matchedOrders = this.buyerOrders.filter((ord) =>
      orderMatchesInspectionRecord(ord, record)
    );

    for (const ord of matchedOrders) {
      const nextOrd = applyFinalAuditPassToOrder(ord, record, user?.name || record.inspectorName);
      if (
        ord.status !== nextOrd.status ||
        ord.productionTracking?.currentStage !== nextOrd.productionTracking?.currentStage
      ) {
        this.upsertBuyerOrder(nextOrd, user);
      }
    }
  }

  public updateInspection(
    id: string,
    updates: Partial<InspectionRecord>,
    user: UserSession
  ): InspectionRecord {
    const index = this.inspections.findIndex((i) => i.id === id);
    if (index === -1) {
      throw new Error(`Inspection record ${id} not found`);
    }

    const previous = { ...this.inspections[index] };
    const updated: InspectionRecord = {
      ...previous,
      ...updates,
      id,
    };

    this.inspections[index] = updated;
    this.persistToDisk();

    mysqlManager.insertInspection(updated).catch((err) => {
      console.error('[MySQL Error] Failed updating inspection in MySQL:', err);
    });

    const changes = diffRecordFields(previous, updated);
    const topDiff = changes
      .slice(0, 3)
      .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
      .join(', ');
    this.addAuditLog({
      action: changes.some((c) => c.field === 'status') ? 'STATUS_CHANGE' : 'UPDATE_INSPECTION',
      entity: 'InspectionRecord',
      entityId: id,
      entityCode: updated.inspectionCode,
      moduleName: 'Quality Inspections',
      performedBy: user.name,
      userRole: user.role,
      userId: user.id,
      details: `Updated ${updated.inspectionCode || updated.styleNumber} (${updated.status})${topDiff ? ` — ${topDiff}` : ''}`,
      changes: changes.slice(0, 25),
    });

    this.broadcast({
      type: 'INSPECTION_RECORDED',
      record: updated,
      user: user.name,
      timestamp: new Date().toISOString(),
    });
    firebaseSyncManager.scheduleAutoSyncRecords('qms_inspections', [updated]);

    if (updated.status === 'PASSED' && isFinalInspectionRecord(updated)) {
      this.syncPassedInspectionOrdersStatus(updated, user);
    }

    return updated;
  }

  public deleteInspection(id: string, user: UserSession): boolean {
    const index = this.inspections.findIndex((i) => i.id === id);
    if (index === -1) return false;

    const removed = this.inspections[index];
    this.inspections.splice(index, 1);
    this.persistToDisk();

    mysqlManager.deleteInspection(id).catch((err) => {
      console.error('[MySQL Error] Failed deleting inspection from MySQL:', err);
    });
    firebaseSyncManager.scheduleAutoSyncRecords('qms_inspections', [], [id]);

    this.addAuditLog({
      action: 'DELETE',
      entity: 'InspectionRecord',
      entityId: id,
      entityCode: removed.inspectionCode,
      moduleName: 'Quality Inspections',
      performedBy: user.name,
      userRole: user.role,
      userId: user.id,
      details: `Deleted inspection ${removed.inspectionCode} (${removed.styleNumber})`,
      changes: [
        {
          field: 'status',
          fieldLabel: 'Status',
          oldValue: removed.status || 'ACTIVE',
          newValue: 'DELETED',
        },
      ],
    });

    this.broadcast({
      type: 'INSPECTION_DELETED',
      id,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  // --- Production Orders ---
  public getProductionOrders(): ProductionOrder[] {
    return [...this.productionOrders];
  }

  // --- Module Data Persistence (Stores any of the 30 QMS modules into MySQL) ---
  public getModuleData<T>(moduleKey: string, fallback: T): T {
    if (this.modulesData && this.modulesData[moduleKey] !== undefined) {
      return this.modulesData[moduleKey] as T;
    }
    // If the system has been reset to zero fresh start, return empty array/fallback rather than mock sample data
    if (this.isZeroState()) {
      return (Array.isArray(fallback) ? [] : fallback) as T;
    }
    return fallback;
  }

  public saveModuleData<T>(moduleKey: string, data: T, user?: UserSession): T {
    const prevRaw =
      moduleKey === 'buyer_orders'
        ? this.buyerOrders
        : moduleKey === 'production_records'
          ? this.productionRecords
          : this.modulesData[moduleKey];
    const prevArr = Array.isArray(prevRaw) ? prevRaw : [];

    this.modulesData[moduleKey] = data;

    // Clearing zero state flag when real operational records are imported or saved
    if ((this.modulesData._is_zero_state || this.modulesData.system_zero_state) && !SYSTEM_CONFIG_MODULE_KEYS.has(moduleKey)) {
      delete this.modulesData._is_zero_state;
      delete this.modulesData.system_zero_state;
    }

    if (moduleKey === 'buyer_orders' && Array.isArray(data)) {
      this.buyerOrders = data as BuyerOrder[];
    } else if (moduleKey === 'production_records' && Array.isArray(data)) {
      this.productionRecords = data as ProductionOrder[];
    }

    this.persistToDisk();

    // Async commit to MySQL module_store + row-level tables
    mysqlManager.saveModuleData(moduleKey, data).catch((err) => {
      console.error(`[MySQL Error] Failed saving module "${moduleKey}" to MySQL:`, err);
    });

    if (Array.isArray(data)) {
      const { upserts, deletes } = computeArrayDiff(prevArr, data);
      firebaseSyncManager.scheduleAutoSyncRecords(moduleKey, upserts, deletes);
      if (upserts.length > 0) {
        mysqlManager.upsertModuleRecords(moduleKey, upserts).catch((err) => {
          console.error(`[MySQL Error] Failed upserting module_records for "${moduleKey}":`, err);
        });
      }
      if (deletes.length > 0) {
        mysqlManager.deleteModuleRecords(moduleKey, deletes).catch((err) => {
          console.error(`[MySQL Error] Failed deleting module_records for "${moduleKey}":`, err);
        });
      }

      if (moduleKey === 'buyer_orders') {
        for (const bo of upserts) {
          mysqlManager.upsertBuyerOrder(bo as BuyerOrder).catch((err) => {
            console.error('[MySQL Error] Failed dual-syncing buyer order:', err);
          });
        }
        for (const id of deletes) {
          mysqlManager.deleteBuyerOrder(id).catch((err) => {
            console.error('[MySQL Error] Failed dual-deleting buyer order:', err);
          });
        }
      } else if (moduleKey === 'production_records') {
        for (const pr of upserts) {
          mysqlManager.upsertProductionRecord(pr as ProductionOrder).catch((err) => {
            console.error('[MySQL Error] Failed dual-syncing production record:', err);
          });
        }
        for (const id of deletes) {
          mysqlManager.deleteProductionRecord(id).catch((err) => {
            console.error('[MySQL Error] Failed dual-deleting production record:', err);
          });
        }
      }
    }

    const skipModuleAuditKeys = new Set([
      'erp_users_list',
      'erp_active_sessions',
      'erp_totp_root_secret',
      'system_zero_state',
      'erp_roles_matrix',
    ]);

    if (user && !skipModuleAuditKeys.has(moduleKey)) {
      const meta = getModuleMeta(moduleKey);
      if (Array.isArray(data)) {
        const prevById = new Map<string, any>();
        for (const item of prevArr) {
          if (item && typeof item === 'object' && item.id !== undefined && item.id !== null) {
            prevById.set(String(item.id), item);
          }
        }
        const { upserts, deletes } = computeArrayDiff(prevArr, data);
        for (const item of upserts.slice(0, 15)) {
          const idStr = String(item.id);
          const prevItem = prevById.get(idStr) || null;
          const changes = diffRecordFields(prevItem, item);
          if (prevItem && changes.length === 0) continue;
          const code = getRecordCode(item, idStr);
          const topDiff = changes
            .slice(0, 3)
            .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
            .join(', ');
          this.addAuditLog({
            action: prevItem ? (changes.some((c) => c.field === 'status') ? 'STATUS_CHANGE' : 'UPDATE') : 'CREATE',
            entity: meta.entity,
            entityId: idStr,
            entityCode: code,
            moduleName: meta.moduleName,
            performedBy: user.name,
            userRole: user.role,
            userId: user.id,
            details: prevItem
              ? `Updated ${code || idStr}${topDiff ? ` — ${topDiff}` : ''}`
              : `Created ${meta.moduleName} record (${code || idStr})`,
            changes: changes.slice(0, 25),
          });
        }
        for (const delId of deletes.slice(0, 15)) {
          const prevItem = prevById.get(delId);
          const code = getRecordCode(prevItem, delId);
          this.addAuditLog({
            action: 'DELETE',
            entity: meta.entity,
            entityId: delId,
            entityCode: code,
            moduleName: meta.moduleName,
            performedBy: user.name,
            userRole: user.role,
            userId: user.id,
            details: `Deleted ${meta.moduleName} record (${code || delId})`,
            changes: [
              {
                field: 'status',
                fieldLabel: 'Status',
                oldValue: prevItem?.status || 'ACTIVE',
                newValue: 'DELETED',
              },
            ],
          });
        }
      } else if (data && typeof data === 'object') {
        const prevObj = prevRaw && typeof prevRaw === 'object' && !Array.isArray(prevRaw) ? prevRaw : null;
        const changes = diffRecordFields(prevObj, data as Record<string, any>);
        if (changes.length > 0) {
          const topDiff = changes
            .slice(0, 3)
            .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
            .join(', ');
          this.addAuditLog({
            action: 'UPDATE',
            entity: meta.entity,
            entityId: moduleKey,
            entityCode: meta.moduleName,
            moduleName: meta.moduleName,
            performedBy: user.name,
            userRole: user.role,
            userId: user.id,
            details: `Updated ${meta.moduleName} — ${topDiff}`,
            changes: changes.slice(0, 25),
          });
        }
      }
    }

    this.broadcast({
      type: 'MODULE_DATA_UPDATED',
      moduleKey,
      data,
      user: user?.name || 'Central System',
      timestamp: new Date().toISOString(),
    });

    return data;
  }

  public applyModuleDelta(
    moduleKey: string,
    delta: { upserts?: any[]; deletes?: string[] },
    user?: UserSession
  ): any[] {
    const upserts = Array.isArray(delta.upserts) ? delta.upserts.filter((u) => u && typeof u === 'object') : [];
    const deletes = Array.isArray(delta.deletes) ? delta.deletes.map((d) => String(d)).filter(Boolean) : [];
    const deleteSet = new Set<string>(deletes);

    const currentRaw =
      moduleKey === 'buyer_orders'
        ? this.buyerOrders
        : moduleKey === 'production_records'
          ? this.productionRecords
          : this.modulesData[moduleKey];
    const currentArr: any[] = Array.isArray(currentRaw) ? [...currentRaw] : [];
    const prevById = new Map<string, any>();
    for (const item of currentArr) {
      if (item && typeof item === 'object' && item.id !== undefined && item.id !== null) {
        prevById.set(String(item.id), item);
      }
    }

    // 1. Remove deleted items
    let merged = currentArr.filter((item) => {
      if (!item || typeof item !== 'object' || item.id === undefined || item.id === null) return true;
      return !deleteSet.has(String(item.id));
    });

    // 2. Apply item-level upserts without overwriting concurrent edits on unrelated IDs
    const upsertMap = new Map<string, any>();
    const newlyInserted: any[] = [];
    for (const incoming of upserts) {
      if (incoming.id !== undefined && incoming.id !== null && String(incoming.id).trim() !== '') {
        upsertMap.set(String(incoming.id), incoming);
      }
    }

    const seenIds = new Set<string>();
    merged = merged.map((existing) => {
      if (existing && typeof existing === 'object' && existing.id !== undefined && existing.id !== null) {
        const idStr = String(existing.id);
        if (upsertMap.has(idStr)) {
          seenIds.add(idStr);
          return { ...existing, ...upsertMap.get(idStr) };
        }
      }
      return existing;
    });

    for (const incoming of upserts) {
      const idStr = incoming.id !== undefined && incoming.id !== null ? String(incoming.id) : '';
      if (idStr && !seenIds.has(idStr) && !deleteSet.has(idStr)) {
        seenIds.add(idStr);
        newlyInserted.push(incoming);
      }
    }

    if (newlyInserted.length > 0) {
      merged = [...newlyInserted, ...merged];
    }

    // 3. Commit merged array atomically in memory & schedule disk persistence
    this.modulesData[moduleKey] = merged;
    firebaseSyncManager.scheduleAutoSyncRecords(moduleKey, upserts, deletes);
    if ((this.modulesData._is_zero_state || this.modulesData.system_zero_state) && moduleKey !== 'system_zero_state') {
      delete this.modulesData._is_zero_state;
      delete this.modulesData.system_zero_state;
    }

    if (moduleKey === 'buyer_orders') {
      this.buyerOrders = merged as BuyerOrder[];
    } else if (moduleKey === 'production_records') {
      this.productionRecords = merged as ProductionOrder[];
    }

    this.persistToDisk();

    // 4. Async commit to MySQL module_store + row-level tables
    mysqlManager.saveModuleData(moduleKey, merged).catch((err) => {
      console.error(`[MySQL Error] Failed saving delta module "${moduleKey}" to MySQL:`, err);
    });
    if (upserts.length > 0) {
      mysqlManager.upsertModuleRecords(moduleKey, upserts).catch((err) => {
        console.error(`[MySQL Error] Failed upserting delta module_records for "${moduleKey}":`, err);
      });
    }
    if (deletes.length > 0) {
      mysqlManager.deleteModuleRecords(moduleKey, deletes).catch((err) => {
        console.error(`[MySQL Error] Failed deleting delta module_records for "${moduleKey}":`, err);
      });
    }

    if (moduleKey === 'buyer_orders') {
      for (const bo of upserts) {
        mysqlManager.upsertBuyerOrder(bo as BuyerOrder).catch((err) => {
          console.error('[MySQL Error] Failed delta-syncing buyer order:', err);
        });
      }
      for (const id of deletes) {
        mysqlManager.deleteBuyerOrder(id).catch((err) => {
          console.error('[MySQL Error] Failed delta-deleting buyer order:', err);
        });
      }
      for (const bo of upserts) {
        this.broadcast({
          type: 'BUYER_ORDER_UPSERTED',
          order: bo,
          user: user?.name || 'Central System',
          timestamp: new Date().toISOString(),
        });
      }
    } else if (moduleKey === 'production_records') {
      for (const pr of upserts) {
        mysqlManager.upsertProductionRecord(pr as ProductionOrder).catch((err) => {
          console.error('[MySQL Error] Failed delta-syncing production record:', err);
        });
      }
      for (const id of deletes) {
        mysqlManager.deleteProductionRecord(id).catch((err) => {
          console.error('[MySQL Error] Failed delta-deleting production record:', err);
        });
      }
      for (const pr of upserts) {
        this.broadcast({
          type: 'PRODUCTION_RECORD_UPSERTED',
          record: pr,
          user: user?.name || 'Central System',
          timestamp: new Date().toISOString(),
        });
      }
    }

    const skipDeltaAuditKeys = new Set([
      'erp_users_list',
      'erp_active_sessions',
      'erp_totp_root_secret',
      'system_zero_state',
      'erp_roles_matrix',
    ]);

    if (user && !skipDeltaAuditKeys.has(moduleKey)) {
      const meta = getModuleMeta(moduleKey);
      const mergedById = new Map<string, any>();
      for (const item of merged) {
        if (item && typeof item === 'object' && item.id !== undefined && item.id !== null) {
          mergedById.set(String(item.id), item);
        }
      }

      for (const incoming of upserts.slice(0, 15)) {
        const idStr = incoming.id !== undefined && incoming.id !== null ? String(incoming.id) : '';
        if (!idStr) continue;
        const prevItem = prevById.get(idStr) || null;
        const nextItem = mergedById.get(idStr) || incoming;
        const changes = diffRecordFields(prevItem, nextItem);
        if (prevItem && changes.length === 0) continue;
        const code = getRecordCode(nextItem, idStr);
        const topDiff = changes
          .slice(0, 3)
          .map((c) => `${c.fieldLabel}: ${c.oldValue ?? 'None'} → ${c.newValue}`)
          .join(', ');
        this.addAuditLog({
          action: prevItem ? (changes.some((c) => c.field === 'status') ? 'STATUS_CHANGE' : 'UPDATE') : 'CREATE',
          entity: meta.entity,
          entityId: idStr,
          entityCode: code,
          moduleName: meta.moduleName,
          performedBy: user.name,
          userRole: user.role,
          userId: user.id,
          details: prevItem
            ? `Updated ${code || idStr}${topDiff ? ` — ${topDiff}` : ''}`
            : `Created ${meta.moduleName} record (${code || idStr})`,
          changes: changes.slice(0, 25),
        });
      }

      for (const delId of deletes.slice(0, 15)) {
        const prevItem = prevById.get(delId);
        const code = getRecordCode(prevItem, delId);
        this.addAuditLog({
          action: 'DELETE',
          entity: meta.entity,
          entityId: delId,
          entityCode: code,
          moduleName: meta.moduleName,
          performedBy: user.name,
          userRole: user.role,
          userId: user.id,
          details: `Deleted ${meta.moduleName} record (${code || delId})`,
          changes: [
            {
              field: 'status',
              fieldLabel: 'Status',
              oldValue: prevItem?.status || 'ACTIVE',
              newValue: 'DELETED',
            },
          ],
        });
      }
    }

    this.broadcast({
      type: 'MODULE_DATA_UPDATED',
      moduleKey,
      data: merged,
      user: user?.name || 'Central System',
      timestamp: new Date().toISOString(),
    });

    return merged;
  }

  // --- Attachments & Media (Images, PDFs, Tech Packs, Documents) ---
  public getAttachments(filter?: {
    entityType?: string;
    entityId?: string;
    moduleKey?: string;
  }): AttachmentRecord[] {
    let result = [...this.attachments];
    if (filter?.entityType) {
      result = result.filter((a) => a.entityType.toLowerCase() === filter.entityType!.toLowerCase());
    }
    if (filter?.entityId) {
      result = result.filter((a) => a.entityId === filter.entityId);
    }
    if (filter?.moduleKey) {
      result = result.filter((a) => (a.moduleKey || '').toLowerCase() === filter.moduleKey!.toLowerCase());
    }
    return result;
  }

  public getAttachment(id: string): AttachmentRecord | undefined {
    const att = this.attachments.find((a) => a.id === id);
    if (!att) return undefined;
    if (typeof att.fileData === 'string' && att.fileData.startsWith('__DISK_FILE__:')) {
      try {
        const diskPath = getDiskAttachmentPath(att.id);
        if (fs.existsSync(diskPath)) {
          const fileData = fs.readFileSync(diskPath, 'utf-8');
          return { ...att, fileData };
        }
      } catch (err) {
        console.warn(`[Attachment Store] Failed reading disk attachment ${att.id}:`, err);
      }
    }
    return att;
  }

  public upsertAttachment(att: AttachmentRecord, user?: UserSession): AttachmentRecord {
    const cleanId = att.id || `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const fullAtt: AttachmentRecord = {
      ...att,
      id: cleanId,
      createdAt: att.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      uploadedBy: user?.name || att.uploadedBy || 'Current User',
    };

    // Externalize base64 blobs > 16 KB to disk under data/uploads/ to keep erp-central-store.json lean
    let storedAtt: AttachmentRecord = fullAtt;
    if (
      typeof fullAtt.fileData === 'string' &&
      fullAtt.fileData.startsWith('data:') &&
      fullAtt.fileData.length > 16384
    ) {
      try {
        if (!fs.existsSync(UPLOADS_DIR)) {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        const diskPath = getDiskAttachmentPath(cleanId);
        fs.writeFileSync(diskPath, fullAtt.fileData, 'utf-8');
        storedAtt = {
          ...fullAtt,
          fileData: `__DISK_FILE__:${cleanId}`,
        };
      } catch (err) {
        console.warn(`[Attachment Store] Failed externalizing ${cleanId} to disk:`, err);
      }
    }

    const index = this.attachments.findIndex((a) => a.id === storedAtt.id);
    if (index >= 0) {
      this.attachments[index] = storedAtt;
    } else {
      this.attachments.unshift(storedAtt);
    }

    this.persistToDisk();

    // Async commit full payload to MySQL attachments table
    mysqlManager.upsertAttachment(fullAtt).catch((err) => {
      console.error('[MySQL Error] Failed upserting attachment to MySQL:', err);
    });

    if (user) {
      this.addAuditLog({
        action: index >= 0 ? 'UPDATE_ATTACHMENT' : 'UPLOAD_ATTACHMENT',
        entity: 'Attachment',
        entityId: storedAtt.id,
        performedBy: user.name,
        userRole: user.role,
        details: `Stored attachment "${storedAtt.fileName}" (${storedAtt.category || 'General'}) for ${storedAtt.entityType} ${storedAtt.entityId}`,
      });
    }

    this.broadcast({
      type: 'ATTACHMENT_UPSERTED',
      attachment: storedAtt,
      user: user?.name || 'Central System',
      timestamp: new Date().toISOString(),
    });

    return fullAtt;
  }

  public deleteAttachment(id: string, user?: UserSession): boolean {
    const index = this.attachments.findIndex((a) => a.id === id);
    if (index === -1) return false;

    const removed = this.attachments[index];
    this.attachments.splice(index, 1);
    this.persistToDisk();

    try {
      const diskPath = getDiskAttachmentPath(id);
      if (fs.existsSync(diskPath)) {
        fs.unlinkSync(diskPath);
      }
    } catch {}

    mysqlManager.deleteAttachment(id).catch((err) => {
      console.error('[MySQL Error] Failed deleting attachment from MySQL:', err);
    });

    if (user) {
      this.addAuditLog({
        action: 'DELETE_ATTACHMENT',
        entity: 'Attachment',
        entityId: id,
        performedBy: user.name,
        userRole: user.role,
        details: `Deleted attachment "${removed.fileName}"`,
      });
    }

    this.broadcast({
      type: 'ATTACHMENT_DELETED',
      id,
      user: user?.name || 'Central System',
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  // --- Audit Logs ---
  public getAuditLogs(): AuditLog[] {
    return [...this.auditLogs];
  }

  public addAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'> & { id?: string; timestamp?: string }): AuditLog {
    const canonicalEntity = normalizeEntityName(log.entity);
    const meta = getModuleMeta(canonicalEntity);
    const newLog: AuditLog = {
      ...log,
      entity: canonicalEntity || log.entity,
      moduleName: log.moduleName || meta.moduleName,
      id: log.id || `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: log.timestamp || new Date().toISOString(),
    };

    const actionGroup = (act: string) => {
      const a = (act || '').toUpperCase();
      if (a === 'VIEW') return 'VIEW';
      if (a.startsWith('CREATE') || a.startsWith('ADD_') || a === 'QMS_INSPECTION') return 'CREATE';
      if (a.startsWith('DELETE')) return 'DELETE';
      return 'UPDATE';
    };

    const newGroup = actionGroup(newLog.action);
    const newTs = new Date(newLog.timestamp).getTime();

    const existingIdx = this.auditLogs.findIndex((l) => l.id === newLog.id);
    let finalLog = newLog;

    if (existingIdx >= 0) {
      const prev = this.auditLogs[existingIdx];
      finalLog = {
        ...prev,
        ...newLog,
        changes: (newLog.changes?.length ? newLog.changes : prev.changes),
      };
      this.auditLogs[existingIdx] = finalLog;
    } else if (newGroup !== 'VIEW') {
      // Deduplicate rapid double-logging between client trackEntity* and server-side store hooks
      const dupIdx = this.auditLogs.findIndex((l) => {
        if (actionGroup(l.action) !== newGroup) return false;
        if (normalizeEntityName(l.entity) !== normalizeEntityName(newLog.entity)) return false;
        if (l.entityId !== newLog.entityId) return false;
        if (Math.abs(newTs - new Date(l.timestamp).getTime()) > 4000) return false;
        const prevChanges = l.changes || [];
        const nextChanges = newLog.changes || [];
        if (prevChanges.length === 0 || nextChanges.length === 0) return true;
        return JSON.stringify(prevChanges) === JSON.stringify(nextChanges);
      });

      if (dupIdx >= 0) {
        const prev = this.auditLogs[dupIdx];
        const prevCount = prev.changes?.length || 0;
        const nextCount = newLog.changes?.length || 0;
        finalLog = {
          ...prev,
          ...(nextCount >= prevCount ? newLog : {}),
          id: prev.id,
          entityCode: newLog.entityCode || prev.entityCode,
          moduleName: newLog.moduleName || prev.moduleName,
          changes: nextCount >= prevCount ? newLog.changes : prev.changes,
          details: nextCount > prevCount ? newLog.details : prev.details || newLog.details,
        };
        this.auditLogs[dupIdx] = finalLog;
      } else {
        this.auditLogs.unshift(finalLog);
      }
    } else {
      this.auditLogs.unshift(finalLog);
    }

    if (this.auditLogs.length > 500) {
      this.auditLogs.pop();
    }
    this.persistToDisk();

    // Async commit to MySQL audit_logs
    mysqlManager.insertAuditLog(finalLog).catch((err) => {
      if (err?.code !== 'ECONNRESET' && err?.code !== 'PROTOCOL_CONNECTION_LOST') {
        console.warn('[MySQL Warning] Audit log sync deferred:', err?.message || err);
      }
    });

    // Broadcast live audit log event to all connected clients
    this.broadcast({
      type: 'AUDIT_LOG_ADDED',
      log: finalLog,
      timestamp: finalLog.timestamp,
    });

    return finalLog;
  }

  // --- Aggregated Dashboard Stats ---
  public getDashboardStats() {
    const totalInventoryMeters = this.inventory.reduce((acc, curr) => acc + curr.quantityMeters, 0);
    const totalRolls = this.inventory.reduce((acc, curr) => acc + curr.rollCount, 0);
    const gradeACount = this.inventory.filter((i) => i.qualityGrade === 'GRADE_A').length;
    const gradeAPercentage = this.inventory.length ? ((gradeACount / this.inventory.length) * 100).toFixed(1) : '0.0';

    const recentInspections = this.inspections.slice(0, 10);
    const totalInspectedSamples = recentInspections.reduce((acc, curr) => acc + curr.sampleSize, 0);
    const totalPassed = recentInspections.reduce((acc, curr) => acc + curr.passCount, 0);
    const passRate = totalInspectedSamples ? ((totalPassed / totalInspectedSamples) * 100).toFixed(1) : '98.5';

    const activeOrders = this.productionOrders.filter((po) => po.status === 'RUNNING').length;
    const avgDefectRate = (
      this.productionOrders.reduce((acc, curr) => acc + curr.defectRate, 0) / (this.productionOrders.length || 1)
    ).toFixed(2);

    return {
      totalInventoryMeters,
      totalRolls,
      gradeAPercentage,
      passRate,
      activeOrders,
      avgDefectRate,
      recentAuditLogs: this.auditLogs.slice(0, 50),
      inspectionCount: this.inspections.length,
      itemCount: this.inventory.length,
      buyerOrdersCount: this.buyerOrders.length,
      attachmentsCount: this.attachments.length,
      isZeroState: this.isZeroState(),
      databaseEngine: this.isMysqlActive() ? 'MySQL Server 8.0+ (Host PC Database)' : 'Local JSON Store (Offline Fallback)',
      isMysqlConnected: this.isMysqlActive(),
      storageFile: this.getStorageFilePath(),
      lastSync: new Date().toISOString(),
    };
  }

  public getOperationalSnapshotForCloudSync() {
    const buyerOrders =
      Array.isArray(this.modulesData.buyer_orders) && this.modulesData.buyer_orders.length > 0
        ? this.modulesData.buyer_orders
        : this.buyerOrders;
    const productionRecords =
      Array.isArray(this.modulesData.production_records) && this.modulesData.production_records.length > 0
        ? this.modulesData.production_records
        : this.productionRecords;

    return {
      buyerOrders: [...buyerOrders],
      inventory: [...this.inventory],
      inspections: [...this.inspections],
      productionRecords: [...productionRecords],
      modulesData: { ...this.modulesData },
    };
  }

  public async applyCloudPullSnapshot(
    pulled: {
      buyerOrders: any[];
      inventory: any[];
      inspections: any[];
      productionRecords: any[];
      modulesData: Record<string, any>;
    },
    user?: UserSession
  ): Promise<void> {
    if (Array.isArray(pulled.buyerOrders) && pulled.buyerOrders.length > 0) {
      this.buyerOrders = pulled.buyerOrders;
      this.modulesData.buyer_orders = pulled.buyerOrders;
    }
    if (Array.isArray(pulled.inventory) && pulled.inventory.length > 0) {
      this.inventory = pulled.inventory;
    }
    if (Array.isArray(pulled.inspections) && pulled.inspections.length > 0) {
      this.inspections = pulled.inspections;
    }
    if (Array.isArray(pulled.productionRecords) && pulled.productionRecords.length > 0) {
      this.productionRecords = pulled.productionRecords;
      this.productionOrders = pulled.productionRecords;
      this.modulesData.production_records = pulled.productionRecords;
    }

    for (const [k, v] of Object.entries(pulled.modulesData || {})) {
      if (Array.isArray(v) && v.length > 0) {
        this.modulesData[k] = v;
      }
    }

    delete this.modulesData._is_zero_state;
    delete this.modulesData.system_zero_state;
    this.persistToDisk(true);

    if (this.isMysqlActive()) {
      try {
        for (const bo of this.buyerOrders) {
          await mysqlManager.upsertBuyerOrder(bo);
        }
        for (const item of this.inventory) {
          await mysqlManager.upsertInventoryItem(item);
        }
        for (const insp of this.inspections) {
          await mysqlManager.insertInspection(insp);
        }
        for (const pr of this.productionRecords) {
          await mysqlManager.upsertProductionRecord(pr);
        }
        for (const [k, v] of Object.entries(pulled.modulesData || {})) {
          if (Array.isArray(v) && v.length > 0) {
            await mysqlManager.saveModuleData(k, v);
          }
        }
      } catch (err) {
        console.warn('[MySQL Warning] Partial mirror after Firebase pull:', err);
      }
    }

    this.broadcast({
      type: 'SYSTEM_RESET',
      mode: 'defaults',
      user: user?.name || 'Firebase Cloud Sync',
      timestamp: new Date().toISOString(),
    });
  }

  public async resetDatabase(
    mode: 'blank' | 'defaults',
    user?: UserSession
  ): Promise<{ success: boolean; message: string }> {
    // Only Administrator can reset the database
    const isSuperAdmin = !user || user?.isSuperAdmin === true || user?.role === 'Super Admin' || user?.role === 'ADMIN' || user?.role?.toLowerCase().includes('admin');
    if (!isSuperAdmin) {
      return {
        success: false,
        message: 'Access Denied: Only an Administrator has permission to reset the ERP database to zero fresh start.',
      };
    }

    // Wait for any in-flight startup MySQL sync to settle before resetting
    if (this.mysqlInitPromise) {
      try {
        await this.mysqlInitPromise;
      } catch {}
    }

    const preservedKeys = [
      'erp_users_list',
      'erp_roles_matrix',
      'erp_totp_root_secret',
      'erp_active_sessions',
      'system_settings',
      'pdf_header_settings',
      'notification_config',
      'security_settings',
      'cloud_integration',
      'appearance_settings',
      'erp_setup_state',
    ];
    const preservedConfig: Record<string, any> = {};
    for (const k of preservedKeys) {
      if (this.modulesData[k] !== undefined) {
        preservedConfig[k] = this.modulesData[k];
      }
    }

    // Ensure MySQL schema/connection is initialized if MySQL host is running
    if (!this.isMysqlActive()) {
      try {
        this.mysqlConnected = await mysqlManager.initializeSchema();
      } catch {
        this.mysqlConnected = false;
      }
    }

    if (mode === 'blank') {
      this.inventory = [];
      this.inspections = [];
      this.productionOrders = [];
      this.productionRecords = [];
      this.buyerOrders = [];
      this.attachments = [];
      this.auditLogs = [];
      this.modulesData = {
        ...preservedConfig,
        _is_zero_state: true,
        _zero_reset_at: new Date().toISOString(),
        _zero_reset_by: user?.name || 'Super Administrator',
        production_records: [],
        buyer_orders: [],
      };
      this.persistToDisk(true);

      if (this.isMysqlActive()) {
        await mysqlManager.resetDatabase('blank');
        for (const [k, v] of Object.entries(preservedConfig)) {
          await mysqlManager.saveModuleData(k, v);
        }
        await mysqlManager.saveModuleData('system_zero_state', {
          isZeroState: true,
          resetAt: new Date().toISOString(),
          resetBy: user?.name || 'Super Administrator',
        });
      }

      this.broadcast({
        type: 'SYSTEM_RESET',
        mode: 'blank',
        user: user?.name || 'Super Admin',
        timestamp: new Date().toISOString(),
      });

      return {
        success: true,
        message: 'ERP completely cleared to 0 records clean slate across all modules! Ready for authentic live factory operations.',
      };
    } else {
      let demo = buildFullDemoDataset();
      // If Firebase Firestore is configured (e.g., Netlify customer presentation), pull latest live cloud records first!
      if (firebaseSyncManager.isConfigured()) {
        try {
          const pulled = await firebaseSyncManager.pullFullSnapshot();
          if (pulled.ok && pulled.recordsLoaded > 0) {
            demo = {
              buyerOrders: pulled.buyerOrders.length > 0 ? pulled.buyerOrders : demo.buyerOrders,
              inventory: pulled.inventory.length > 0 ? pulled.inventory : demo.inventory,
              inspections: pulled.inspections.length > 0 ? pulled.inspections : demo.inspections,
              productionOrders:
                pulled.productionRecords.length > 0 ? pulled.productionRecords : demo.productionOrders,
              productionRecords:
                pulled.productionRecords.length > 0 ? pulled.productionRecords : demo.productionRecords,
              auditLogs: [],
              modulesData: {
                ...demo.modulesData,
                ...pulled.modulesData,
              },
            };
          }
        } catch (fbErr: any) {
          console.warn('[ERP Host Firebase] Demo pull fallback to local snapshot:', fbErr?.message || fbErr);
        }
      }
      this.buyerOrders = demo.buyerOrders;
      this.inventory = demo.inventory;
      this.inspections = demo.inspections;
      this.productionOrders = demo.productionOrders;
      this.productionRecords = demo.productionRecords;
      this.auditLogs = demo.auditLogs;
      this.attachments = [];
      this.modulesData = {
        ...demo.modulesData,
        ...preservedConfig,
      };
      delete this.modulesData._is_zero_state;
      delete this.modulesData.system_zero_state;
      this.persistToDisk(true);

      if (this.isMysqlActive()) {
        await mysqlManager.resetDatabase('defaults');
        await mysqlManager.seedIfEmpty({
          buyerOrders: this.buyerOrders,
          productionRecords: this.productionRecords,
          inventory: this.inventory,
          inspections: this.inspections,
          productionOrders: this.productionOrders,
          auditLogs: this.auditLogs,
          modulesData: this.modulesData,
        });
      }

      this.broadcast({
        type: 'SYSTEM_RESET',
        mode: 'defaults',
        user: user?.name || 'Super Admin',
        timestamp: new Date().toISOString(),
      });

      return {
        success: true,
        message: `Full ERP Demo Dataset loaded (${this.buyerOrders.length} Buyer Orders, ${this.inventory.length} Inventory Batches, ${this.productionRecords.length} Floor Records, ${this.inspections.length} Inspections, and all QMS modules)!`,
      };
    }
  }
}

// Global persistent instance in Node runtime
const globalForErp = globalThis as unknown as { erpStore?: ErpDataStore };
if (!globalForErp.erpStore || !(globalForErp.erpStore as any).applyModuleDelta) {
  globalForErp.erpStore = new ErpDataStore();
}
export const erpStore = globalForErp.erpStore;

