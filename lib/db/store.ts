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
import { MOCK_BUYER_ORDERS } from './modules-mock-data';
import { INITIAL_INVENTORY, INITIAL_INSPECTIONS, INITIAL_PRODUCTION_ORDERS } from './mock-data';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');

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

  constructor() {
    // 1. Instantly load from local disk so in-memory cache is ready for incoming requests
    this.loadFromDisk();
    // 2. Asynchronously initialize MySQL, create tables if needed, and sync data
    this.initMysqlSync();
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
    this.inspections = (central.inspections !== undefined ? central.inspections : []).filter((i: any) => !i.id?.startsWith('insp-10'));
    this.productionOrders = (central.productionOrders !== undefined ? central.productionOrders : []).filter((p: any) => !p.id?.startsWith('po-rec-'));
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
      this.productionRecords = this.modulesData.production_records.filter((p: any) => !p.id?.startsWith('po-rec-'));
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

  public async initMysqlSync(): Promise<void> {
    if (this.isSyncingMysql) return;
    this.isSyncingMysql = true;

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
      }
    } catch (err: any) {
      this.mysqlConnected = false;
      console.warn('[ERP Host MySQL] MySQL sync deferred:', err.message);
    } finally {
      this.isSyncingMysql = false;
    }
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
      this.addAuditLog({
        action: index >= 0 ? 'UPDATE_BUYER_ORDER' : 'CREATE_BUYER_ORDER',
        entity: 'BuyerOrder',
        entityId: savedOrder.id,
        performedBy: user.name,
        userRole: user.role,
        details: `${index >= 0 ? 'Updated' : 'Created'} PO ${savedOrder.orderNumber} (${savedOrder.buyerName} - ${savedOrder.styleNumber}) with WIP Tracking`,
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
        performedBy: user.name,
        userRole: user.role,
        details: `Deleted PO ${removed.orderNumber} (${removed.buyerName})`,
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
        performedBy: user.name,
        userRole: user.role,
        details: `Deleted production record ${removed.orderNumber} (${removed.buyer})`,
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

    // Async commit to MySQL
    mysqlManager.upsertInventoryItem(updated).catch((err) => {
      console.error('[MySQL Error] Failed updating inventory item:', err);
    });

    // Log audit
    this.addAuditLog({
      action: 'STOCK_UPDATE',
      entity: 'InventoryItem',
      entityId: id,
      performedBy: user.name,
      userRole: user.role,
      details: `Updated ${Object.keys(updates).join(', ')} on SKU ${updated.sku} (Now ${updated.quantityMeters}m / ${updated.rollCount} rolls)`,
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

    this.inventory = this.inventory.map((item) => {
      if (ids.includes(item.id)) {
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

    this.addAuditLog({
      action: 'BATCH_GRADE_UPDATE',
      entity: 'InventoryItem',
      entityId: ids.join(','),
      performedBy: user.name,
      userRole: user.role,
      details: `Batch changed grade to ${grade} for ${ids.length} fabric batches`,
    });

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
      action: 'ADD_INVENTORY',
      entity: 'InventoryItem',
      entityId: newItem.id,
      performedBy: user.name,
      userRole: user.role,
      details: `Inward stock registered for SKU ${newItem.sku} (${newItem.quantityMeters} ${newItem.unit || 'Meters'})`,
    });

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

    this.addAuditLog({
      action: 'DELETE_INVENTORY',
      entity: 'InventoryItem',
      entityId: id,
      performedBy: user.name,
      userRole: user.role,
      details: `Deleted inventory item SKU ${removed.sku} (${removed.fabricType})`,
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
      inspectorId: user.id,
      inspectorName: user.name,
      createdAt: new Date().toISOString(),
    };

    this.inspections.unshift(newRecord);
    this.persistToDisk();

    // Async commit to MySQL
    mysqlManager.insertInspection(newRecord).catch((err) => {
      console.error('[MySQL Error] Failed inserting inspection to MySQL:', err);
    });

    this.addAuditLog({
      action: 'QMS_INSPECTION',
      entity: 'InspectionRecord',
      entityId: newRecord.id,
      performedBy: user.name,
      userRole: user.role,
      details: `Conducted ${newRecord.stage} inspection (${newRecord.status}) on Lot ${newRecord.lotNumber}`,
    });

    this.broadcast({
      type: 'INSPECTION_RECORDED',
      record: newRecord,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

    return newRecord;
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

    const updated: InspectionRecord = {
      ...this.inspections[index],
      ...updates,
      id,
    };

    this.inspections[index] = updated;
    this.persistToDisk();

    mysqlManager.insertInspection(updated).catch((err) => {
      console.error('[MySQL Error] Failed updating inspection in MySQL:', err);
    });

    this.addAuditLog({
      action: 'UPDATE_INSPECTION',
      entity: 'InspectionRecord',
      entityId: id,
      performedBy: user.name,
      userRole: user.role,
      details: `Updated ${updated.inspectionType || ''} inspection (${updated.status}) for ${updated.styleNumber}`,
    });

    this.broadcast({
      type: 'INSPECTION_RECORDED',
      record: updated,
      user: user.name,
      timestamp: new Date().toISOString(),
    });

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

    this.addAuditLog({
      action: 'DELETE_INSPECTION',
      entity: 'InspectionRecord',
      entityId: id,
      performedBy: user.name,
      userRole: user.role,
      details: `Deleted inspection ${removed.inspectionCode} (${removed.styleNumber})`,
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

    // Clearing zero state flag when real records are imported or saved
    if ((this.modulesData._is_zero_state || this.modulesData.system_zero_state) && moduleKey !== 'system_zero_state') {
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

    if (user) {
      this.addAuditLog({
        action: 'MODULE_DATA_UPDATE',
        entity: moduleKey,
        entityId: moduleKey,
        performedBy: user.name,
        userRole: user.role,
        details: `Updated data for module ${moduleKey}`,
      });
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

    if (user) {
      this.addAuditLog({
        action: 'MODULE_DELTA_UPDATE',
        entity: moduleKey,
        entityId: upserts[0]?.id ? String(upserts[0].id) : deletes[0] || moduleKey,
        performedBy: user.name,
        userRole: user.role,
        details: `Applied delta update to ${moduleKey} (+${upserts.length} upserts, -${deletes.length} deletes)`,
      });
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
    const newLog: AuditLog = {
      ...log,
      id: log.id || `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: log.timestamp || new Date().toISOString(),
    };
    const existingIdx = this.auditLogs.findIndex((l) => l.id === newLog.id);
    if (existingIdx >= 0) {
      this.auditLogs[existingIdx] = newLog;
    } else {
      this.auditLogs.unshift(newLog);
    }
    if (this.auditLogs.length > 500) {
      this.auditLogs.pop();
    }
    this.persistToDisk();

    // Async commit to MySQL audit_logs
    mysqlManager.insertAuditLog(newLog).catch((err) => {
      if (err?.code !== 'ECONNRESET' && err?.code !== 'PROTOCOL_CONNECTION_LOST') {
        console.warn('[MySQL Warning] Audit log sync deferred:', err?.message || err);
      }
    });

    // Broadcast live audit log event to all connected clients
    this.broadcast({
      type: 'AUDIT_LOG_ADDED',
      log: newLog,
      timestamp: newLog.timestamp,
    });

    return newLog;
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

    if (mode === 'blank') {
      this.inventory = [];
      this.inspections = [];
      this.productionOrders = [];
      this.productionRecords = [];
      this.buyerOrders = [];
      this.attachments = [];
      this.modulesData = {
        _is_zero_state: true,
        _zero_reset_at: new Date().toISOString(),
        _zero_reset_by: user?.name || 'Super Administrator',
        production_records: [],
        buyer_orders: [],
      };
      this.persistToDisk(true);

      if (this.isMysqlActive()) {
        await mysqlManager.resetDatabase('blank');
        await mysqlManager.saveModuleData('system_zero_state', {
          isZeroState: true,
          resetAt: new Date().toISOString(),
          resetBy: user?.name || 'Super Administrator',
        });
      }

      this.addAuditLog({
        action: 'SUPER_ADMIN_RESET_ZERO',
        entity: 'SystemStore',
        entityId: 'global',
        performedBy: user?.name || 'Super Administrator',
        userRole: user?.role || 'Super Admin',
        details: 'ERP purged to 0 records clean slate by Super Administrator. All modules, records, and attachments wiped for fresh live factory start.',
      });

      this.broadcast({
        type: 'SYSTEM_RESET',
        mode: 'blank',
        user: user?.name || 'Super Admin',
        timestamp: new Date().toISOString(),
      });

      return { success: true, message: 'ERP completely cleared to 0 records fresh start! Ready for authentic live factory operations.' };
    } else {
      this.buyerOrders = [...MOCK_BUYER_ORDERS];
      this.inventory = [...INITIAL_INVENTORY];
      this.inspections = [...INITIAL_INSPECTIONS];
      this.productionOrders = [...INITIAL_PRODUCTION_ORDERS];
      this.productionRecords = [...INITIAL_PRODUCTION_ORDERS];
      this.attachments = [];
      delete this.modulesData._is_zero_state;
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

      this.addAuditLog({
        action: 'SYSTEM_RESET_DEFAULTS',
        entity: 'SystemStore',
        entityId: 'global',
        performedBy: user?.name || 'Administrator',
        userRole: user?.role || 'ADMIN',
        details: 'ERP restored to factory sample baseline defaults.',
      });

      this.broadcast({
        type: 'SYSTEM_RESET',
        mode: 'defaults',
        user: user?.name || 'Super Admin',
        timestamp: new Date().toISOString(),
      });

      return { success: true, message: 'ERP reset to factory baseline defaults.' };
    }
  }
}

// Global persistent instance in Node runtime
const globalForErp = globalThis as unknown as { erpStore?: ErpDataStore };
if (!globalForErp.erpStore || !(globalForErp.erpStore as any).applyModuleDelta) {
  globalForErp.erpStore = new ErpDataStore();
}
export const erpStore = globalForErp.erpStore;

