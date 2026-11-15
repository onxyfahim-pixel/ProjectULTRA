import fs from 'fs';
import path from 'path';
import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  AuditLog,
  AttachmentRecord,
} from '../types/erp';
import {
  INITIAL_INVENTORY,
  INITIAL_INSPECTIONS,
  INITIAL_PRODUCTION_ORDERS,
  INITIAL_AUDIT_LOGS,
} from './mock-data';

export interface CentralErpData {
  version: number;
  lastSavedAt: string;
  hostSystem: string;
  inventory: InventoryItem[];
  inspections: InspectionRecord[];
  productionOrders: ProductionOrder[];
  auditLogs: AuditLog[];
  modulesData: Record<string, any>;
  attachments?: AttachmentRecord[];
}

// Data directory on the host PC
const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'erp-central-store.json');

export class CentralStorageManager {
  private static isInitialized = false;
  private static pendingData: CentralErpData | null = null;
  private static saveTimer: NodeJS.Timeout | null = null;
  private static isWritingAsync: boolean = false;
  private static exitHookRegistered: boolean = false;

  private static ensureDirectory() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
    } catch {
      // In serverless read-only environment, ignore
    }
  }

  public static getDataFilePath(): string {
    return DATA_FILE;
  }

  public static scheduleSaveCentralData(data: CentralErpData, debounceMs = 250): void {
    this.pendingData = {
      ...data,
      lastSavedAt: new Date().toISOString(),
    };

    if (!this.exitHookRegistered && typeof process !== 'undefined') {
      this.exitHookRegistered = true;
      process.once('exit', () => {
        this.flushSync();
      });
    }

    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }

    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flushAsync();
    }, debounceMs);

    if (this.saveTimer.unref) {
      this.saveTimer.unref();
    }
  }

  public static async flushAsync(): Promise<void> {
    if (this.isWritingAsync || !this.pendingData) return;
    this.isWritingAsync = true;

    try {
      this.ensureDirectory();
      while (this.pendingData !== null) {
        const snapshot = this.pendingData;
        this.pendingData = null;

        const content = JSON.stringify(snapshot, null, 2);
        const tempFile = `${DATA_FILE}.tmp.${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        try {
          await fs.promises.writeFile(tempFile, content, 'utf-8');
          try {
            await fs.promises.rename(tempFile, DATA_FILE);
          } catch {
            // Fallback for Windows transient file lock during rename
            await fs.promises.copyFile(tempFile, DATA_FILE);
            await fs.promises.unlink(tempFile).catch(() => {});
          }
        } catch (err) {
          console.warn('Warning: Async central storage flush failed:', err);
          await fs.promises.unlink(tempFile).catch(() => {});
        }
      }
    } finally {
      this.isWritingAsync = false;
      if (this.pendingData !== null) {
        void this.flushAsync();
      }
    }
  }

  public static flushSync(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.pendingData !== null) {
      const snapshot = this.pendingData;
      this.pendingData = null;
      this.saveCentralData(snapshot);
    }
  }

  public static loadCentralData(): CentralErpData {
    this.flushSync();
    this.ensureDirectory();

    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as CentralErpData;
        if (parsed.modulesData?._is_zero_state) {
          return {
            version: parsed.version || 2,
            lastSavedAt: parsed.lastSavedAt || new Date().toISOString(),
            hostSystem: parsed.hostSystem || 'Garments QMS ERP Host Center (MySQL Dual-Engine)',
            inventory: [],
            inspections: [],
            productionOrders: [],
            auditLogs: parsed.auditLogs || [],
            modulesData: parsed.modulesData,
            attachments: [],
          };
        }

        if (
          Array.isArray(parsed.inventory) &&
          Array.isArray(parsed.inspections) &&
          Array.isArray(parsed.productionOrders)
        ) {
          let needsUpdate = false;

          // 1. Purge legacy mock data (po-201 to po-206, po-209, and po-rec-XX)
          const LEGACY_PO_IDS = new Set(['po-201', 'po-202', 'po-203', 'po-204', 'po-205', 'po-206', 'po-209']);
          const filteredProductionOrders = parsed.productionOrders.filter(
            (p) => !LEGACY_PO_IDS.has(p.id) && !p.id.startsWith('po-20') && !p.id.startsWith('po-rec-')
          );
          if (filteredProductionOrders.length !== parsed.productionOrders.length) {
            parsed.productionOrders = filteredProductionOrders;
            needsUpdate = true;
          }

          // 2. Purge legacy mock inspections (insp-101 to insp-108)
          const filteredInspections = parsed.inspections.filter(
            (i) => !i.id.startsWith('insp-10')
          );
          if (filteredInspections.length !== parsed.inspections.length) {
            parsed.inspections = filteredInspections;
            needsUpdate = true;
          }

          // 3. For any remaining inspections without explicit quantities, reconcile from sizeBreakdown or PO
          parsed.inspections.forEach((r) => {
            let changed = false;
            if (!r.orderNumber && (r as any).poNumber) {
              r.orderNumber = (r as any).poNumber;
              changed = true;
            }
            if (r.orderQuantity === undefined || r.orderQuantity === null || r.orderQuantity === 0) {
              if (r.sizeBreakdown && r.sizeBreakdown.length > 0) {
                r.orderQuantity = r.sizeBreakdown.reduce((sum, s) => sum + (Number(s.orderQuantity) || 0), 0);
              } else if (r.combinedOrders && r.combinedOrders.length > 0) {
                r.orderQuantity = r.combinedOrders.reduce((sum, c) => sum + (Number(c.orderQuantity) || 0), 0);
              } else {
                const po = r.orderNumber || (r as any).poNumber;
                if (po === 'PO-HM-99201') r.orderQuantity = 45000;
                else if (po === 'PO-ZARA-4482' || po?.includes('PO-ZR')) r.orderQuantity = 28000;
                else if (po === 'PO-PVH-7729' || po === 'PO-TH-1190') r.orderQuantity = 32000;
                else if (po === 'PO-LEV-1109' || po === 'PO-LS-5519') r.orderQuantity = 15000;
                else if (po === 'PO-DEC-3310') r.orderQuantity = 60000;
                else r.orderQuantity = 10000;
              }
              changed = true;
            }
            if (r.lotQuantity === undefined || r.lotQuantity === null || r.lotQuantity === 0) {
              if (r.sizeBreakdown && r.sizeBreakdown.length > 0) {
                r.lotQuantity = r.sizeBreakdown.reduce((sum, s) => sum + (Number(s.inspectedQuantity) || 0), 0);
              } else {
                const st = r.inspectionType || (r.stage === 'FINISHING_PACKING' ? 'FINAL' : 'INLINE');
                if (st === 'FINAL') {
                  r.lotQuantity = r.orderQuantity;
                } else if (st === 'PRE_FINAL') {
                  r.lotQuantity = Math.round(r.orderQuantity * 0.7);
                } else {
                  r.lotQuantity = Math.round(r.orderQuantity * 0.3);
                }
              }
              changed = true;
            }
            const diff = (r.lotQuantity || 0) - (r.orderQuantity || 0);
            if (r.excessQuantity === undefined || r.shortQuantity === undefined || r.quantityVariance === undefined) {
              r.excessQuantity = diff > 0 ? diff : 0;
              r.shortQuantity = diff < 0 ? Math.abs(diff) : 0;
              r.quantityVariance = diff;
              changed = true;
            }
            if (changed) needsUpdate = true;
          });

          if (needsUpdate) {
            this.saveCentralData(parsed);
          }

          return parsed;
        }
      } catch (err) {
        console.error('Failed reading existing ERP database file, resetting from seed:', err);
      }
    }

    // Default initial seed data if not yet created or corrupted
    const initialData: CentralErpData = {
      version: 1,
      lastSavedAt: new Date().toISOString(),
      hostSystem: 'Garments QMS ERP Host Center',
      inventory: [...INITIAL_INVENTORY],
      inspections: [...INITIAL_INSPECTIONS],
      productionOrders: [...INITIAL_PRODUCTION_ORDERS],
      auditLogs: [...INITIAL_AUDIT_LOGS],
      modulesData: {},
    };

    this.saveCentralData(initialData);
    return initialData;
  }

  public static saveCentralData(data: CentralErpData): void {
    try {
      this.ensureDirectory();
      const updatedData: CentralErpData = {
        ...data,
        lastSavedAt: new Date().toISOString(),
      };

      const content = JSON.stringify(updatedData, null, 2);
      try {
        fs.writeFileSync(DATA_FILE, content, 'utf-8');
      } catch {
        // Fallback with temp file if directly locked
        const tempFile = `${DATA_FILE}.tmp.${Date.now()}`;
        fs.writeFileSync(tempFile, content, 'utf-8');
        try {
          fs.copyFileSync(tempFile, DATA_FILE);
          fs.unlinkSync(tempFile);
        } catch {
          // Ignore transient lock during concurrent static generation
        }
      }
    } catch (err) {
      console.warn('Warning: Could not save ERP data to central host disk:', err);
    }
  }
}
