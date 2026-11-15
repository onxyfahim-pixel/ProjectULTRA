'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ErpAuthProvider, useErpAuth } from '@/hooks/use-erp-auth';
import { AppearanceProvider } from '@/hooks/use-appearance';
import { useLiveSync } from '@/hooks/use-live-sync';
import { ErpHeader } from '@/components/layout/ErpHeader';
import { ErpSidebar, NavTab } from '@/components/layout/ErpSidebar';
import { LoginPage } from '@/components/auth/LoginPage';

// Core Primary Views
import { DashboardView } from '@/components/views/DashboardView';
import { InventoryView } from '@/components/views/InventoryView';
import { InspectionsView } from '@/components/views/InspectionsView';
import { ProductionView } from '@/components/views/ProductionView';
import { BuyerOrderView } from '@/components/views/BuyerOrderView';

// Specialized QMS Views (Statically imported for instant zero-chunk-error navigation)
import { PlanningAndIeView } from '@/components/views/PlanningAndIeView';
import { ReportAndAnalysisView } from '@/components/views/ReportAndAnalysisView';
import { MachineMaintenanceView } from '@/components/views/MachineMaintenanceView';
import { SubSupplierView } from '@/components/views/SubSupplierView';
import { CustomerComplaintView } from '@/components/views/CustomerComplaintView';
import { IncomingQcView } from '@/components/views/IncomingQcView';
import { DefectsLibraryView } from '@/components/views/DefectsLibraryView';
import { TestingView } from '@/components/views/TestingView';
import { CalibrationView } from '@/components/views/CalibrationView';
import { KpiManagementView } from '@/components/views/KpiManagementView';
import { QualityGoalsView } from '@/components/views/QualityGoalsView';
import { AuditView } from '@/components/views/AuditView';
import { CapaView } from '@/components/views/CapaView';
import { RootCauseAnalysisView } from '@/components/views/RootCauseAnalysisView';
import { RiskAssessmentView } from '@/components/views/RiskAssessmentView';
import { TraceabilityAuditView } from '@/components/views/TraceabilityAuditView';
import { CertificateView } from '@/components/views/CertificateView';
import { DocumentControlView } from '@/components/views/DocumentControlView';
import { SopManagementView } from '@/components/views/SopManagementView';
import { QualityManualView } from '@/components/views/QualityManualView';
import { ProcedureView } from '@/components/views/ProcedureView';
import { ProcessFlowView } from '@/components/views/ProcessFlowView';
import { OrganogramView } from '@/components/views/OrganogramView';
import { JobDescriptionView } from '@/components/views/JobDescriptionView';
import { TrainingView } from '@/components/views/TrainingView';
import { MeetingMinutesView } from '@/components/views/MeetingMinutesView';
import { PpmMeetingView } from '@/components/views/PpmMeetingView';
import { EventsView } from '@/components/views/EventsView';
import { CommunicationPortalView } from '@/components/views/CommunicationPortalView';
import { TexpediaView } from '@/components/views/TexpediaView';
import { SettingsView } from '@/components/views/SettingsView';

// Modals
import { StockAdjustModal } from '@/components/modals/StockAdjustModal';
import { NewInspectionModal } from '@/components/modals/NewInspectionModal';
import { InwardBatchModal } from '@/components/modals/InwardBatchModal';
import { BarcodeScannerModal } from '@/components/modals/BarcodeScannerModal';
import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  QualityGrade,
  ReceiveRecord,
} from '@/lib/types/erp';
import {
  INITIAL_INVENTORY,
  INITIAL_INSPECTIONS,
  INITIAL_PRODUCTION_ORDERS,
  INITIAL_RECEIVE_REGISTRY,
} from '@/lib/db/mock-data';
import { BuyerOrder } from '@/lib/types/modules';
import { getProductionRecords, saveProductionRecords } from '@/lib/db/production-records-store';
import { getInventoryItems, subscribeToInventory, saveInventoryItems } from '@/lib/db/inventory-store';

const ALL_APP_NAV_TABS: NavTab[] = [
  'dashboard',
  'buyer_order',
  'sub_supplier',
  'inventory',
  'production',
  'ppm_meeting',
  'inspections',
  'defects_library',
  'incoming_qc',
  'testing',
  'calibration',
  'capa',
  'audit',
  'customer_complaint',
  'root_cause',
  'risk_assessment',
  'traceability',
  'certificate',
  'document_control',
  'sop_management',
  'quality_manual',
  'procedure',
  'process_flow',
  'organogram',
  'job_description',
  'training',
  'meeting_minutes',
  'events',
  'communication',
  'texpedia',
  'kpi_management',
  'quality_goals',
  'report_analysis',
  'planning_ie',
  'machine_maintenance',
  'settings',
];

function ErpAppContent() {
  const { token, can, user } = useErpAuth();

  // Navigation State & Responsive Sidebar Collapse
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // If user role has no permission to view current activeTab (e.g. non-admin logging in who cannot view dashboard),
  // automatically redirect to their first permitted module instead of landing on or staying on an unauthorized tab.
  useEffect(() => {
    if (user && !can(activeTab, 'view')) {
      const firstAllowed = ALL_APP_NAV_TABS.find((tab) => can(tab, 'view')) || 'settings';
      setActiveTab(firstAllowed);
    }
  }, [user, can, activeTab]);

  const canUseScanner =
    can('inventory', 'view') ||
    can('buyer_order', 'view') ||
    can('production', 'view') ||
    can('inspections', 'view');

  const handleSafeNavigateTab = useCallback(
    (tab: NavTab) => {
      if (can(tab, 'view')) {
        setActiveTab(tab);
      }
    },
    [can]
  );

  // Keyboard shortcut (Ctrl+B / Cmd+B) for sidebar collapse & (Alt+S) for QR Scanner
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      } else if (e.altKey && e.key.toLowerCase() === 's') {
        if (!canUseScanner) return;
        e.preventDefault();
        setIsScannerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUseScanner]);

  // Core Data State
  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    if (typeof window !== 'undefined') {
      return getInventoryItems();
    }
    return INITIAL_INVENTORY;
  });
  const [inspections, setInspections] = useState<InspectionRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') return [];
        const raw = localStorage.getItem('erp_inspections_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            if (parsed.length === 0) return [];
            let hasNew = false;
            // Purge any mock inspection records (insp-101 through insp-108)
            const cleanList = parsed.filter((p: any) => p && p.id && !p.id.startsWith('insp-10'));
            if (cleanList.length !== parsed.length) {
              hasNew = true;
            }
            cleanList.forEach((existing) => {
              if (existing.excessQuantity === undefined || existing.shortQuantity === undefined) {
                const lot = Number(existing.lotQuantity) || 0;
                const ord = Number(existing.orderQuantity) || 0;
                const diff = lot - ord;
                existing.excessQuantity = diff > 0 ? diff : 0;
                existing.shortQuantity = diff < 0 ? Math.abs(diff) : 0;
                existing.quantityVariance = diff;
                hasNew = true;
              }
            });
            if (hasNew) {
              try {
                localStorage.setItem('erp_inspections_v1', JSON.stringify(cleanList));
              } catch {}
            }
            return cleanList;
          }
        }
      } catch {}
    }
    return INITIAL_INSPECTIONS;
  });
  const [productionOrders, setProductionOrders] = useState<ProductionOrder[]>(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') {
      return [];
    }
    return getProductionRecords().filter((p) => !p.id.startsWith('po-rec-'));
  });
  const [orders, setOrders] = useState<BuyerOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') return [];
        const raw = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const ordersRef = useRef<BuyerOrder[]>(orders);
  ordersRef.current = orders;
  const [receiveRecords, setReceiveRecords] = useState<ReceiveRecord[]>(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') {
        return [];
      }
      const saved = localStorage.getItem('erp_inventory_receive_records');
      if (saved !== null) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch {}
      }
    }
    return INITIAL_RECEIVE_REGISTRY;
  });

  // Sync receiveRecords to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true' && receiveRecords.length === 0) {
        localStorage.setItem('erp_inventory_receive_records', '[]');
        return;
      }
      localStorage.setItem('erp_inventory_receive_records', JSON.stringify(receiveRecords));
    }
  }, [receiveRecords]);

  // Modal & Multi-Plant / Buyer Portal Scope States
  const [stockAdjustItem, setStockAdjustItem] = useState<InventoryItem | null>(null);
  const [isStockAdjustOpen, setIsStockAdjustOpen] = useState(false);
  const [isNewInspectionOpen, setIsNewInspectionOpen] = useState(false);
  const [isInwardModalOpen, setIsInwardModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [activePlantScope, setActivePlantScope] = useState<string>('ALL');
  const [activeBuyerScope, setActiveBuyerScope] = useState<string>('ALL');

  // Bidirectional Synchronization: When materials are received in Inventory (or Buyer Order module)
  const handleReceiveMaterialLinkedToOrder = useCallback(
    (record: ReceiveRecord, itemUpdate?: Partial<InventoryItem>) => {
      setReceiveRecords((prev) => [record, ...prev]);

      if (itemUpdate) {
        const existingMatch = inventory.find((i) => i.id === record.itemId || i.sku === record.sku);
        const nowIso = new Date().toISOString();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };

        if (existingMatch) {
          const updatedItem: InventoryItem = {
            ...existingMatch,
            quantityMeters: existingMatch.quantityMeters + record.receivedQty,
            qualityGrade: record.qualityGrade,
            poNumber: record.poNumber || existingMatch.poNumber,
            styleNumber: record.styleNumber || existingMatch.styleNumber,
            buyerOrderId: record.buyerOrderId || existingMatch.buyerOrderId,
            buyerName: record.buyerName || existingMatch.buyerName,
            bomItemId: record.bomItemId || existingMatch.bomItemId,
            lastUpdatedAt: nowIso,
          };

          setInventory((prev) => {
            const idx = prev.findIndex((i) => i.id === existingMatch.id || i.sku === record.sku);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = {
                ...next[idx],
                quantityMeters: next[idx].quantityMeters + record.receivedQty,
                qualityGrade: record.qualityGrade,
                poNumber: record.poNumber || next[idx].poNumber,
                styleNumber: record.styleNumber || next[idx].styleNumber,
                buyerOrderId: record.buyerOrderId || next[idx].buyerOrderId,
                buyerName: record.buyerName || next[idx].buyerName,
                bomItemId: record.bomItemId || next[idx].bomItemId,
                lastUpdatedAt: nowIso,
              };
              saveInventoryItems(next);
              return next;
            }
            const next = [updatedItem, ...prev];
            saveInventoryItems(next);
            return next;
          });

          fetch(`/api/inventory/${encodeURIComponent(existingMatch.id)}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify(updatedItem),
          }).catch((err) => console.warn('Failed to sync updated GRN inventory item:', err));
        } else {
          const newItem: InventoryItem = {
            id: record.itemId || `inv-${Date.now()}`,
            sku: record.sku,
            category: record.category,
            styleNumber: record.styleNumber || record.poNumber || 'GENERAL-STOCK',
            fabricType: record.itemName,
            color: 'Standard',
            batchLot: record.batchLot,
            rollCount: record.rollsReceived || 0,
            quantityMeters: record.receivedQty,
            unit: record.unit,
            qualityGrade: record.qualityGrade,
            warehouseLocation: record.warehouseLocation,
            status: record.qualityGrade === 'PENDING' ? 'INSPECTING' : 'IN_STOCK',
            unitCost: itemUpdate?.unitCost || 3.0,
            updatedBy: record.receivedBy,
            lastUpdatedAt: nowIso,
            createdAt: nowIso,
            supplierName: record.supplierName,
            poNumber: record.poNumber,
            buyerOrderId: record.buyerOrderId,
            buyerName: record.buyerName,
            bomItemId: record.bomItemId,
          };

          setInventory((prev) => {
            const next = [newItem, ...prev];
            saveInventoryItems(next);
            return next;
          });

          fetch('/api/inventory', {
            method: 'POST',
            headers,
            body: JSON.stringify(newItem),
          }).catch((err) => console.warn('Failed to sync new GRN inventory item:', err));
        }
      }

      // Update matching Buyer Order's BOM items & fulfillment in real time!
      setOrders((prevOrders) =>
        prevOrders.map((ord) => {
          if (
            ord.id === record.buyerOrderId ||
            ord.orderNumber.toLowerCase() === record.poNumber?.toLowerCase()
          ) {
            let bomFound = false;
            const updatedBom = (ord.bomItems || []).map((bom) => {
              const isMatch =
                (record.bomItemId && bom.id === record.bomItemId) ||
                (record.bomItemCode && bom.itemCode === record.bomItemCode) ||
                (!record.bomItemId &&
                  !bomFound &&
                  ((bom.itemType === 'FABRIC' && record.category === 'FABRIC') ||
                    (bom.itemType === 'THREAD' && record.category === 'SEWING_THREAD') ||
                    (bom.itemType === 'ZIPPER' && record.category === 'ZIPPERS') ||
                    (bom.itemType === 'BUTTON' && record.category === 'TRIMS_BUTTONS') ||
                    (bom.itemType === 'LABEL' && record.category === 'LABELS_PACKAGING')));

              if (isMatch && !bomFound) {
                bomFound = true;
                const newRecQty = (bom.receivedQty || 0) + record.receivedQty;
                return {
                  ...bom,
                  receivedQty: newRecQty,
                  status: newRecQty >= bom.totalRequired ? ('RECEIVED' as const) : ('PARTIALLY_RECEIVED' as const),
                  grnNumber: record.grnNumber,
                  receivedDate: record.date,
                  qcGrade: record.qualityGrade,
                  inventoryItemId: record.itemId,
                };
              }
              return bom;
            });

            return {
              ...ord,
              bomItems: updatedBom,
            };
          }
          return ord;
        })
      );
    },
    [inventory, token]
  );

  // Auto-sync Buyer Orders to MySQL & Local Storage using item-level delta
  const handleUpdateOrders = useCallback(
    (updatedOrdersOrUpdater: BuyerOrder[] | ((prev: BuyerOrder[]) => BuyerOrder[])) => {
      const prev = ordersRef.current;
      const next =
        typeof updatedOrdersOrUpdater === 'function'
          ? updatedOrdersOrUpdater(prev)
          : updatedOrdersOrUpdater;

      ordersRef.current = next;
      setOrders(next);

      try {
        if (next.length > 0) {
          localStorage.removeItem('erp_zero_state');
        }
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(next));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
      } catch {
        // ignore
      }

      const prevById = new Map<string, BuyerOrder>();
      for (const item of prev) {
        if (item?.id) prevById.set(String(item.id), item);
      }
      const nextIds = new Set<string>();
      const upserts: BuyerOrder[] = [];
      for (const item of next) {
        if (item?.id) {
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
        if (!nextIds.has(idStr)) deletes.push(idStr);
      }

      const payload =
        upserts.length > 0 || deletes.length > 0
          ? { action: 'DELTA', upserts, deletes, data: next }
          : { data: next };

      // Asynchronously persist to MySQL via backend API
      fetch('/api/modules/buyer_orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch((err) => console.warn('Failed to sync buyer orders to MySQL:', err));
    },
    []
  );

  // Fetch initial live data from backend REST API
  useEffect(() => {
    let isMounted = true;
    async function loadInitialData() {
      try {
        const [invRes, qmsRes, statsRes, boRes, prodRes] = await Promise.all([
          fetch('/api/inventory'),
          fetch('/api/qms/inspections'),
          fetch('/api/dashboard/stats'),
          fetch('/api/buyer-orders'),
          fetch('/api/production-records'),
        ]);

        if (invRes.ok) {
          const invData = await invRes.json();
          if (isMounted && Array.isArray(invData.items)) {
            setInventory(invData.items);
          }
        }

        if (qmsRes.ok) {
          const qmsData = await qmsRes.json();
          if (isMounted && Array.isArray(qmsData.records)) {
            setInspections(qmsData.records);
          }
        }

        if (boRes && boRes.ok) {
          const boData = await boRes.json();
          if (isMounted && Array.isArray(boData.orders)) {
            setOrders(boData.orders);
            try {
              localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(boData.orders));
            } catch {}
          }
        }

        if (prodRes && prodRes.ok) {
          const prodData = await prodRes.json();
          if (isMounted && Array.isArray(prodData.records)) {
            setProductionOrders(prodData.records);
            try {
              localStorage.setItem('erp_production_orders_v1', JSON.stringify(prodData.records));
            } catch {}
          }
        }
      } catch (err) {
        console.warn('Initial REST fetch fallback to persistent store:', err);
      }
    }

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Handle live WebSocket/SSE events
  const handleLiveEvent = useCallback((event: any) => {
    if (event.type === 'INVENTORY_UPDATE' || event.type === 'STOCK_ADJUSTED' || event.type === 'STOCK_UPDATED') {
      const updatedItem = event.item || event.payload?.item;
      if (updatedItem && updatedItem.id) {
        setInventory((prev) => {
          const index = prev.findIndex((i) => i.id === updatedItem.id);
          if (index >= 0) {
            const next = [...prev];
            next[index] = { ...next[index], ...updatedItem };
            return next;
          }
          return [updatedItem, ...prev];
        });
      }
    } else if (event.type === 'BATCH_GRADE_UPDATED' || event.type === 'BATCH_GRADE_CHANGED') {
      const { ids, grade } = event.payload || event;
      if (Array.isArray(ids) && grade) {
        setInventory((prev) =>
          prev.map((item) =>
            ids.includes(item.id)
              ? {
                ...item,
                qualityGrade: grade,
                lastUpdatedAt: new Date().toISOString(),
                updatedBy: event.payload?.updatedBy || event.user || 'Live WS',
              }
              : item
          )
        );
      }
    } else if (event.type === 'AQL_INSPECTION_SUBMITTED' || event.type === 'INSPECTION_RECORDED') {
      const record = event.record || event.payload?.record;
      if (record && record.id) {
        setInspections((prev) => {
          const idx = prev.findIndex((r) => r.id === record.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = record;
            return next;
          }
          return [record, ...prev];
        });
      }
    } else if (event.type === 'INSPECTION_DELETED') {
      const id = event.id || event.payload?.id;
      if (id) {
        setInspections((prev) => prev.filter((r) => r.id !== id));
      }
    } else if (event.type === 'PRODUCTION_RECORD_UPSERTED') {
      const rec = event.record || event.payload?.record;
      if (rec && rec.id) {
        setProductionOrders((prev) => {
          const idx = prev.findIndex((p) => p.id === rec.id || p.orderNumber === rec.orderNumber);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...rec };
            return next;
          }
          return [rec, ...prev];
        });
      }
    } else if (event.type === 'PRODUCTION_RECORD_DELETED') {
      const delId = event.id || event.payload?.id;
      const delNum = event.orderNumber || event.payload?.orderNumber;
      if (delId || delNum) {
        setProductionOrders((prev) => prev.filter((p) => p.id !== delId && p.orderNumber !== delNum));
        try {
          const cur = getProductionRecords();
          saveProductionRecords(cur.filter((p) => p.id !== delId && p.orderNumber !== delNum));
        } catch {}
      }
    } else if (event.type === 'BUYER_ORDER_UPSERTED') {
      const bo = event.order || event.payload?.order;
      if (bo && bo.id) {
        setOrders((prev) => {
          const idx = prev.findIndex((o) => o.id === bo.id || o.orderNumber === bo.orderNumber);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...bo };
            return next;
          }
          return [bo, ...prev];
        });
      }
    } else if (event.type === 'BUYER_ORDER_DELETED') {
      const boDelId = event.id || event.payload?.id;
      const boDelNum = event.orderNumber || event.payload?.orderNumber;
      if (boDelId || boDelNum) {
        setOrders((prev) => prev.filter((o) => o.id !== boDelId && o.orderNumber !== boDelNum));
        try {
          const raw = localStorage.getItem('erp_buyer_orders_v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((o: any) => o.id !== boDelId && o.orderNumber !== boDelNum);
              localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(filtered));
            }
          }
        } catch {}
      }
    } else if (event.type === 'SYSTEM_RESET') {
      if (event.mode === 'blank') {
        try {
          const keysToRemove: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && (key.startsWith('erp_') || key.startsWith('buyer_orders') || key.startsWith('production_'))) {
              if (key !== 'erp_token' && key !== 'erp_user_profile') {
                keysToRemove.push(key);
              }
            }
          }
          keysToRemove.forEach((k) => localStorage.removeItem(k));
        } catch {}

        setProductionOrders([]);
        setOrders([]);
        setInventory([]);
        setInspections([]);
        window.dispatchEvent(new CustomEvent('erp_system_reset_blank'));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
        window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
      } else {
        window.location.reload();
      }
    }
  }, []);

  useLiveSync(handleLiveEvent);

  // Handle system reset to blank clean slate
  useEffect(() => {
    const handleSystemResetBlank = () => {
      setProductionOrders([]);
      setOrders([]);
      setInventory([]);
      setInspections([]);
      setReceiveRecords([]);
      try {
        localStorage.setItem('erp_inventory_receive_records', '[]');
        localStorage.setItem('erp_inventory_issue_records', '[]');
        localStorage.setItem('erp_inventory_v1', '[]');
        localStorage.setItem('erp_inventory', '[]');
      } catch {}
    };
    window.addEventListener('erp_system_reset_blank', handleSystemResetBlank);
    return () => window.removeEventListener('erp_system_reset_blank', handleSystemResetBlank);
  }, []);

  // Sync Inventory across all modules in real time
  useEffect(() => {
    const unsubscribe = subscribeToInventory((latestInventory) => {
      setInventory(latestInventory);
    });
    return unsubscribe;
  }, []);

  // Sync Buyer Orders from storage when updated across modules
  useEffect(() => {
    const handleBuyerOrdersUpdated = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setOrders([]);
          return;
        }
        const raw = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setOrders(parsed);
            return;
          }
        }
        setOrders([]);
      } catch {
        setOrders([]);
      }
    };
    window.addEventListener('erp_buyer_orders_updated', handleBuyerOrdersUpdated);
    return () => window.removeEventListener('erp_buyer_orders_updated', handleBuyerOrdersUpdated);
  }, []);

  // Sync Inspections from storage when updated across modules
  useEffect(() => {
    const handleInspectionsUpdated = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setInspections([]);
          return;
        }
        const raw = localStorage.getItem('erp_inspections_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setInspections(parsed);
          }
        }
      } catch {}
    };
    window.addEventListener('erp_inspection_records_updated', handleInspectionsUpdated);
    window.addEventListener('erp_inspections_updated', handleInspectionsUpdated);
    return () => {
      window.removeEventListener('erp_inspection_records_updated', handleInspectionsUpdated);
      window.removeEventListener('erp_inspections_updated', handleInspectionsUpdated);
    };
  }, []);

  // Sync Production Orders from storage when updated across modules
  useEffect(() => {
    const handleProdRecordsUpdated = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setProductionOrders([]);
          return;
        }
        const raw = localStorage.getItem('erp_production_orders_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setProductionOrders(parsed);
          }
        }
      } catch {}
    };
    window.addEventListener('erp_production_records_updated', handleProdRecordsUpdated);
    return () => window.removeEventListener('erp_production_records_updated', handleProdRecordsUpdated);
  }, []);

  // Handle production orders update with auto-sync to matching Buyer Orders' Sewing track
  const handleUpdateProductionOrders = useCallback((newProdOrders: ProductionOrder[]) => {
    setProductionOrders(newProdOrders);

    // Auto-sync sewing checked quantity to matching Buyer Orders
    setOrders((prevBuyerOrders) => {
      return prevBuyerOrders.map((bo) => {
        const poNum = (bo.orderNumber || '').trim().toLowerCase();
        const matchingSewingRecords = newProdOrders.filter((po) => {
          const recPO = (po.orderNumber || '').trim().toLowerCase();
          const matches = recPO === poNum || poNum.includes(recPO) || recPO.includes(poNum);
          const isSewing =
            (po.section && po.section.toLowerCase().includes('sew')) ||
            (po.sewingLine && po.sewingLine.toLowerCase().includes('sew')) ||
            (po.lineId && po.lineId.toLowerCase().includes('line')) ||
            (!po.section?.toLowerCase().includes('cut') &&
              !po.section?.toLowerCase().includes('wash') &&
              !po.section?.toLowerCase().includes('finish'));
          return matches && isSewing;
        });

        if (matchingSewingRecords.length === 0) return bo;

        const totalSewingChecked = matchingSewingRecords.reduce((sum, rec) => {
          if (rec.hourlyReports && rec.hourlyReports.length > 0) {
            const hrChecked = rec.hourlyReports.reduce((s, h) => s + (Number(h.checkedQty) || 0), 0);
            if (hrChecked > 0) return sum + hrChecked;
          }
          return sum + (Number(rec.completedQuantity) || 0);
        }, 0);

        const currentStages = bo.productionTracking?.stages || [];
        const updatedStages = currentStages.map((st) => {
          if (st.stage === 'SEWING') {
            return {
              ...st,
              actualPcs: totalSewingChecked, // ONLY Sewing Total Checked Quantity
              status:
                totalSewingChecked >= (st.plannedPcs || bo.orderQuantity)
                  ? ('COMPLETED' as const)
                  : totalSewingChecked > 0
                    ? ('IN_PROGRESS' as const)
                    : st.status,
              inspector: matchingSewingRecords[0]?.qualityInspector || st.inspector,
              notes: `Auto-linked from sewing records (${totalSewingChecked.toLocaleString()} checked pcs)`,
            };
          }
          return st;
        });

        return {
          ...bo,
          productionTracking: {
            currentStage: bo.productionTracking?.currentStage || 'SEWING',
            overallProgressPercent: Math.min(100, Math.round((totalSewingChecked / bo.orderQuantity) * 100)),
            stages: updatedStages,
          },
        };
      });
    });
  }, []);

  // Handlers
  const handleSaveStockAdjust = async (id: string, updates: Partial<InventoryItem>) => {
    const res = await fetch('/api/inventory', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify({ id, ...updates }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update inventory');
    }

    const data = await res.json();
    if (data.item) {
      setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, ...data.item } : i)));
    }
  };

  const handleBatchGradeUpdate = async (ids: string[], grade: QualityGrade) => {
    const res = await fetch('/api/inventory/batch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify({ ids, grade }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to batch update grade');
    }

    setInventory((prev) => {
      const next = prev.map((i) =>
        ids.includes(i.id)
          ? { ...i, qualityGrade: grade, lastUpdatedAt: new Date().toISOString() }
          : i
      );
      saveInventoryItems(next);
      return next;
    });
  };

  const handleSaveInspection = async (
    recordData: Omit<InspectionRecord, 'id' | 'createdAt' | 'inspectionCode'>
  ) => {
    const res = await fetch('/api/qms/inspections', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify(recordData),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to submit inspection');
    }

    const data = await res.json();
    if (data.record) {
      setInspections((prev) => [data.record, ...prev]);
    }
  };

  const handleInwardFabric = async (
    itemData: Omit<InventoryItem, 'id' | 'lastUpdatedAt' | 'updatedBy'>
  ) => {
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify(itemData),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to inward fabric');
    }

    const data = await res.json();
    if (data.item) {
      setInventory((prev) => [data.item, ...prev]);
    }
  };

  const effectiveBuyerScope = user?.assignedBuyer || activeBuyerScope;
  const isScopeFiltered = activePlantScope !== 'ALL' || effectiveBuyerScope !== 'ALL';

  const availableBuyers = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.buyerName?.trim()) set.add(o.buyerName.trim());
    });
    productionOrders.forEach((po) => {
      if (po.buyer?.trim()) set.add(po.buyer.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [orders, productionOrders]);

  const matchesPlantScope = useCallback(
    (explicitUnit?: string, seedId?: string) => {
      if (activePlantScope === 'ALL') return true;
      const scopeLower = activePlantScope.toLowerCase();
      if (explicitUnit && explicitUnit.trim()) {
        return explicitUnit.toLowerCase().includes(scopeLower);
      }
      // Deterministic fallback unit mapping when legacy demo records lack explicit factoryUnit
      const units = ['unit 01', 'unit 02', 'unit 03'];
      const hash = Array.from(seedId || '0').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      return units[hash % units.length] === scopeLower;
    },
    [activePlantScope]
  );

  const matchesBuyerScope = useCallback(
    (buyerText?: string) => {
      if (!effectiveBuyerScope || effectiveBuyerScope === 'ALL') return true;
      if (!buyerText) return false;
      const needle = effectiveBuyerScope.trim().toLowerCase();
      const hay = buyerText.trim().toLowerCase();
      return hay === needle || hay.includes(needle) || needle.includes(hay);
    },
    [effectiveBuyerScope]
  );

  const scopedOrders = useMemo(() => {
    if (!isScopeFiltered) return orders;
    return orders.filter(
      (o) =>
        matchesBuyerScope(o.buyerName || o.brand) &&
        matchesPlantScope(o.factoryUnit, o.id)
    );
  }, [orders, isScopeFiltered, matchesBuyerScope, matchesPlantScope]);

  const scopedProductionOrders = useMemo(() => {
    if (!isScopeFiltered) return productionOrders;
    return productionOrders.filter(
      (po) =>
        matchesBuyerScope(po.buyer) &&
        matchesPlantScope(po.unit, po.id)
    );
  }, [productionOrders, isScopeFiltered, matchesBuyerScope, matchesPlantScope]);

  const scopedInventory = useMemo(() => {
    if (!isScopeFiltered) return inventory;
    return inventory.filter(
      (item) =>
        (effectiveBuyerScope === 'ALL' || matchesBuyerScope(item.buyerName)) &&
        matchesPlantScope(item.warehouseLocation, item.id)
    );
  }, [inventory, isScopeFiltered, effectiveBuyerScope, matchesBuyerScope, matchesPlantScope]);

  const scopedInspections = useMemo(() => {
    if (!isScopeFiltered) return inspections;
    return inspections.filter(
      (rec) =>
        matchesBuyerScope(rec.buyer) &&
        matchesPlantScope(rec.factoryUnit || rec.unit, rec.id)
    );
  }, [inspections, isScopeFiltered, matchesBuyerScope, matchesPlantScope]);

  const handleScopedOrdersUpdate = useCallback(
    (updatedOrUpdater: BuyerOrder[] | ((prev: BuyerOrder[]) => BuyerOrder[])) => {
      if (!isScopeFiltered) {
        handleUpdateOrders(updatedOrUpdater);
        return;
      }
      handleUpdateOrders((prevMaster) => {
        const currentVisibleIds = new Set(scopedOrders.map((o) => o.id));
        const nextVisible =
          typeof updatedOrUpdater === 'function'
            ? updatedOrUpdater(scopedOrders)
            : updatedOrUpdater;
        const nextById = new Map(nextVisible.map((o) => [o.id, o]));
        const merged = prevMaster
          .filter((o) => !currentVisibleIds.has(o.id) || nextById.has(o.id))
          .map((o) => (nextById.has(o.id) ? nextById.get(o.id)! : o));
        const existingMasterIds = new Set(prevMaster.map((o) => o.id));
        const added = nextVisible.filter((o) => !existingMasterIds.has(o.id));
        return [...added, ...merged];
      });
    },
    [isScopeFiltered, scopedOrders, handleUpdateOrders]
  );

  const handleScopedProductionOrdersUpdate = useCallback(
    (newScopedList: ProductionOrder[]) => {
      if (!isScopeFiltered) {
        handleUpdateProductionOrders(newScopedList);
        return;
      }
      const currentVisibleIds = new Set(scopedProductionOrders.map((p) => p.id));
      const nextById = new Map(newScopedList.map((p) => [p.id, p]));
      const merged = productionOrders
        .filter((p) => !currentVisibleIds.has(p.id) || nextById.has(p.id))
        .map((p) => (nextById.has(p.id) ? nextById.get(p.id)! : p));
      const existingIds = new Set(productionOrders.map((p) => p.id));
      const added = newScopedList.filter((p) => !existingIds.has(p.id));
      handleUpdateProductionOrders([...added, ...merged]);
    },
    [isScopeFiltered, scopedProductionOrders, productionOrders, handleUpdateProductionOrders]
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-900 dark:text-slate-100 transition-colors">
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Unified Standard Sidebar - Positioned full-height on the left */}
        <ErpSidebar
          activeTab={activeTab}
          onSelectTab={handleSafeNavigateTab}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        {/* Right Column: Top Bar + Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Universal Topbar */}
          <ErpHeader
          onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          isSidebarOpen={isMobileSidebarOpen}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          activeTab={activeTab}
          onNavigateTab={handleSafeNavigateTab}
          activePlantScope={activePlantScope}
          onPlantScopeChange={setActivePlantScope}
          activeBuyerScope={effectiveBuyerScope}
          onBuyerScopeChange={setActiveBuyerScope}
          availableBuyers={availableBuyers}
          onOpenScanner={() => setIsScannerOpen(true)}
        />

        {/* Main Content Area - Full fluid widescreen up to 1920px with smooth independent vertical scrolling */}
        <main className="flex-1 overflow-y-auto min-h-0 w-full bg-slate-50/60 dark:bg-slate-950/80 transition-colors">
          <div className="w-full max-w-[1920px] mx-auto p-3 sm:p-5 lg:p-7 xl:p-8 space-y-6 pb-20">
            {/* Real-time Role-Based Access Control Module Gate (Gating every module including dashboard) */}
            {!can(activeTab, 'view') ? (
              <div className="flex flex-col items-center justify-center min-h-[460px] p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs animate-in fade-in duration-200">
                <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4 border border-rose-200 dark:border-rose-900/50">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Access Restricted
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mt-2 leading-relaxed">
                  Your current role <span className="font-bold text-slate-800 dark:text-slate-200">"{user?.role || 'Viewer'}"</span> does not have View permission for this module ({activeTab.replace(/_/g, ' ')}).
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  Contact your Super Administrator to adjust module permissions in Users &amp; Roles.
                </p>
                <div className="flex items-center gap-3 mt-6">
                  {can('dashboard', 'view') ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('dashboard')}
                      className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      Return to Dashboard
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const firstAllowed = ALL_APP_NAV_TABS.find((t) => can(t, 'view')) || 'settings';
                        setActiveTab(firstAllowed);
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                    >
                      Go to Permitted Module
                    </button>
                  )}
                  {(user?.isSuperAdmin || user?.role === 'Super Admin' || user?.role === 'ADMIN') &&
                    can('settings', 'view') && (
                      <button
                        type="button"
                        onClick={() => handleSafeNavigateTab('settings')}
                        className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        Users &amp; Roles Settings
                      </button>
                    )}
                </div>
              </div>
            ) : (
              <>
                {/* Main Dashboard View - only rendered when permitted */}
                {activeTab === 'dashboard' && (
                  <DashboardView
                    inventory={scopedInventory}
                    inspections={scopedInspections}
                    productionOrders={scopedProductionOrders}
                    orders={scopedOrders}
                    receiveRecords={receiveRecords}
                    onUpdateOrders={handleScopedOrdersUpdate}
                    onUpdateProductionOrders={handleScopedProductionOrdersUpdate}
                    onNavigateTab={handleSafeNavigateTab}
                    onOpenNewInspection={() => setIsNewInspectionOpen(true)}
                    onOpenStockAdjust={(item) => {
                      setStockAdjustItem(item);
                      setIsStockAdjustOpen(true);
                    }}
                  />
                )}

                {/* 30 QMS ERP Modules */}
                {activeTab === 'buyer_order' && (
                  <BuyerOrderView
                    orders={scopedOrders}
                    onUpdateOrders={handleScopedOrdersUpdate}
                    inventory={scopedInventory}
                    receiveRecords={receiveRecords}
                    onReceiveMaterial={handleReceiveMaterialLinkedToOrder}
                  />
                )}
                {activeTab === 'sub_supplier' && <SubSupplierView />}
                {activeTab === 'customer_complaint' && <CustomerComplaintView />}

                {activeTab === 'inventory' && (
                  <InventoryView
                    items={scopedInventory}
                    orders={scopedOrders}
                    receiveRecords={receiveRecords}
                    onOpenStockAdjust={(item) => {
                      setStockAdjustItem(item);
                      setIsStockAdjustOpen(true);
                    }}
                    onBatchGradeUpdate={handleBatchGradeUpdate}
                    onAddNewItem={() => setIsInwardModalOpen(true)}
                    onReceiveRecord={handleReceiveMaterialLinkedToOrder}
                    onReceiveRecordsChange={setReceiveRecords}
                  />
                )}

                {activeTab === 'incoming_qc' && (
                  <IncomingQcView
                    inventoryItems={scopedInventory}
                    onUpdateInventoryItem={(updated) => {
                      setInventory((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
                    }}
                  />
                )}
                {activeTab === 'planning_ie' && (
                  <PlanningAndIeView
                    orders={scopedOrders}
                    productionOrders={scopedProductionOrders}
                  />
                )}
                {activeTab === 'production' && (
                  <ProductionView
                    orders={scopedProductionOrders}
                    onUpdateOrders={handleScopedProductionOrdersUpdate}
                  />
                )}

                {activeTab === 'ppm_meeting' && (
                  <PpmMeetingView orders={scopedOrders} />
                )}

                {activeTab === 'inspections' && (
                  <InspectionsView
                    records={scopedInspections}
                    onUpdateRecords={setInspections}
                    onOpenNewInspection={() => setIsNewInspectionOpen(true)}
                    orders={scopedOrders}
                  />
                )}

                {activeTab === 'defects_library' && <DefectsLibraryView />}
                {activeTab === 'testing' && <TestingView />}
                {activeTab === 'calibration' && <CalibrationView />}
                {activeTab === 'kpi_management' && <KpiManagementView />}
                {activeTab === 'quality_goals' && <QualityGoalsView />}
                {activeTab === 'audit' && <AuditView />}
                {activeTab === 'capa' && <CapaView />}
                {activeTab === 'root_cause' && <RootCauseAnalysisView />}
                {activeTab === 'risk_assessment' && <RiskAssessmentView />}
                {activeTab === 'traceability' && <TraceabilityAuditView />}
                {activeTab === 'certificate' && <CertificateView />}
                {activeTab === 'document_control' && <DocumentControlView />}
                {activeTab === 'sop_management' && <SopManagementView />}
                {activeTab === 'quality_manual' && <QualityManualView />}
                {activeTab === 'procedure' && <ProcedureView />}
                {activeTab === 'process_flow' && <ProcessFlowView />}
                {activeTab === 'organogram' && <OrganogramView />}
                {activeTab === 'job_description' && <JobDescriptionView />}
                {activeTab === 'training' && <TrainingView />}
                {activeTab === 'meeting_minutes' && <MeetingMinutesView />}
                {activeTab === 'events' && <EventsView />}
                {activeTab === 'communication' && <CommunicationPortalView />}
                {activeTab === 'texpedia' && <TexpediaView />}
                {activeTab === 'settings' && <SettingsView />}

                {/* Report And Analysis */}
                {activeTab === 'report_analysis' && <ReportAndAnalysisView />}

                {/* Machine Maintenance Management */}
                {activeTab === 'machine_maintenance' && <MachineMaintenanceView />}
              </>
            )}
          </div>
        </main>
      </div>
      </div>

      {/* Modals */}
      <StockAdjustModal
        item={stockAdjustItem}
        isOpen={isStockAdjustOpen}
        onClose={() => {
          setIsStockAdjustOpen(false);
          setStockAdjustItem(null);
        }}
        onSave={handleSaveStockAdjust}
      />

      <NewInspectionModal
        isOpen={isNewInspectionOpen}
        onClose={() => setIsNewInspectionOpen(false)}
        onSave={handleSaveInspection}
      />

      <InwardBatchModal
        isOpen={isInwardModalOpen}
        onClose={() => setIsInwardModalOpen(false)}
        onSave={handleInwardFabric}
      />

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        inventory={scopedInventory}
        orders={scopedOrders}
        productionOrders={scopedProductionOrders}
        inspections={scopedInspections}
        onNavigateTab={handleSafeNavigateTab}
        onSelectInventoryItem={(item) => {
          setStockAdjustItem(item);
          setIsStockAdjustOpen(true);
        }}
      />
    </div>
  );
}

function ErpAppShell() {
  const { isAuthenticated, isLoading } = useErpAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center text-white">
        <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mb-4"></div>
        <div className="text-sm font-bold text-slate-300">Connecting to Valiant Garments ERP Host...</div>
        <div className="text-xs text-slate-500 mt-1 font-mono">Port: 3000 • Initializing Security Context</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return <ErpAppContent />;
}

export default function ErpApp() {
  return (
    <AppearanceProvider>
      <ErpAuthProvider>
        <ErpAppShell />
      </ErpAuthProvider>
    </AppearanceProvider>
  );
}
