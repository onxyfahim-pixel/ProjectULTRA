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
import { buildFullDemoDataset } from './demo-seed-bundle';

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

// Data directory: local host PC `data/` folder, or writable `/tmp` on serverless (Netlify/Vercel/Lambda)
const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
);
const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'garments-erp-data')
  : path.join(process.cwd(), 'data');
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

          // Reconcile any inspections without explicit quantities from sizeBreakdown or PO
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
    const demo = buildFullDemoDataset();
    const initialData: CentralErpData = {
      version: 2,
      lastSavedAt: new Date().toISOString(),
      hostSystem: 'Garments QMS ERP Host Center (MySQL Dual-Engine)',
      inventory: demo.inventory,
      inspections: demo.inspections,
      productionOrders: demo.productionOrders,
      auditLogs: demo.auditLogs,
      modulesData: demo.modulesData,
      attachments: [],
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
