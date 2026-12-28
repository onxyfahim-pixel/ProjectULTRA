'use client';

import { GlobalCommandPalette } from '@/components/layout/GlobalCommandPalette';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { ShieldAlert } from 'lucide-react';
import { ErpAuthProvider, useErpAuth } from '@/hooks/use-erp-auth';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import { AppearanceProvider, useAppearance } from '@/hooks/use-appearance';
import { useLiveSync } from '@/hooks/use-live-sync';
import { NotificationService } from '@/lib/notifications/notification-service';
import { ErpHeader } from '@/components/layout/ErpHeader';
import { ErpSidebar, NavTab } from '@/components/layout/ErpSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { LoginPage } from '@/components/auth/LoginPage';
import { ErpBootSplash } from '@/components/layout/ErpBootSplash';

const ModuleLoadingFallback = () => (
  <div className="w-full space-y-4 animate-pulse p-1">
    <div className="h-14 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="h-24 rounded-xl bg-slate-200/60 dark:bg-slate-800/60" />
      <div className="h-24 rounded-xl bg-slate-200/60 dark:bg-slate-800/60" />
      <div className="h-24 rounded-xl bg-slate-200/60 dark:bg-slate-800/60" />
      <div className="h-24 rounded-xl bg-slate-200/60 dark:bg-slate-800/60" />
    </div>
    <div className="h-80 rounded-2xl bg-slate-200/50 dark:bg-slate-800/50" />
  </div>
);

const SetupWizard = dynamic(() => import('@/components/setup/SetupWizard').then((m) => m.SetupWizard), {
  ssr: false,
  loading: ModuleLoadingFallback,
});

// Lazy-Loaded ERP Module Views (loaded on-demand per active tab for fast initial load & mobile performance)
const DashboardView = dynamic(() => import('@/components/views/DashboardView').then((m) => m.DashboardView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const InventoryView = dynamic(() => import('@/components/views/InventoryView').then((m) => m.InventoryView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const InspectionsView = dynamic(() => import('@/components/views/InspectionsView').then((m) => m.InspectionsView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const ProductionView = dynamic(() => import('@/components/views/ProductionView').then((m) => m.ProductionView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const BuyerOrderView = dynamic(() => import('@/components/views/BuyerOrderView').then((m) => m.BuyerOrderView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const ReportAndAnalysisView = dynamic(
  () => import('@/components/views/ReportAndAnalysisView').then((m) => m.ReportAndAnalysisView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const MachineMaintenanceView = dynamic(
  () => import('@/components/views/MachineMaintenanceView').then((m) => m.MachineMaintenanceView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const SubSupplierView = dynamic(() => import('@/components/views/SubSupplierView').then((m) => m.SubSupplierView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const CustomerComplaintView = dynamic(
  () => import('@/components/views/CustomerComplaintView').then((m) => m.CustomerComplaintView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const IncomingQcView = dynamic(() => import('@/components/views/IncomingQcView').then((m) => m.IncomingQcView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const DefectsLibraryView = dynamic(
  () => import('@/components/views/DefectsLibraryView').then((m) => m.DefectsLibraryView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const TestingView = dynamic(() => import('@/components/views/TestingView').then((m) => m.TestingView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const CalibrationView = dynamic(() => import('@/components/views/CalibrationView').then((m) => m.CalibrationView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const KpiManagementView = dynamic(
  () => import('@/components/views/KpiManagementView').then((m) => m.KpiManagementView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const QualityGoalsView = dynamic(() => import('@/components/views/QualityGoalsView').then((m) => m.QualityGoalsView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const AuditView = dynamic(() => import('@/components/views/AuditView').then((m) => m.AuditView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const CapaView = dynamic(() => import('@/components/views/CapaView').then((m) => m.CapaView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const RootCauseAnalysisView = dynamic(
  () => import('@/components/views/RootCauseAnalysisView').then((m) => m.RootCauseAnalysisView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const RiskAssessmentView = dynamic(
  () => import('@/components/views/RiskAssessmentView').then((m) => m.RiskAssessmentView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const TraceabilityAuditView = dynamic(
  () => import('@/components/views/TraceabilityAuditView').then((m) => m.TraceabilityAuditView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const CertificateView = dynamic(() => import('@/components/views/CertificateView').then((m) => m.CertificateView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const DocumentControlView = dynamic(
  () => import('@/components/views/DocumentControlView').then((m) => m.DocumentControlView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const SopManagementView = dynamic(
  () => import('@/components/views/SopManagementView').then((m) => m.SopManagementView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const QualityManualView = dynamic(
  () => import('@/components/views/QualityManualView').then((m) => m.QualityManualView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const ProcedureView = dynamic(() => import('@/components/views/ProcedureView').then((m) => m.ProcedureView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const ProcessFlowView = dynamic(() => import('@/components/views/ProcessFlowView').then((m) => m.ProcessFlowView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const OrganogramView = dynamic(() => import('@/components/views/OrganogramView').then((m) => m.OrganogramView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const JobDescriptionView = dynamic(
  () => import('@/components/views/JobDescriptionView').then((m) => m.JobDescriptionView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const TrainingView = dynamic(() => import('@/components/views/TrainingView').then((m) => m.TrainingView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const MeetingMinutesView = dynamic(
  () => import('@/components/views/MeetingMinutesView').then((m) => m.MeetingMinutesView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const PpmMeetingView = dynamic(() => import('@/components/views/PpmMeetingView').then((m) => m.PpmMeetingView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const EventsView = dynamic(() => import('@/components/views/EventsView').then((m) => m.EventsView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const CommunicationPortalView = dynamic(
  () => import('@/components/views/CommunicationPortalView').then((m) => m.CommunicationPortalView),
  { ssr: false, loading: ModuleLoadingFallback }
);
const TexpediaView = dynamic(() => import('@/components/views/TexpediaView').then((m) => m.TexpediaView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});
const SettingsView = dynamic(() => import('@/components/views/SettingsView').then((m) => m.SettingsView), {
  ssr: false,
  loading: ModuleLoadingFallback,
});

// Lazy-Loaded Modals
const StockAdjustModal = dynamic(
  () => import('@/components/modals/StockAdjustModal').then((m) => m.StockAdjustModal),
  { ssr: false }
);
const NewInspectionModal = dynamic(
  () => import('@/components/modals/NewInspectionModal').then((m) => m.NewInspectionModal),
  { ssr: false }
);
const InwardBatchModal = dynamic(
  () => import('@/components/modals/InwardBatchModal').then((m) => m.InwardBatchModal),
  { ssr: false }
);
import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  QualityGrade,
  ReceiveRecord,
  IssueRecord,
  MaterialCategory,
} from '@/lib/types/erp';
import {
  INITIAL_INVENTORY,
  INITIAL_INSPECTIONS,
  INITIAL_PRODUCTION_ORDERS,
} from '@/lib/db/mock-data';
import { BuyerOrder } from '@/lib/types/modules';
import { getProductionRecords, computeSyncedBuyerOrders } from '@/lib/db/production-records-store';
import { getInventoryItems, subscribeToInventory, saveInventoryItems } from '@/lib/db/inventory-store';
import { clearBrowserErpDataCaches } from '@/lib/db/client-reset-utils';
import { saveStoredInspections } from '@/lib/db/wip-record-store';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import { trackEntityCreate, trackEntityUpdate } from '@/lib/services/audit-trail-service';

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
  'machine_maintenance',
  'settings',
];

function ErpAppContent() {
  const { token, can, user, impersonatingFrom, returnToAdminSession } = useErpAuth();

  // Navigation State & Responsive Sidebar Collapse
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Support PWA app shortcut query parameter (?tab=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get('tab') as NavTab | null;
    if (requestedTab && ALL_APP_NAV_TABS.includes(requestedTab)) {
      if (requestedTab === 'settings' || can(requestedTab, 'view')) {
        setActiveTab(requestedTab);
      }
    }
  }, [can]);

  // If user role has no permission to view current activeTab (e.g. non-admin logging in who cannot view dashboard),
  // automatically redirect to their first permitted module instead of landing on or staying on an unauthorized tab.
  useEffect(() => {
    if (user && activeTab !== 'settings' && !can(activeTab, 'view')) {
      const firstAllowed = ALL_APP_NAV_TABS.find((tab) => can(tab, 'view')) || 'settings';
      setActiveTab(firstAllowed);
    }
  }, [user, can, activeTab]);

  const handleSafeNavigateTab = useCallback(
    (tab: NavTab) => {
      if (tab === 'settings' || can(tab, 'view')) {
        setActiveTab(tab);
      }
    },
    [can]
  );

  // Keyboard shortcut (Ctrl+B / Cmd+B) for sidebar collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
              } catch { }
            }
            return cleanList;
          }
        }
      } catch { }
    }
    return [];
  });
  const [productionOrders, setProductionOrders] = useState<ProductionOrder[]>(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') {
      return [];
    }
    return getProductionRecords().filter((p) => !p.id.startsWith('po-rec-'));
  });
  const productionOrdersRef = useRef<ProductionOrder[]>(productionOrders);
  productionOrdersRef.current = productionOrders;
  const [orders, setOrders] = useState<BuyerOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') return [];
        const raw = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch { }
    }
    return [];
  });
  const ordersRef = useRef<BuyerOrder[]>(orders);
  ordersRef.current = orders;
  const inventoryRef = useRef<InventoryItem[]>(inventory);
  inventoryRef.current = inventory;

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
        } catch { }
      }
    }
    return [];
  });
  const receiveRecordsRef = useRef<ReceiveRecord[]>(receiveRecords);
  receiveRecordsRef.current = receiveRecords;

  const [issueRecords, setIssueRecords] = useState<IssueRecord[]>(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') {
        return [];
      }
      const saved = localStorage.getItem('erp_inventory_issue_records');
      if (saved !== null) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch { }
      }
    }
    return [];
  });
  const issueRecordsRef = useRef<IssueRecord[]>(issueRecords);
  issueRecordsRef.current = issueRecords;

  // Persist GRN & SIV records to both localStorage and MySQL module store
  const persistReceiveRecords = useCallback((nextOrUpdater: ReceiveRecord[] | ((prev: ReceiveRecord[]) => ReceiveRecord[])) => {
    const next =
      typeof nextOrUpdater === 'function' ? nextOrUpdater(receiveRecordsRef.current) : nextOrUpdater;
    receiveRecordsRef.current = next;
    setReceiveRecords(next);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('erp_inventory_receive_records', JSON.stringify(next));
      } catch { }
    }
    fetch('/api/modules/inventory_receive_records', {
      method: 'POST',
      headers: getClientAuthHeaders(true),
      body: JSON.stringify({ data: next }),
    }).catch((err) => console.warn('Failed to persist GRN records to MySQL:', err));
  }, []);

  const persistIssueRecords = useCallback((nextOrUpdater: IssueRecord[] | ((prev: IssueRecord[]) => IssueRecord[])) => {
    const next =
      typeof nextOrUpdater === 'function' ? nextOrUpdater(issueRecordsRef.current) : nextOrUpdater;
    issueRecordsRef.current = next;
    setIssueRecords(next);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('erp_inventory_issue_records', JSON.stringify(next));
      } catch { }
    }
    fetch('/api/modules/inventory_issue_records', {
      method: 'POST',
      headers: getClientAuthHeaders(true),
      body: JSON.stringify({ data: next }),
    }).catch((err) => console.warn('Failed to persist SIV records to MySQL:', err));
  }, []);

  // Modal & Multi-Plant / Buyer Portal Scope States
  const [stockAdjustItem, setStockAdjustItem] = useState<InventoryItem | null>(null);
  const [isStockAdjustOpen, setIsStockAdjustOpen] = useState(false);
  const [isNewInspectionOpen, setIsNewInspectionOpen] = useState(false);
  const [isInwardModalOpen, setIsInwardModalOpen] = useState(false);
  const [activePlantScope, setActivePlantScope] = useState<string>('ALL');
  const [activeBuyerScope, setActiveBuyerScope] = useState<string>('ALL');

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
        headers: getClientAuthHeaders(true),
        body: JSON.stringify(payload),
      }).catch((err) => console.warn('Failed to sync buyer orders to MySQL:', err));
    },
    []
  );

  // Shared helper: apply positive or negative BOM fulfillment delta to linked Buyer Order and persist to MySQL
  const applyBomDeltaForOrder = useCallback(
    (params: {
      buyerOrderId?: string;
      poNumber?: string;
      bomItemId?: string;
      bomItemCode?: string;
      category?: MaterialCategory;
      qtyDelta: number;
      grnNumber?: string;
      date?: string;
      qualityGrade?: QualityGrade;
      inventoryItemId?: string;
    }) => {
      if (!params.buyerOrderId && !params.poNumber) return;
      handleUpdateOrders((prevOrders) =>
        prevOrders.map((ord) => {
          const orderMatches =
            (params.buyerOrderId && ord.id === params.buyerOrderId) ||
            (params.poNumber && ord.orderNumber.toLowerCase() === params.poNumber.toLowerCase());
          if (!orderMatches) return ord;

          let bomFound = false;
          const updatedBom = (ord.bomItems || []).map((bom) => {
            const isMatch =
              (params.bomItemId && bom.id === params.bomItemId) ||
              (params.bomItemCode && bom.itemCode === params.bomItemCode) ||
              (!params.bomItemId &&
                !bomFound &&
                ((bom.itemType === 'FABRIC' && params.category === 'FABRIC') ||
                  (bom.itemType === 'THREAD' && params.category === 'SEWING_THREAD') ||
                  (bom.itemType === 'ZIPPER' && params.category === 'ZIPPERS') ||
                  (bom.itemType === 'BUTTON' && params.category === 'TRIMS_BUTTONS') ||
                  (bom.itemType === 'INTERLINING' && params.category === 'INTERLINING_ELASTIC') ||
                  (bom.itemType === 'LABEL' && params.category === 'LABELS_PACKAGING')));

            if (isMatch && !bomFound) {
              bomFound = true;
              const newRecQty = Math.max(0, (bom.receivedQty || 0) + params.qtyDelta);
              return {
                ...bom,
                receivedQty: newRecQty,
                status:
                  newRecQty <= 0
                    ? ('PENDING' as const)
                    : newRecQty >= bom.totalRequired
                      ? ('RECEIVED' as const)
                      : ('PARTIALLY_RECEIVED' as const),
                grnNumber: params.qtyDelta > 0 ? params.grnNumber || bom.grnNumber : bom.grnNumber,
                receivedDate: params.qtyDelta > 0 ? params.date || bom.receivedDate : bom.receivedDate,
                qcGrade: params.qualityGrade || bom.qcGrade,
                inventoryItemId: params.inventoryItemId || bom.inventoryItemId,
              };
            }
            return bom;
          });

          return {
            ...ord,
            bomItems: updatedBom,
          };
        })
      );
    },
    [handleUpdateOrders]
  );

  // Real MySQL-backed stock upsert (Add / Edit) with Buyer Order BOM link
  const handleSaveInventoryItem = useCallback(
    (item: InventoryItem, isEdit: boolean) => {
      const headers = getClientAuthHeaders(true);
      const nextList = isEdit
        ? inventoryRef.current.map((i) => (i.id === item.id ? item : i))
        : [item, ...inventoryRef.current];
      inventoryRef.current = nextList;
      setInventory(nextList);
      saveInventoryItems(nextList);

      if (isEdit) {
        fetch(`/api/inventory/${encodeURIComponent(item.id)}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(item),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.item) {
              const synced = inventoryRef.current.map((i) => (i.id === data.item.id ? data.item : i));
              inventoryRef.current = synced;
              setInventory(synced);
              saveInventoryItems(synced);
            }
          })
          .catch((err) => console.warn('Failed to update inventory item in MySQL:', err));
      } else {
        fetch('/api/inventory', {
          method: 'POST',
          headers,
          body: JSON.stringify(item),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.item) {
              const synced = inventoryRef.current.map((i) => (i.id === item.id ? data.item : i));
              inventoryRef.current = synced;
              setInventory(synced);
              saveInventoryItems(synced);
            }
          })
          .catch((err) => console.warn('Failed to create inventory item in MySQL:', err));

        // Link newly stocked material directly to Buyer Order BOM if linked
        if ((item.buyerOrderId || item.poNumber) && item.quantityMeters > 0) {
          applyBomDeltaForOrder({
            buyerOrderId: item.buyerOrderId,
            poNumber: item.poNumber,
            bomItemId: item.bomItemId,
            category: item.category,
            qtyDelta: item.quantityMeters,
            date: new Date().toISOString().split('T')[0],
            qualityGrade: item.qualityGrade,
            inventoryItemId: item.id,
          });
        }
      }
    },
    [applyBomDeltaForOrder]
  );

  // Real MySQL-backed stock deletion
  const handleDeleteInventoryItems = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const nextList = inventoryRef.current.filter((i) => !idSet.has(i.id));
    inventoryRef.current = nextList;
    setInventory(nextList);
    saveInventoryItems(nextList);

    const headers = getClientAuthHeaders();
    ids.forEach((id) => {
      fetch(`/api/inventory/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      }).catch((err) => console.warn(`Failed to delete inventory item ${id} in MySQL:`, err));
    });
  }, []);

  // Helper: post or reverse a GRN record's quantity against Stock Ledger (MySQL) and Buyer Order BOM (MySQL)
  const applyGrnStockAndBom = useCallback(
    (record: ReceiveRecord, direction: 1 | -1, itemMeta?: Partial<InventoryItem>) => {
      const qtyDelta = record.receivedQty * direction;
      const rollsDelta = (record.rollsReceived || 0) * direction;
      const nowIso = new Date().toISOString();
      const headers = getClientAuthHeaders(true);
      const existingMatch = inventoryRef.current.find(
        (i) => i.id === record.itemId || i.sku === record.sku
      );

      if (existingMatch) {
        const updatedItem: InventoryItem = {
          ...existingMatch,
          quantityMeters: Math.max(0, existingMatch.quantityMeters + qtyDelta),
          rollCount: Math.max(0, (existingMatch.rollCount || 0) + rollsDelta),
          qualityGrade: direction > 0 ? record.qualityGrade || existingMatch.qualityGrade : existingMatch.qualityGrade,
          warehouseLocation: record.warehouseLocation || existingMatch.warehouseLocation,
          poNumber: record.poNumber || existingMatch.poNumber,
          styleNumber: record.styleNumber || existingMatch.styleNumber,
          buyerOrderId: record.buyerOrderId || existingMatch.buyerOrderId,
          buyerName: record.buyerName || existingMatch.buyerName,
          bomItemId: record.bomItemId || existingMatch.bomItemId,
          updatedBy: record.approvedBy || record.receivedBy,
          lastUpdatedAt: nowIso,
        };
        const nextList = inventoryRef.current.map((i) =>
          i.id === existingMatch.id ? updatedItem : i
        );
        inventoryRef.current = nextList;
        setInventory(nextList);
        saveInventoryItems(nextList);

        fetch(`/api/inventory/${encodeURIComponent(existingMatch.id)}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(updatedItem),
        }).catch((err) => console.warn('Failed to sync GRN stock update to MySQL:', err));
      } else if (direction > 0) {
        const newItem: InventoryItem = {
          id: record.itemId || `inv-${Date.now()}`,
          sku: record.sku,
          category: record.category,
          styleNumber: record.styleNumber || record.poNumber || 'GENERAL-STOCK',
          fabricType: record.itemName,
          color: itemMeta?.color || 'Standard',
          batchLot: record.batchLot,
          rollCount: record.rollsReceived || 0,
          quantityMeters: record.receivedQty,
          unit: record.unit,
          qualityGrade: record.qualityGrade || 'PENDING',
          warehouseLocation: record.warehouseLocation,
          status: record.qualityGrade === 'PENDING' ? 'INSPECTING' : 'IN_STOCK',
          qcInspectionVerdict: record.qualityGrade === 'PENDING' ? 'PENDING' : undefined,
          unitCost: itemMeta?.unitCost || 3.0,
          updatedBy: record.approvedBy || record.receivedBy,
          lastUpdatedAt: nowIso,
          createdAt: nowIso,
          supplierName: record.supplierName,
          poNumber: record.poNumber,
          buyerOrderId: record.buyerOrderId,
          buyerName: record.buyerName,
          bomItemId: record.bomItemId,
          linkedOrderNumber: record.poNumber,
        };
        const nextList = [newItem, ...inventoryRef.current];
        inventoryRef.current = nextList;
        setInventory(nextList);
        saveInventoryItems(nextList);

        fetch('/api/inventory', {
          method: 'POST',
          headers,
          body: JSON.stringify(newItem),
        }).catch((err) => console.warn('Failed to create GRN stock item in MySQL:', err));
      }

      applyBomDeltaForOrder({
        buyerOrderId: record.buyerOrderId,
        poNumber: record.poNumber,
        bomItemId: record.bomItemId,
        bomItemCode: record.bomItemCode,
        category: record.category,
        qtyDelta,
        grnNumber: record.grnNumber,
        date: record.date,
        qualityGrade: record.qualityGrade,
        inventoryItemId: existingMatch?.id || record.itemId,
      });
    },
    [applyBomDeltaForOrder]
  );

  // Bidirectional Synchronization: Receive Material (GRN)
  // PENDING GRNs await approval before posting to Stock & Order BOM; APPROVED GRNs post immediately.
  const handleReceiveMaterialLinkedToOrder = useCallback(
    (record: ReceiveRecord, itemUpdate?: Partial<InventoryItem>) => {
      persistReceiveRecords((prev) => [record, ...prev]);

      if (record.approvalStatus === 'APPROVED') {
        applyGrnStockAndBom(record, 1, itemUpdate);
      }
    },
    [persistReceiveRecords, applyGrnStockAndBom]
  );

  // Real GRN Approval / Rejection: updates stock & Buyer Order BOM in MySQL atomically with status transition
  const handleApproveReceiveRecord = useCallback(
    (
      recordId: string,
      decision: 'APPROVED' | 'REJECTED',
      notes: string
    ): { ok: boolean; error?: string } => {
      const existing = receiveRecordsRef.current.find((r) => r.id === recordId);
      if (!existing) {
        return { ok: false, error: 'GRN record not found.' };
      }
      const wasApproved = existing.approvalStatus === 'APPROVED';
      const willApprove = decision === 'APPROVED';
      const nowFormatted = new Date().toISOString().replace('T', ' ').substring(0, 16);

      const updated: ReceiveRecord = {
        ...existing,
        approvalStatus: decision,
        approvedBy: user?.name || 'Authorized Supervisor',
        approvedById: user?.id || 'usr_auth',
        approvedByRole: user?.role || 'Super Admin',
        approvedAt: nowFormatted,
        approvalNotes:
          notes ||
          (willApprove ? 'Approved for inventory receipt' : 'Rejected by authorized supervisor'),
      };

      if (!wasApproved && willApprove) {
        applyGrnStockAndBom(updated, 1);
      } else if (wasApproved && !willApprove) {
        applyGrnStockAndBom(updated, -1);
      }

      persistReceiveRecords((prev) => prev.map((r) => (r.id === recordId ? updated : r)));
      trackEntityUpdate('InventoryReceive', updated.id, updated.grnNumber, existing, updated, {
        moduleName: 'Raw Material Inventory',
        userId: user?.id,
        userName: user?.name,
        userRole: user?.role,
        summary: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'} GRN ${updated.grnNumber} (${updated.sku})`,
      });
      return { ok: true };
    },
    [user, applyGrnStockAndBom, persistReceiveRecords]
  );

  // Real SIV Approval / Rejection: validates & deducts stock on Approve, restores stock if an Approved SIV is Rejected
  const handleApproveIssueRecord = useCallback(
    (
      recordId: string,
      decision: 'APPROVED' | 'REJECTED',
      notes: string
    ): { ok: boolean; error?: string } => {
      const existing = issueRecordsRef.current.find((s) => s.id === recordId);
      if (!existing) {
        return { ok: false, error: 'SIV record not found.' };
      }

      const wasApproved = existing.approvalStatus === 'APPROVED';
      const willApprove = decision === 'APPROVED';
      const targetItem = inventoryRef.current.find(
        (i) => i.id === existing.itemId || i.sku === existing.sku
      );

      if (!wasApproved && willApprove) {
        if (!targetItem) {
          return {
            ok: false,
            error: `Cannot approve SIV ${existing.sivNumber}: SKU ${existing.sku} no longer exists in stock ledger.`,
          };
        }
        if (targetItem.quantityMeters < existing.issuedQty) {
          return {
            ok: false,
            error: `Insufficient stock for ${existing.sku}: need ${existing.issuedQty} ${existing.unit}, only ${targetItem.quantityMeters} available.`,
          };
        }

        const newQty = Math.max(0, targetItem.quantityMeters - existing.issuedQty);
        const newRolls =
          targetItem.category === 'FABRIC' && targetItem.rollCount > 0
            ? Math.max(
              0,
              Math.round(targetItem.rollCount * (newQty / (targetItem.quantityMeters || 1)))
            )
            : targetItem.rollCount;

        const updatedItem: InventoryItem = {
          ...targetItem,
          quantityMeters: newQty,
          rollCount: newRolls,
          status: newQty === 0 ? 'DISPATCHED' : targetItem.status,
          updatedBy: user?.name || existing.issuedBy,
          lastUpdatedAt: new Date().toISOString(),
        };
        handleSaveInventoryItem(updatedItem, true);
      } else if (wasApproved && !willApprove && targetItem) {
        const restoredQty = targetItem.quantityMeters + existing.issuedQty;
        const updatedItem: InventoryItem = {
          ...targetItem,
          quantityMeters: restoredQty,
          status: targetItem.status === 'DISPATCHED' ? 'IN_STOCK' : targetItem.status,
          updatedBy: user?.name || existing.issuedBy,
          lastUpdatedAt: new Date().toISOString(),
        };
        handleSaveInventoryItem(updatedItem, true);
      }

      const nowFormatted = new Date().toISOString().replace('T', ' ').substring(0, 16);
      const updatedSiv: IssueRecord = {
        ...existing,
        approvalStatus: decision,
        approvedBy: user?.name || 'Authorized Supervisor',
        approvedById: user?.id || 'usr_auth',
        approvedByRole: user?.role || 'Super Admin',
        approvedAt: nowFormatted,
        approvalNotes:
          notes ||
          (willApprove
            ? 'Approved for production floor dispatch'
            : 'Rejected by authorized supervisor'),
      };

      persistIssueRecords((prev) => prev.map((s) => (s.id === recordId ? updatedSiv : s)));
      trackEntityUpdate('InventoryIssue', updatedSiv.id, updatedSiv.sivNumber, existing, updatedSiv, {
        moduleName: 'Raw Material Inventory',
        userId: user?.id,
        userName: user?.name,
        userRole: user?.role,
        summary: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'} SIV ${updatedSiv.sivNumber} (${updatedSiv.sku})`,
      });
      return { ok: true };
    },
    [user, handleSaveInventoryItem, persistIssueRecords]
  );

  // Fetch initial & reconnect live data from backend REST API
  useEffect(() => {
    let isMounted = true;
    let inFlight = false;
    let lastFetchedAt = 0;

    async function refreshCoreData(force = false) {
      const now = Date.now();
      if (inFlight) return;
      if (!force && now - lastFetchedAt < 1500) return;
      inFlight = true;
      lastFetchedAt = now;

      try {
        const headers = getClientAuthHeaders();
        const [invRes, qmsRes, , boRes, prodRes, grnRes, sivRes] = await Promise.all([
          fetch('/api/inventory', { headers }),
          fetch('/api/qms/inspections', { headers }),
          fetch('/api/dashboard/stats', { headers }),
          fetch('/api/buyer-orders', { headers }),
          fetch('/api/production-records', { headers }),
          fetch('/api/modules/inventory_receive_records', { headers }),
          fetch('/api/modules/inventory_issue_records', { headers }),
        ]);

        if (invRes.ok) {
          const invData = await invRes.json();
          if (isMounted && Array.isArray(invData.items)) {
            inventoryRef.current = invData.items;
            setInventory(invData.items);
            saveInventoryItems(invData.items);
          }
        }

        if (grnRes && grnRes.ok) {
          const grnData = await grnRes.json();
          if (isMounted && grnData?.success) {
            const serverGrn: ReceiveRecord[] = Array.isArray(grnData.data) ? grnData.data : [];
            receiveRecordsRef.current = serverGrn;
            setReceiveRecords(serverGrn);
            try {
              localStorage.setItem('erp_inventory_receive_records', JSON.stringify(serverGrn));
            } catch { }
          }
        }

        if (sivRes && sivRes.ok) {
          const sivData = await sivRes.json();
          if (isMounted && sivData?.success) {
            const serverSiv: IssueRecord[] = Array.isArray(sivData.data) ? sivData.data : [];
            issueRecordsRef.current = serverSiv;
            setIssueRecords(serverSiv);
            try {
              localStorage.setItem('erp_inventory_issue_records', JSON.stringify(serverSiv));
            } catch { }
          }
        }

        if (qmsRes.ok) {
          const qmsData = await qmsRes.json();
          if (isMounted && Array.isArray(qmsData.records)) {
            const cleanQms = qmsData.records.filter(
              (r: InspectionRecord) => Boolean(r && r.id)
            );
            setInspections(cleanQms);
            saveStoredInspections(cleanQms);
            window.dispatchEvent(new CustomEvent('erp_inspection_records_updated'));
          }
        }

        if (boRes && boRes.ok) {
          const boData = await boRes.json();
          if (isMounted && Array.isArray(boData.orders)) {
            ordersRef.current = boData.orders;
            setOrders(boData.orders);
            try {
              localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(boData.orders));
              localStorage.setItem('erp_buyer_orders', JSON.stringify(boData.orders));
              window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
              window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
            } catch { }
          }
        }

        if (prodRes && prodRes.ok) {
          const prodData = await prodRes.json();
          if (isMounted && Array.isArray(prodData.records)) {
            const cleanProd = prodData.records.filter(
              (p: ProductionOrder) => Boolean(p && p.id)
            );
            productionOrdersRef.current = cleanProd;
            setProductionOrders(cleanProd);
            try {
              localStorage.setItem('erp_production_orders_v1', JSON.stringify(cleanProd));
              window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
              window.dispatchEvent(new CustomEvent('erp_production_defects_updated'));
            } catch { }
          }
        }
      } catch (err) {
        console.warn('REST sync fallback to persistent store:', err);
      } finally {
        inFlight = false;
      }
    }

    refreshCoreData(true);

    const handleReconnected = () => {
      refreshCoreData(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetchedAt > 5000) {
        refreshCoreData(false);
      }
    };

    window.addEventListener('erp_live_reconnected', handleReconnected);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isMounted = false;
      window.removeEventListener('erp_live_reconnected', handleReconnected);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Handle live WebSocket/SSE events
  const handleLiveEvent = useCallback((event: any) => {
    if (event.type === 'INVENTORY_UPDATE' || event.type === 'STOCK_ADJUSTED' || event.type === 'STOCK_UPDATED') {
      const updatedItem = event.item || event.payload?.item;
      if (updatedItem && updatedItem.id) {
        setInventory((prev) => {
          const index = prev.findIndex((i) => i.id === updatedItem.id);
          const next =
            index >= 0
              ? prev.map((i, idx) => (idx === index ? { ...i, ...updatedItem } : i))
              : [updatedItem, ...prev];
          inventoryRef.current = next;
          saveInventoryItems(next);
          return next;
        });
      }
    } else if (event.type === 'INVENTORY_DELETED') {
      const delId = event.itemId || event.id || event.payload?.itemId;
      if (delId) {
        setInventory((prev) => {
          const next = prev.filter((i) => i.id !== delId);
          inventoryRef.current = next;
          saveInventoryItems(next);
          return next;
        });
      }
    } else if (event.type === 'MODULE_DATA_UPDATED') {
      const modKey = event.moduleKey || event.payload?.moduleKey;
      const modData = event.data !== undefined ? event.data : event.payload?.data;
      if (modKey === 'inventory_receive_records' && Array.isArray(modData)) {
        receiveRecordsRef.current = modData;
        setReceiveRecords(modData);
        try {
          localStorage.setItem('erp_inventory_receive_records', JSON.stringify(modData));
        } catch { }
      } else if (modKey === 'inventory_issue_records' && Array.isArray(modData)) {
        issueRecordsRef.current = modData;
        setIssueRecords(modData);
        try {
          localStorage.setItem('erp_inventory_issue_records', JSON.stringify(modData));
        } catch { }
      } else if (modKey === 'production_sections' && Array.isArray(modData)) {
        try {
          localStorage.setItem('erp_module_production_sections', JSON.stringify(modData));
          window.dispatchEvent(new CustomEvent('erp_production_management_updated'));
        } catch { }
      } else if (modKey === 'production_units' && Array.isArray(modData)) {
        try {
          localStorage.setItem('erp_production_units_v1', JSON.stringify(modData));
          localStorage.setItem('erp_module_production_units', JSON.stringify(modData));
          window.dispatchEvent(new CustomEvent('erp_production_management_updated'));
        } catch { }
      } else if (modKey === 'production_floors' && Array.isArray(modData)) {
        try {
          localStorage.setItem('erp_production_floors_v1', JSON.stringify(modData));
          localStorage.setItem('erp_module_production_floors', JSON.stringify(modData));
          window.dispatchEvent(new CustomEvent('erp_production_floors_updated'));
          window.dispatchEvent(new CustomEvent('erp_production_management_updated'));
        } catch { }
      } else if (modKey === 'production_lines' && Array.isArray(modData)) {
        try {
          localStorage.setItem('erp_production_lines_v1', JSON.stringify(modData));
          localStorage.setItem('erp_module_production_lines', JSON.stringify(modData));
          window.dispatchEvent(new CustomEvent('erp_production_management_updated'));
        } catch { }
      } else if (modKey === 'production_defects' && Array.isArray(modData)) {
        try {
          localStorage.setItem('erp_production_defects', JSON.stringify(modData));
          window.dispatchEvent(new CustomEvent('erp_production_defects_updated'));
        } catch { }
      } else if (modKey === 'production_records' && Array.isArray(modData)) {
        const clean = modData.filter((p: ProductionOrder) => Boolean(p && p.id));
        productionOrdersRef.current = clean;
        setProductionOrders(clean);
        try {
          if (clean.length > 0) localStorage.removeItem('erp_zero_state');
          localStorage.setItem('erp_production_orders_v1', JSON.stringify(clean));
          window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
          window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        } catch { }
      } else if (modKey === 'buyer_orders' && Array.isArray(modData)) {
        ordersRef.current = modData;
        setOrders(modData);
        try {
          if (modData.length > 0) localStorage.removeItem('erp_zero_state');
          localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(modData));
          localStorage.setItem('erp_buyer_orders', JSON.stringify(modData));
          window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
          window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        } catch { }
      }
    } else if (event.type === 'BATCH_GRADE_UPDATED' || event.type === 'BATCH_GRADE_CHANGED') {
      const { ids, grade } = event.payload || event;
      if (Array.isArray(ids) && grade) {
        setInventory((prev) => {
          const next = prev.map((item) =>
            ids.includes(item.id)
              ? {
                ...item,
                qualityGrade: grade,
                lastUpdatedAt: new Date().toISOString(),
                updatedBy: event.payload?.updatedBy || event.user || 'Live WS',
              }
              : item
          );
          inventoryRef.current = next;
          saveInventoryItems(next);
          return next;
        });
      }
    } else if (event.type === 'AQL_INSPECTION_SUBMITTED' || event.type === 'INSPECTION_RECORDED') {
      const record = event.record || event.payload?.record;
      if (record && record.id) {
        setInspections((prev) => {
          const idx = prev.findIndex((r) => r.id === record.id);
          const next = idx >= 0
            ? prev.map((r, i) => (i === idx ? record : r))
            : [record, ...prev];
          saveStoredInspections(next);
          return next;
        });
        window.dispatchEvent(new CustomEvent('erp_inspection_records_updated'));
      }
    } else if (event.type === 'INSPECTION_DELETED') {
      const id = event.id || event.payload?.id;
      if (id) {
        setInspections((prev) => {
          const next = prev.filter((r) => r.id !== id);
          saveStoredInspections(next);
          return next;
        });
        window.dispatchEvent(new CustomEvent('erp_inspection_records_updated'));
      }
    } else if (event.type === 'PRODUCTION_RECORD_UPSERTED') {
      const rec = event.record || event.payload?.record;
      if (rec && rec.id) {
        const prev = productionOrdersRef.current;
        const idx = prev.findIndex((p) => p.id === rec.id);
        const next =
          idx >= 0
            ? prev.map((p, i) => (i === idx ? { ...p, ...rec } : p))
            : [rec, ...prev];
        productionOrdersRef.current = next;
        setProductionOrders(next);
        try {
          localStorage.removeItem('erp_zero_state');
          localStorage.setItem('erp_production_orders_v1', JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
          window.dispatchEvent(new CustomEvent('erp_production_orders_updated'));
          window.dispatchEvent(new CustomEvent('erp_production_defects_updated'));
          window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        } catch { }
      }
    } else if (event.type === 'PRODUCTION_RECORD_DELETED') {
      const delId = event.id || event.payload?.id;
      const delNum = event.orderNumber || event.payload?.orderNumber;
      if (delId || delNum) {
        const next = productionOrdersRef.current.filter((p) =>
          delId ? p.id !== delId : p.orderNumber !== delNum
        );
        productionOrdersRef.current = next;
        setProductionOrders(next);
        try {
          localStorage.setItem('erp_production_orders_v1', JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
          window.dispatchEvent(new CustomEvent('erp_production_orders_updated'));
          window.dispatchEvent(new CustomEvent('erp_production_defects_updated'));
          window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        } catch { }
      }
    } else if (event.type === 'BUYER_ORDER_UPSERTED') {
      const bo = event.order || event.payload?.order;
      if (bo && bo.id) {
        const prev = ordersRef.current;
        const idx = prev.findIndex((o) => o.id === bo.id || o.orderNumber === bo.orderNumber);
        const next =
          idx >= 0
            ? prev.map((o, i) => (i === idx ? { ...o, ...bo } : o))
            : [bo, ...prev];
        ordersRef.current = next;
        setOrders(next);
        try {
          localStorage.removeItem('erp_zero_state');
          localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(next));
          localStorage.setItem('erp_buyer_orders', JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
          window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        } catch { }
      }
    } else if (event.type === 'BUYER_ORDER_DELETED') {
      const boDelId = event.id || event.payload?.id;
      const boDelNum = event.orderNumber || event.payload?.orderNumber;
      if (boDelId || boDelNum) {
        const next = ordersRef.current.filter((o) =>
          boDelId ? o.id !== boDelId : o.orderNumber !== boDelNum
        );
        ordersRef.current = next;
        setOrders(next);
        try {
          localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(next));
          localStorage.setItem('erp_buyer_orders', JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
          window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        } catch { }
      }
    } else if (event.type === 'SYSTEM_RESET') {
      if (event.mode === 'blank') {
        clearBrowserErpDataCaches('blank');
        productionOrdersRef.current = [];
        ordersRef.current = [];
        inventoryRef.current = [];
        receiveRecordsRef.current = [];
        issueRecordsRef.current = [];
        setProductionOrders([]);
        setOrders([]);
        setInventory([]);
        setInspections([]);
        setReceiveRecords([]);
        setIssueRecords([]);
        window.dispatchEvent(new CustomEvent('erp_system_reset_blank'));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
        window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
      } else {
        clearBrowserErpDataCaches('defaults');
        window.location.reload();
      }
    }
  }, []);

  useLiveSync(handleLiveEvent);

  // Hydrate Super Admin global settings (General, PDF Export, Notifications, Security) for all users on mount
  useEffect(() => {
    let active = true;
    const syncGlobalSettings = async () => {
      const targets = [
        {
          endpoint: '/api/modules/system_settings',
          storageKey: 'garments_erp_general_settings',
          eventName: 'erp_general_settings_updated',
        },
        {
          endpoint: '/api/modules/pdf_header_settings',
          storageKey: 'garments_erp_pdf_header_settings',
          eventName: 'erp_pdf_header_updated',
        },
        {
          endpoint: '/api/modules/notification_config',
          storageKey: 'garments_erp_notifications_config_v2',
          eventName: 'erp_notification_config_updated',
        },
        {
          endpoint: '/api/modules/security_settings',
          storageKey: 'garments_erp_security_settings',
          eventName: 'erp_security_settings_updated',
        },
      ];

      await Promise.allSettled(
        targets.map(async ({ endpoint, storageKey, eventName }) => {
          try {
            const res = await fetch(endpoint, { headers: getClientAuthHeaders() });
            if (!res.ok || !active) return;
            const json = await res.json();
            if (json?.data && typeof json.data === 'object' && !Array.isArray(json.data) && Object.keys(json.data).length > 0) {
              localStorage.setItem(storageKey, JSON.stringify(json.data));
              window.dispatchEvent(new CustomEvent(eventName, { detail: json.data }));
            }
          } catch { }
        })
      );
    };

    syncGlobalSettings();
    // Sync shared multi-PC notification feed from Server/MySQL & run daily deduplicated deadline scan
    NotificationService.syncFromServer().then(() => {
      if (!active) return;
      setTimeout(() => {
        if (!active) return;
        try {
          const readJson = (key: string) => {
            try {
              const raw = localStorage.getItem(key);
              const parsed = raw ? JSON.parse(raw) : [];
              return Array.isArray(parsed) ? parsed : [];
            } catch {
              return [];
            }
          };
          NotificationService.runAutomatedScan({
            buyerOrders: ordersRef.current?.length ? ordersRef.current : readJson('erp_buyer_orders_v1'),
            inventory: inventoryRef.current?.length ? inventoryRef.current : readJson('erp_inventory_v1'),
            capas: readJson('erp_module_capa_records'),
            calibrations: readJson('erp_module_calibration_devices'),
            audits: readJson('erp_module_audit_records'),
          });
        } catch {}
      }, 2800);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Handle system reset to blank clean slate
  useEffect(() => {
    const handleSystemResetBlank = () => {
      productionOrdersRef.current = [];
      ordersRef.current = [];
      inventoryRef.current = [];
      receiveRecordsRef.current = [];
      issueRecordsRef.current = [];
      setProductionOrders([]);
      setOrders([]);
      setInventory([]);
      setInspections([]);
      setReceiveRecords([]);
      setIssueRecords([]);
      clearBrowserErpDataCaches('blank');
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
      } catch { }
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
          productionOrdersRef.current = [];
          setProductionOrders([]);
          return;
        }
        const raw = localStorage.getItem('erp_production_orders_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const clean = parsed.filter((p: ProductionOrder) => p && p.id && !p.id.startsWith('po-rec-'));
            if (JSON.stringify(clean) !== JSON.stringify(productionOrdersRef.current)) {
              productionOrdersRef.current = clean;
              setProductionOrders(clean);
            }
          }
        }
      } catch { }
    };
    window.addEventListener('erp_production_records_updated', handleProdRecordsUpdated);
    return () => window.removeEventListener('erp_production_records_updated', handleProdRecordsUpdated);
  }, []);

  const applyLocalProductionSnapshot = useCallback((nextList: ProductionOrder[]) => {
    const clean = nextList.filter((p) => p && p.id && !p.id.startsWith('po-rec-'));
    productionOrdersRef.current = clean;
    setProductionOrders(clean);
    if (typeof window !== 'undefined') {
      try {
        if (clean.length > 0) {
          localStorage.removeItem('erp_zero_state');
        }
        localStorage.setItem('erp_production_orders_v1', JSON.stringify(clean));
        window.dispatchEvent(new CustomEvent('erp_production_orders_updated'));
        window.dispatchEvent(new CustomEvent('erp_sewing_track_updated'));
        window.dispatchEvent(new CustomEvent('erp_production_defects_updated'));
        window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
        window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
      } catch { }
    }
    return clean;
  }, []);

  const syncBuyerOrdersFromProduction = useCallback(
    (
      nextProdOrders: ProductionOrder[],
      options?: { filterPoNumbers?: string[]; savedRecord?: ProductionOrder; resetZeroIfEmpty?: boolean }
    ) => {
      handleUpdateOrders((prevBuyerOrders) => {
        const { buyerOrders, updatedCount } = computeSyncedBuyerOrders(
          prevBuyerOrders,
          nextProdOrders,
          options
        );
        return updatedCount > 0 ? buyerOrders : prevBuyerOrders;
      });
    },
    [handleUpdateOrders]
  );

  // Real MySQL-backed production record create/update with Buyer Order WIP/Stage sync
  const handleSaveProductionRecord = useCallback(
    async (record: ProductionOrder, _isEdit?: boolean) => {
      const prev = productionOrdersRef.current;
      const existsIdx = prev.findIndex((p) => p.id === record.id);
      const next =
        existsIdx >= 0
          ? prev.map((p, idx) => (idx === existsIdx ? record : p))
          : [record, ...prev];
      const cleanNext = applyLocalProductionSnapshot(next);

      if (record.orderNumber) {
        syncBuyerOrdersFromProduction(cleanNext, {
          filterPoNumbers: [record.orderNumber],
          savedRecord: record,
        });
      }

      try {
        const res = await fetch('/api/production-records', {
          method: 'POST',
          headers: getClientAuthHeaders(true),
          body: JSON.stringify({ record }),
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          erpToast(
            errBody.error || `Failed to save production record ${record.orderNumber} to MySQL`,
            'error',
            'Production Save Failed'
          );
          return;
        }
        const data = await res.json();
        if (data?.record?.id) {
          const reconciled = productionOrdersRef.current.map((p) =>
            p.id === data.record.id ? { ...p, ...data.record } : p
          );
          if (!reconciled.some((p) => p.id === data.record.id)) {
            reconciled.unshift(data.record);
          }
          applyLocalProductionSnapshot(reconciled);
        }
      } catch (err) {
        console.error('Failed to persist production record to MySQL:', err);
        erpToast(
          `Network error while saving production record ${record.orderNumber}`,
          'error',
          'Connection Error'
        );
      }
    },
    [applyLocalProductionSnapshot, syncBuyerOrdersFromProduction]
  );

  // Real MySQL-backed production record deletion + Buyer Order stage recalculation
  const handleDeleteProductionRecords = useCallback(
    async (ids: string[]) => {
      if (!ids || ids.length === 0) return;
      const idSet = new Set(ids);
      const prev = productionOrdersRef.current;
      const affectedPos = Array.from(
        new Set(prev.filter((p) => idSet.has(p.id) && p.orderNumber).map((p) => p.orderNumber))
      );
      const next = prev.filter((p) => !idSet.has(p.id));
      const cleanNext = applyLocalProductionSnapshot(next);

      if (affectedPos.length > 0) {
        syncBuyerOrdersFromProduction(cleanNext, {
          filterPoNumbers: affectedPos,
          resetZeroIfEmpty: true,
        });
      }

      try {
        const results = await Promise.all(
          ids.map((id) =>
            fetch(`/api/production-records?id=${encodeURIComponent(id)}`, {
              method: 'DELETE',
              headers: getClientAuthHeaders(),
            })
          )
        );
        const failed = results.find((r) => !r.ok);
        if (failed) {
          erpToast('One or more production records could not be deleted from MySQL', 'error');
        }
      } catch (err) {
        console.error('Failed deleting production records from MySQL:', err);
        erpToast('Network error deleting production record from server', 'error');
      }
    },
    [applyLocalProductionSnapshot, syncBuyerOrdersFromProduction]
  );

  // Handle production orders bulk update with MySQL sync + Buyer Orders' stage/WIP persistence
  const handleUpdateProductionOrders = useCallback(
    (newProdOrders: ProductionOrder[]) => {
      const clean = applyLocalProductionSnapshot(newProdOrders);
      syncBuyerOrdersFromProduction(clean);
      fetch('/api/modules/production_records', {
        method: 'POST',
        headers: getClientAuthHeaders(true),
        body: JSON.stringify({ data: clean }),
      }).catch((err) => console.warn('Failed syncing production records module to MySQL:', err));
    },
    [applyLocalProductionSnapshot, syncBuyerOrdersFromProduction]
  );

  // Handlers
  const handleSaveStockAdjust = async (id: string, updates: Partial<InventoryItem>) => {
    const previousItem = inventoryRef.current.find((i) => i.id === id);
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
      if (previousItem) {
        trackEntityUpdate('InventoryItem', id, data.item.sku || previousItem.sku, previousItem, data.item, {
          moduleName: 'Raw Material Inventory',
          userId: user?.id,
          userName: user?.name,
          userRole: user?.role,
        });
      }
    }
  };

  const handleBatchGradeUpdate = async (ids: string[], grade: QualityGrade) => {
    const prevById = new Map(inventoryRef.current.map((i) => [i.id, i]));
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

    const nowIso = new Date().toISOString();
    setInventory((prev) => {
      const next = prev.map((i) =>
        ids.includes(i.id)
          ? { ...i, qualityGrade: grade, lastUpdatedAt: nowIso }
          : i
      );
      saveInventoryItems(next);
      return next;
    });
    for (const id of ids) {
      const prevItem = prevById.get(id);
      if (prevItem) {
        trackEntityUpdate(
          'InventoryItem',
          id,
          prevItem.sku,
          prevItem,
          { ...prevItem, qualityGrade: grade, lastUpdatedAt: nowIso },
          {
            moduleName: 'Raw Material Inventory',
            userId: user?.id,
            userName: user?.name,
            userRole: user?.role,
          }
        );
      }
    }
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
      setInspections((prev) => {
        const next = [data.record, ...prev];
        saveStoredInspections(next);
        return next;
      });
      trackEntityCreate('InspectionRecord', data.record.id, data.record.inspectionCode, data.record, {
        moduleName: 'Quality Inspections',
        userId: user?.id,
        userName: user?.name,
        userRole: user?.role,
      });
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
      trackEntityCreate('InventoryItem', data.item.id, data.item.sku, data.item, {
        moduleName: 'Raw Material Inventory',
        userId: user?.id,
        userName: user?.name,
        userRole: user?.role,
      });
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
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-900 dark:text-slate-100 transition-colors">
      {impersonatingFrom && (
        <div className="shrink-0 z-50 bg-amber-500 text-slate-950 px-3 sm:px-5 py-1.5 flex items-center justify-between gap-3 text-xs font-semibold shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Testing Role View: <strong>{user?.name}</strong> ({user?.role})
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              await returnToAdminSession();
              setActiveTab('settings');
            }}
            className="px-3 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
          >
            Return to {impersonatingFrom.name}
          </button>
        </div>
      )}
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

        {/* Right Column: Pinned Top Bar + Scrollable Content + Mobile Bottom Nav */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Universal Sticky Topbar */}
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
          />
          {/* Main Content Area - Smooth vertical scroll inside 100dvh (locked single-screen on desktop for Dashboard) */}
          <main
            id="erp-main-workspace"
            className={`flex-1 ${
              activeTab === 'dashboard' ? 'overflow-y-auto lg:overflow-hidden' : 'overflow-y-auto'
            } overscroll-y-contain min-h-0 w-full bg-slate-50/60 dark:bg-slate-950/80 transition-colors`}
          >
            <div
              className={
                activeTab === 'dashboard'
                  ? 'w-full p-2 sm:p-3 lg:p-3.5 lg:h-full lg:flex lg:flex-col'
                  : 'w-full max-w-[1920px] mx-auto p-2.5 sm:p-5 lg:p-7 xl:p-8 space-y-4 sm:space-y-6 pb-8 sm:pb-12'
              }
            >
              {/* Real-time Role-Based Access Control Module Gate (Settings is always accessible for Appearance & User Profile) */}
              {activeTab !== 'settings' && !can(activeTab, 'view') ? (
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
                      onNavigateTab={(tab) => handleSafeNavigateTab(tab as NavTab)}
                    />
                  )}
                  {activeTab === 'sub_supplier' && <SubSupplierView />}
                  {activeTab === 'customer_complaint' && <CustomerComplaintView />}

                  {activeTab === 'inventory' && (
                    <InventoryView
                      items={scopedInventory}
                      orders={scopedOrders}
                      receiveRecords={receiveRecords}
                      issueRecords={issueRecords}
                      onOpenStockAdjust={(item) => {
                        setStockAdjustItem(item);
                        setIsStockAdjustOpen(true);
                      }}
                      onBatchGradeUpdate={handleBatchGradeUpdate}
                      onAddNewItem={() => setIsInwardModalOpen(true)}
                      onSaveItem={handleSaveInventoryItem}
                      onDeleteItems={handleDeleteInventoryItems}
                      onReceiveRecord={handleReceiveMaterialLinkedToOrder}
                      onReceiveRecordsChange={persistReceiveRecords}
                      onIssueRecord={(siv) => persistIssueRecords((prev) => [siv, ...prev])}
                      onIssueRecordsChange={persistIssueRecords}
                      onApproveReceive={handleApproveReceiveRecord}
                      onApproveIssue={handleApproveIssueRecord}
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
                  {activeTab === 'production' && (
                    <ProductionView
                      orders={scopedProductionOrders}
                      onUpdateOrders={handleScopedProductionOrdersUpdate}
                      onSaveRecord={handleSaveProductionRecord}
                      onDeleteRecords={handleDeleteProductionRecords}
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
                      onUpdateOrders={handleScopedOrdersUpdate}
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

          {/* Mobile App-Style Bottom Navigation Bar */}
          <MobileBottomNav
            activeTab={activeTab}
            onSelectTab={(tab) => {
              handleSafeNavigateTab(tab);
              setIsMobileSidebarOpen(false);
            }}
            onOpenDrawer={() => setIsMobileSidebarOpen((prev) => !prev)}
            isDrawerOpen={isMobileSidebarOpen}
          />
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

      <GlobalCommandPalette
        orders={scopedOrders}
        inspections={scopedInspections}
        inventory={scopedInventory}
        onNavigateTab={handleSafeNavigateTab}
        can={can}
      />
    </div>
  );
}

function ErpAppShell() {
  const { isAuthenticated, isLoading, logout } = useErpAuth();
  const { updateAppearance } = useAppearance();
  const [brandName, setBrandName] = useState('Garments ERP');
  const [setupStatus, setSetupStatus] = useState<{
    loading: boolean;
    setupCompleted: boolean;
    mode: 'demo' | 'production' | null;
    companyName?: string;
    erpName?: string;
    erpTagline?: string;
    erpLogoUrl?: string;
    loginBgLightUrl?: string;
    loginBgDarkUrl?: string;
  }>({
    loading: true,
    setupCompleted: false,
    mode: null,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem('garments_erp_general_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        const name = (parsed?.tradeName || parsed?.companyLegalName || '').trim();
        if (name) setBrandName(name);
      }
    } catch {}
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadSetupStatus() {
      try {
        const res = await fetch('/api/setup/status', { cache: 'no-store' });
        if (!res.ok) {
          if (isMounted) {
            setSetupStatus({ loading: false, setupCompleted: true, mode: null });
          }
          return;
        }
        const data = await res.json();
        if (!isMounted) return;

        if (data.mode) {
          try {
            localStorage.setItem('erp_setup_mode', data.mode);
          } catch {}
        }
        if (data.isZeroState && data.mode === 'production') {
          try {
            localStorage.setItem('erp_zero_state', 'true');
          } catch {}
        }
        if (data.appearanceDefaults && typeof data.appearanceDefaults === 'object') {
          try {
            if (!localStorage.getItem('garments_qms_ultra_appearance_v5')) {
              updateAppearance(data.appearanceDefaults);
            }
          } catch {}
        }
        if (data.companyName || data.erpName) {
          setBrandName(data.companyName || data.erpName);
        }

        setSetupStatus({
          loading: false,
          setupCompleted: Boolean(data.setupCompleted),
          mode: data.mode || null,
          companyName: data.companyName || undefined,
          erpName: data.erpName || undefined,
          erpTagline: data.erpTagline || undefined,
          erpLogoUrl: data.erpLogoUrl || undefined,
          loginBgLightUrl: data.loginBgLightUrl || undefined,
          loginBgDarkUrl: data.loginBgDarkUrl || undefined,
        });
      } catch {
        if (isMounted) {
          setSetupStatus({ loading: false, setupCompleted: true, mode: null });
        }
      }
    }

    loadSetupStatus();

    const handleReopened = () => {
      try {
        localStorage.removeItem('erp_setup_mode');
      } catch {}
      logout();
      setSetupStatus({ loading: false, setupCompleted: false, mode: null });
    };

    const handleGeneralSettingsUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      if (!detail || typeof detail !== 'object') return;
      const nextCompany =
        (typeof detail.companyLegalName === 'string' && detail.companyLegalName.trim()) ||
        (typeof detail.tradeName === 'string' && detail.tradeName.trim()) ||
        undefined;
      if (nextCompany) setBrandName(nextCompany);
      setSetupStatus((prev) => ({
        ...prev,
        companyName: nextCompany ?? prev.companyName,
        erpName:
          typeof detail.erpName === 'string' ? detail.erpName.trim() || undefined : prev.erpName,
        erpTagline:
          typeof detail.erpTagline === 'string' ? detail.erpTagline.trim() || undefined : prev.erpTagline,
        erpLogoUrl:
          typeof detail.erpLogoUrl === 'string' ? detail.erpLogoUrl.trim() || undefined : prev.erpLogoUrl,
        loginBgLightUrl:
          typeof detail.loginBgLightUrl === 'string'
            ? detail.loginBgLightUrl.trim() || undefined
            : prev.loginBgLightUrl,
        loginBgDarkUrl:
          typeof detail.loginBgDarkUrl === 'string'
            ? detail.loginBgDarkUrl.trim() || undefined
            : prev.loginBgDarkUrl,
      }));
    };

    window.addEventListener('erp_setup_reopened', handleReopened);
    window.addEventListener('erp_general_settings_updated', handleGeneralSettingsUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener('erp_setup_reopened', handleReopened);
      window.removeEventListener('erp_general_settings_updated', handleGeneralSettingsUpdated);
    };
  }, [logout, updateAppearance]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const clean = (brandName || '').trim();
    document.title =
      clean && clean !== 'Garments ERP' && clean !== 'Garments QMS ERP' && clean !== 'Garments QMS ERP (Demo)'
        ? `${clean} — Garments ERP`
        : 'Garments ERP';
  }, [brandName]);

  if (isLoading || setupStatus.loading) {
    return (
      <ErpBootSplash
        brandName={brandName}
        logoUrl={setupStatus.erpLogoUrl}
        authReady={!isLoading}
        setupReady={!setupStatus.loading}
      />
    );
  }

  if (!setupStatus.setupCompleted) {
    return (
      <SetupWizard
        onSetupComplete={(res) => {
          if (res.companyName || res.erpName) {
            setBrandName(res.companyName || res.erpName || 'Garments ERP');
          }
          setSetupStatus({
            loading: false,
            setupCompleted: true,
            mode: res.mode,
            companyName: res.companyName,
            erpName: res.erpName,
            erpTagline: res.erpTagline,
            erpLogoUrl: res.erpLogoUrl,
          });
        }}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginPage
        setupMode={setupStatus.mode}
        brandInfo={{
          companyName: setupStatus.companyName,
          erpName: setupStatus.erpName,
          erpTagline: setupStatus.erpTagline,
          erpLogoUrl: setupStatus.erpLogoUrl,
          loginBgLightUrl: setupStatus.loginBgLightUrl,
          loginBgDarkUrl: setupStatus.loginBgDarkUrl,
        }}
      />
    );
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
