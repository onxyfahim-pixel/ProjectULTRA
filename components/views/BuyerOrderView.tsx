'use client';

import React, { useState } from 'react';
import {
  ShoppingBag,
  DollarSign,
  Calendar,
  CheckCircle2,
  Truck,
  Plus,
  Eye,
  X,
  Building2,
  ShieldCheck,
  Award,
  Globe,
  Mail,
  Phone,
  Search,
  Filter,
  Trash2,
  Clock,
  Layers,
  Edit,
  Copy,
  LayoutGrid,
  List,
  Package,
  Check,
  UserCheck,
  User,
  FileDown,
  Printer,
  FileSpreadsheet,
  ClipboardCheck,
  Upload,
  ChevronDown,
  ChevronUp,
  Paperclip,
} from 'lucide-react';
import { DataTable, ColumnDef, BatchAction } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/Badge';
import { ModuleHeader, ModuleViewMode } from '@/components/ui/ModuleHeader';
import { BuyerOrder, BuyerProfile, StyleMasterRecord } from '@/lib/types/modules';
import { MOCK_BUYER_ORDERS, MOCK_BUYER_PROFILES } from '@/lib/db/modules-mock-data';
import { BuyerOrderDetailsPage } from '../modules/buyer-order/BuyerOrderDetailsPage';
import { BuyerOrderAddPage } from '../modules/buyer-order/BuyerOrderAddPage';
import { BuyerOrderEditPage } from '../modules/buyer-order/BuyerOrderEditPage';
import { AddBuyerModal } from '../modules/buyer-order/AddBuyerModal';
import { DeleteConfirmationModal } from '../modules/buyer-order/DeleteConfirmationModal';
import { ReceiveMaterialModal } from '../modules/inventory/ReceiveMaterialModal';
import { BuyerOrderExportModal } from '../modules/buyer-order/BuyerOrderExportModal';
import { BuyerOrderSingleExportModal } from '../modules/buyer-order/BuyerOrderSingleExportModal';
import { BulkPoImportModal } from '../modules/buyer-order/BulkPoImportModal';
import { StyleVaultManagerModal } from '../modules/buyer-order/StyleVaultManagerModal';
import {
  buildEffectiveStyleCatalog,
  findStyleMasterForOrder,
  groupOrdersByStyle,
  normalizeStyleKey,
  upsertStyleMasterFromOrder,
} from '../modules/buyer-order/style-master-utils';
import { InventoryItem, ReceiveRecord, InspectionRecord, CombinedPoItem } from '@/lib/types/erp';
import { calculateAqlInspection } from '@/lib/aql';
import { deriveSizeBreakdownFromOrders } from '../modules/inspection/inspection-size-utils';
import { isOrderFinalAuditPassedOrShipped } from '@/lib/utils/order-lifecycle-utils';
import { useModulePermission } from '@/hooks/use-module-permission';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useLiveModuleData } from '@/hooks/use-live-module-data';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';
import { INITIAL_INVENTORY } from '@/lib/db/mock-data';

export interface BuyerOrderViewProps {
  orders?: BuyerOrder[];
  onUpdateOrders?: (orders: BuyerOrder[]) => void;
  inventory?: InventoryItem[];
  receiveRecords?: ReceiveRecord[];
  onReceiveMaterial?: (record: ReceiveRecord, itemUpdate?: Partial<InventoryItem>) => void;
  onNavigateTab?: (tab: string) => void;
}

const EMPTY_BUYER_PROFILES: BuyerProfile[] = [];
const EMPTY_STYLE_MASTERS: StyleMasterRecord[] = [];

type OrderSubView =
  | { type: 'none' }
  | { type: 'details'; order: BuyerOrder }
  | { type: 'add' }
  | { type: 'edit'; order: BuyerOrder };

export function BuyerOrderView({
  orders: propOrders,
  onUpdateOrders,
  inventory: propInventory,
  receiveRecords: propReceiveRecords,
  onReceiveMaterial,
  onNavigateTab,
}: BuyerOrderViewProps = {}) {
  const [viewMode, setViewMode] = useState<ModuleViewMode>('summary');
  const [orders, setOrders] = useState<BuyerOrder[]>(() => {
    if (propOrders !== undefined) return propOrders;
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      try {
        const raw = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    if (propInventory !== undefined) return propInventory;
    if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') return [];
    return INITIAL_INVENTORY;
  });
  const [receiveRecords, setReceiveRecords] = useState<ReceiveRecord[]>(() => {
    if (propReceiveRecords !== undefined) return propReceiveRecords;
    if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') return [];
    return [];
  });
  const [buyers, setBuyers] = useLiveModuleData<BuyerProfile[]>(
    'erp_buyers_list',
    MOCK_BUYER_PROFILES,
    'erp_buyer_profiles_v1'
  );
  const [styleMasters, setStyleMasters] = useLiveModuleData<StyleMasterRecord[]>(
    'style_master',
    EMPTY_STYLE_MASTERS,
    'erp_style_master_v1'
  );
  const [preselectedStyleForAdd, setPreselectedStyleForAdd] = useState<StyleMasterRecord | null>(null);
  const [styleVaultModal, setStyleVaultModal] = useState<{
    isOpen: boolean;
    style: StyleMasterRecord | null;
  }>({ isOpen: false, style: null });
  const [styleSearch, setStyleSearch] = useState('');
  const [styleBuyerFilter, setStyleBuyerFilter] = useState('ALL');
  const [expandedStyleKeys, setExpandedStyleKeys] = useState<Record<string, boolean>>({});

  const effectiveStyles = React.useMemo(
    () => buildEffectiveStyleCatalog(styleMasters, orders),
    [styleMasters, orders]
  );

  const styleGroups = React.useMemo(
    () => groupOrdersByStyle(orders, effectiveStyles),
    [orders, effectiveStyles]
  );

  const { user } = useErpAuth();
  const { canCreate, canEdit, canDelete, canExport, canStartInspection } = useModulePermission('buyer_order');

  // Sync prop changes
  React.useEffect(() => {
    if (propOrders !== undefined) {
      setOrders(propOrders);
    }
  }, [propOrders]);

  React.useEffect(() => {
    if (propInventory !== undefined) {
      setInventory(propInventory);
    }
  }, [propInventory]);

  React.useEffect(() => {
    if (propReceiveRecords !== undefined) {
      setReceiveRecords(propReceiveRecords);
    }
  }, [propReceiveRecords]);

  // Real-time synchronization and system reset listeners
  React.useEffect(() => {
    const handleSyncOrders = () => {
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
    const handleResetBlank = () => {
      setOrders([]);
      setInventory([]);
      setReceiveRecords([]);
    };
    window.addEventListener('erp_buyer_orders_updated', handleSyncOrders);
    window.addEventListener('erp_system_reset_blank', handleResetBlank);
    return () => {
      window.removeEventListener('erp_buyer_orders_updated', handleSyncOrders);
      window.removeEventListener('erp_system_reset_blank', handleResetBlank);
    };
  }, []);

  // Dedicated Separate Pages for Orders (Details, Add, Edit)
  const [orderSubView, setOrderSubView] = useState<OrderSubView>({ type: 'none' });

  // Keep details page refreshed if order data updates
  React.useEffect(() => {
    if (orderSubView.type === 'details') {
      const refreshed = orders.find((o) => o.id === orderSubView.order.id);
      if (refreshed && refreshed !== orderSubView.order) {
        setOrderSubView({ type: 'details', order: refreshed });
      }
    }
  }, [orders]);

  // Inward Receive Modal State
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [orderForReceiveModal, setOrderForReceiveModal] = useState<BuyerOrder | null>(null);

  // Delete Confirmation Modals
  const [orderDeleteModal, setOrderDeleteModal] = useState<{
    isOpen: boolean;
    orders: BuyerOrder[];
  } | null>(null);

  const [buyerDeleteModal, setBuyerDeleteModal] = useState<{
    isOpen: boolean;
    buyers: BuyerProfile[];
  } | null>(null);

  // Buyer modal state
  const [isAddBuyerOpen, setIsAddBuyerOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [buyerToEdit, setBuyerToEdit] = useState<BuyerProfile | null>(null);
  const [selectedBuyerForModal, setSelectedBuyerForModal] = useState<BuyerProfile | null>(null);

  // Buyer View layout mode: Grid vs Table
  const [buyerViewType, setBuyerViewType] = useState<'grid' | 'table'>('grid');

  // Filters & Search
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderBuyerFilter, setOrderBuyerFilter] = useState('ALL');

  const [buyerSearch, setBuyerSearch] = useState('');
  const [buyerSegmentFilter, setBuyerSegmentFilter] = useState('ALL');

  // Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Launch Single or Combined Final Inspection directly from selected Buyer Order(s)
  const handleLaunchInspectionForOrders = (selectedOrders: BuyerOrder[]) => {
    if (!canStartInspection) {
      showToast('Access Denied: Your role does not have Start Inspection permission.');
      return;
    }
    if (!selectedOrders || selectedOrders.length === 0) return;

    const eligibleOrders = selectedOrders.filter((o) => !isOrderFinalAuditPassedOrShipped(o));
    if (eligibleOrders.length === 0) {
      showToast('Selected PO(s) have already passed Final Inspection or shipped.');
      return;
    }

    const skippedCount = selectedOrders.length - eligibleOrders.length;
    const isCombined = eligibleOrders.length > 1;
    const primary = eligibleOrders[0];
    const totalOrderQty = eligibleOrders.reduce((s, o) => s + (Number(o.orderQuantity) || 0), 0);
    const combinedPoItems: CombinedPoItem[] = eligibleOrders.map((o) => ({
      poNumber: o.orderNumber,
      orderQuantity: Number(o.orderQuantity) || 0,
      cartonCount: Math.ceil((Number(o.orderQuantity) || 0) / 24),
      styleNumber: o.styleNumber || '',
      colorOrDestination: `${o.buyerName} Shipment`,
    }));
    const totalCartons = combinedPoItems.reduce((s, c) => s + (Number(c.cartonCount) || 0), 0);
    const aqlCalc = calculateAqlInspection(totalOrderQty, '2.5', '4.0');
    const mergedSizes = deriveSizeBreakdownFromOrders(
      eligibleOrders,
      totalOrderQty,
      aqlCalc.sampleSize
    );

    const uniqueStyles = Array.from(new Set(eligibleOrders.map((o) => o.styleNumber).filter(Boolean)));
    const uniqueBuyers = Array.from(new Set(eligibleOrders.map((o) => o.buyerName).filter(Boolean)));

    const draftRecord: Partial<InspectionRecord> = {
      id: `insp-draft-${Date.now()}`,
      inspectionCode: `QMS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      inspectionType: 'FINAL',
      stage: 'FINISHING_PACKING',
      buyerOrderId: primary.id,
      orderNumber: eligibleOrders.map((o) => o.orderNumber).join(', '),
      poNumbers: eligibleOrders.map((o) => o.orderNumber),
      combinedOrders: combinedPoItems,
      isCombinedInspection: isCombined,
      buyer: uniqueBuyers[0] || primary.buyerName,
      styleNumber: uniqueStyles.join(', '),
      styleDescription: isCombined
        ? `Combined Inspection (${eligibleOrders.length} POs): ${eligibleOrders.map((o) => o.orderNumber).join(', ')}`
        : primary.styleDescription || '',
      orderQuantity: totalOrderQty,
      lotQuantity: totalOrderQty,
      cartonCount: totalCartons,
      packedPercent: 100,
      sampleSize: aqlCalc.sampleSize,
      passCount: aqlCalc.sampleSize,
      defectCount: 0,
      majorDefects: 0,
      minorDefects: 0,
      criticalDefects: 0,
      status: 'PASSED',
      sizeBreakdown: mergedSizes,
      inspectionDate: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      inspectionBy: 'SELF',
      inspectorName: '',
      factoryUnit: primary.factoryUnit || 'Unit 01 (Dhaka Complex)',
      shift: 'Morning Shift A (08:00 - 16:30)',
      remarks: isCombined
        ? `Combined Final Inspection launched from Buyer Orders for ${eligibleOrders.length} POs (${eligibleOrders.map((o) => o.orderNumber).join(', ')}).${skippedCount > 0 ? ` (${skippedCount} already-passed PO skipped)` : ''}`
        : `Final Random Inspection (FRI) launched from Buyer Order ${primary.orderNumber}.`,
    };

    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('erp_pending_inspection_draft', JSON.stringify(draftRecord));
        window.dispatchEvent(new CustomEvent('erp_open_inspection_entry', { detail: draftRecord }));
      } catch {}
    }

    if (onNavigateTab) {
      onNavigateTab('inspections');
    } else {
      showToast('Prepared inspection draft — open Inspections module to continue.');
    }
  };

  // Export Modals State (Global Export & Individual Record Export)
  const [isGlobalExportModalOpen, setIsGlobalExportModalOpen] = useState(false);
  const [selectedOrdersForExport, setSelectedOrdersForExport] = useState<BuyerOrder[]>([]);
  const [isSingleExportModalOpen, setIsSingleExportModalOpen] = useState(false);
  const [orderForSingleExport, setOrderForSingleExport] = useState<BuyerOrder | null>(null);

  // KPIs
  const totalOrders = orders.length;
  const totalVolume = orders.reduce((sum, o) => sum + o.orderQuantity, 0);
  const totalFOBValue = orders.reduce((sum, o) => sum + o.orderQuantity * o.fobPrice, 0);
  const totalActiveBuyers = buyers.filter((b) => b.status === 'ACTIVE').length;

  const ensureBuyerRegisteredFromOrder = (ord: BuyerOrder) => {
    const cleanBuyer = (ord.buyerName || '').trim();
    if (!cleanBuyer) return;
    setBuyers((prev) => {
      const exists = prev.some((b) => {
        const bName = (b.name || '').trim().toLowerCase();
        const oLower = cleanBuyer.toLowerCase();
        return bName === oLower || (bName.length >= 3 && (oLower.includes(bName) || bName.includes(oLower)));
      });
      if (exists) return prev;

      const template = MOCK_BUYER_PROFILES.find(
        (m) =>
          m.name.toLowerCase() === cleanBuyer.toLowerCase() ||
          cleanBuyer.toLowerCase().includes(m.name.toLowerCase().split(' ')[0])
      );

      const newProfile: BuyerProfile = template
        ? {
            ...template,
            id: `byr-${Date.now()}`,
            name: cleanBuyer,
            brandDivision: ord.brand || template.brandDivision,
            merchandiserName: ord.merchandiserName || template.merchandiserName,
            merchandiserEmail: ord.merchandiserEmail || template.merchandiserEmail,
            merchandiserPhone: ord.merchandiserPhone || template.merchandiserPhone,
            activeOrdersCount: 0,
            totalOrderUnits: 0,
            totalFobValueUSD: 0,
          }
        : {
            id: `byr-${Date.now()}`,
            code: `BYR-${Math.floor(100 + Math.random() * 900)}`,
            name: cleanBuyer,
            brandDivision: ord.brand || 'Main Division',
            country: 'Global',
            segment: 'FAST_FASHION',
            aqlStandard: ord.qualityStandard || 'AQL 1.5 Major / 4.0 Minor',
            complianceRating: 'A+',
            auditScore: 95.0,
            contactPerson: ord.merchandiserName || 'Buyer Merchandising Desk',
            email: ord.merchandiserEmail || 'sourcing@buyer.com',
            phone: ord.merchandiserPhone || '+1 555 0100',
            merchandiserName: ord.merchandiserName || '',
            merchandiserEmail: ord.merchandiserEmail || '',
            merchandiserPhone: ord.merchandiserPhone || '',
            paymentTerms: ord.logistics?.shippingTerms ? `${ord.logistics.shippingTerms} • LC 60 Days` : 'LC 60 Days',
            activeOrdersCount: 0,
            totalOrderUnits: 0,
            totalFobValueUSD: 0,
            passRatePercent: 99.0,
            logoUrl: '',
            specialProtocols: ['OEKO-TEX Standard 100'],
            status: 'ACTIVE',
          };
      return [newProfile, ...prev];
    });
  };

  // Order CRUD Handlers
  const handleCreateOrder = (newOrder: BuyerOrder, navigateTo: 'table' | 'details' = 'table') => {
    const filtered = orders.filter((o) => o.id !== newOrder.id && o.orderNumber !== newOrder.orderNumber);
    const updated = [newOrder, ...filtered];
    setOrders(updated);
    ensureBuyerRegisteredFromOrder(newOrder);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('erp_zero_state');
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(updated));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
      }
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      fetch('/api/buyer-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify(newOrder),
      }).catch(() => {});
    } catch {}
    onUpdateOrders?.(updated);
    trackEntityCreate(
      'BUYER_ORDER',
      newOrder.id,
      newOrder.orderNumber,
      newOrder,
      {
        userName: user?.name || newOrder.createdBy || 'Authorized Merchandiser',
        userRole: user?.role || 'MERCHANDISER',
        userId: user?.id,
        summary: `Created Purchase Order ${newOrder.orderNumber} for ${newOrder.buyerName} (${newOrder.orderQuantity.toLocaleString()} pcs)`,
      }
    );
    if (navigateTo === 'details') {
      setOrderSubView({ type: 'details', order: newOrder });
    } else {
      setOrderSubView({ type: 'none' });
      setViewMode('list');
    }
    showToast(`Successfully created purchase order ${newOrder.orderNumber}`);
  };

  // Save updated Style Master Vault (Photo, Tech Pack, Measurement Sheet synced to all sibling POs)
  const handleSaveStyleVault = (updatedStyle: StyleMasterRecord) => {
    const key = normalizeStyleKey(updatedStyle.buyerName, updatedStyle.styleNumber);
    const enriched: StyleMasterRecord = {
      ...updatedStyle,
      id: updatedStyle.id || key,
      updatedBy: user?.name || updatedStyle.updatedBy || 'Merchandiser',
      updatedAt: new Date().toISOString(),
    };

    const exists = styleMasters.some(
      (s) => s.id === enriched.id || normalizeStyleKey(s.buyerName, s.styleNumber) === key
    );
    const nextStyles = exists
      ? styleMasters.map((s) =>
          s.id === enriched.id || normalizeStyleKey(s.buyerName, s.styleNumber) === key ? enriched : s
        )
      : [enriched, ...styleMasters];
    setStyleMasters(nextStyles);

    // Sync styleMasterId & shared photo onto child POs that don't have a custom override photo
    const updatedOrders = orders.map((o) => {
      if (normalizeStyleKey(o.buyerName, o.styleNumber) !== key) return o;
      return {
        ...o,
        styleMasterId: enriched.id,
        productImage: enriched.productImage || o.productImage,
      };
    });
    setOrders(updatedOrders);
    onUpdateOrders?.(updatedOrders);
    if (orderSubView.type === 'details' && normalizeStyleKey(orderSubView.order.buyerName, orderSubView.order.styleNumber) === key) {
      const refreshed = updatedOrders.find((o) => o.id === orderSubView.order.id);
      if (refreshed) setOrderSubView({ type: 'details', order: refreshed });
    }

    showToast(`Updated Style Vault for ${enriched.styleNumber} (${enriched.attachments.length} shared docs synced)`);
  };

  // Create Single or Multi-PO Batch linked to Style Master
  const handleCreateMultipleOrders = async (
    newOrders: BuyerOrder[],
    styleMasterUpdate?: StyleMasterRecord
  ) => {
    if (!newOrders || newOrders.length === 0) return;

    if (styleMasterUpdate) {
      const key = normalizeStyleKey(styleMasterUpdate.buyerName, styleMasterUpdate.styleNumber);
      const exists = styleMasters.some(
        (s) => s.id === styleMasterUpdate.id || normalizeStyleKey(s.buyerName, s.styleNumber) === key
      );
      const nextStyles = exists
        ? styleMasters.map((s) =>
            s.id === styleMasterUpdate.id || normalizeStyleKey(s.buyerName, s.styleNumber) === key
              ? { ...styleMasterUpdate, updatedBy: user?.name || styleMasterUpdate.updatedBy }
              : s
          )
        : [{ ...styleMasterUpdate, updatedBy: user?.name || styleMasterUpdate.updatedBy }, ...styleMasters];
      setStyleMasters(nextStyles);
    }

    if (newOrders.length === 1) {
      handleCreateOrder(newOrders[0], 'table');
      setPreselectedStyleForAdd(null);
      return;
    }

    const updatedOrders = [...newOrders, ...orders];
    setOrders(updatedOrders);
    ensureBuyerRegisteredFromOrder(newOrders[0]);

    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('erp_zero_state');
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(updatedOrders));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(updatedOrders));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
      }
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      await fetch('/api/buyer-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify({ orders: newOrders, duplicateMode: 'skip' }),
      });
    } catch {}

    onUpdateOrders?.(updatedOrders);
    for (const o of newOrders) {
      trackEntityCreate('ORDER', o.id, o.orderNumber, o, {
        userName: user?.name || o.merchandiserName || 'Merchandiser',
        userRole: user?.role || 'MERCHANDISER',
        userId: user?.id,
        summary: `Created PO ${o.orderNumber} under Style ${o.styleNumber} (${o.orderQuantity.toLocaleString()} pcs)`,
      });
    }

    setPreselectedStyleForAdd(null);
    setOrderSubView({ type: 'none' });
    setViewMode('styles');
    const styleKey = normalizeStyleKey(newOrders[0].buyerName, newOrders[0].styleNumber);
    if (styleKey) {
      setExpandedStyleKeys((prev) => ({ ...prev, [styleKey]: true }));
    }
    showToast(`Created ${newOrders.length} POs linked to Style ${newOrders[0].styleNumber}`);
  };

  // Bulk PO Import Handler (Excel / CSV / Copy-Paste)
  const handleBulkImportOrders = async (
    incomingOrders: BuyerOrder[],
    duplicateMode: 'skip' | 'update'
  ) => {
    if (!incomingOrders || incomingOrders.length === 0) return;

    const existingByPo = new Map<string, BuyerOrder>();
    for (const o of orders) {
      existingByPo.set((o.orderNumber || '').trim().toLowerCase(), o);
    }

    const updatedMap = new Map<string, BuyerOrder>();
    for (const o of orders) {
      updatedMap.set((o.orderNumber || '').trim().toLowerCase(), o);
    }

    const newlyCreated: BuyerOrder[] = [];
    const newlyUpdated: BuyerOrder[] = [];
    let skippedCount = 0;

    let nextStylesAfterBulk = [...styleMasters];
    for (const rawInc of incomingOrders) {
      const matchedStyle = findStyleMasterForOrder(effectiveStyles, rawInc);
      const styleKey = normalizeStyleKey(rawInc.buyerName, rawInc.styleNumber);
      const inc: BuyerOrder = {
        ...rawInc,
        styleMasterId: matchedStyle?.id || rawInc.styleMasterId || styleKey || undefined,
        productImage: rawInc.productImage || matchedStyle?.productImage,
        smv: rawInc.smv ?? matchedStyle?.smv,
        bomItems: rawInc.bomItems && rawInc.bomItems.length > 0 ? rawInc.bomItems : matchedStyle?.bomItems,
      };
      if (styleKey) {
        nextStylesAfterBulk = upsertStyleMasterFromOrder(nextStylesAfterBulk, inc, user?.name || 'Bulk Import');
      }
      const poKey = (inc.orderNumber || '').trim().toLowerCase();
      if (!poKey) continue;
      const existing = existingByPo.get(poKey);
      if (existing) {
        if (duplicateMode === 'skip') {
          skippedCount++;
          continue;
        }
        const merged: BuyerOrder = {
          ...existing,
          ...inc,
          id: existing.id,
          lastUpdatedBy: user?.name || inc.lastUpdatedBy || 'Bulk Import',
          lastUpdatedAt: new Date().toISOString(),
        };
        updatedMap.set(poKey, merged);
        newlyUpdated.push(merged);
      } else {
        updatedMap.set(poKey, inc);
        newlyCreated.push(inc);
      }
    }

    // Place newly created orders at top in original spreadsheet order, followed by existing/updated orders
    const createdKeys = new Set(newlyCreated.map((o) => o.orderNumber.trim().toLowerCase()));
    const existingListUpdated = orders.map((o) => {
      const k = (o.orderNumber || '').trim().toLowerCase();
      return updatedMap.get(k) || o;
    });
    const finalOrders = [
      ...newlyCreated,
      ...existingListUpdated.filter((o) => !createdKeys.has((o.orderNumber || '').trim().toLowerCase())),
    ];

    setOrders(finalOrders);
    if (nextStylesAfterBulk.length > 0) {
      setStyleMasters(nextStylesAfterBulk);
    }

    // Auto-register any new Buyer Profiles found in the imported POs
    const seenBuyers = new Set<string>();
    for (const ord of [...newlyCreated, ...newlyUpdated]) {
      const bk = (ord.buyerName || '').trim().toLowerCase();
      if (bk && !seenBuyers.has(bk)) {
        seenBuyers.add(bk);
        ensureBuyerRegisteredFromOrder(ord);
      }
    }

    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('erp_zero_state');
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(finalOrders));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(finalOrders));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
        window.dispatchEvent(new CustomEvent('erp_wip_records_updated'));
      }

      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      const res = await fetch('/api/buyer-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify({
          orders: [...newlyCreated, ...newlyUpdated],
          duplicateMode,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        console.warn('Bulk PO API persist warning:', errData?.error || res.statusText);
      }
    } catch (err) {
      console.warn('Bulk PO API sync failed (saved locally):', err);
    }

    onUpdateOrders?.(finalOrders);

    const savedBatch = [...newlyCreated, ...newlyUpdated];
    if (savedBatch.length > 0) {
      const totalPcs = savedBatch.reduce((s, o) => s + (Number(o.orderQuantity) || 0), 0);
      trackEntityCreate(
        'BUYER_ORDER',
        savedBatch[0].id,
        `BULK-${savedBatch.length}-POs`,
        { count: savedBatch.length, poNumbers: savedBatch.slice(0, 10).map((o) => o.orderNumber) },
        {
          userName: user?.name || 'Authorized Merchandiser',
          userRole: user?.role || 'MERCHANDISER',
          userId: user?.id,
          summary: `Bulk imported ${newlyCreated.length} new POs${newlyUpdated.length ? `, updated ${newlyUpdated.length}` : ''} (${totalPcs.toLocaleString()} pcs total)`,
        }
      );
      setOrderSubView({ type: 'none' });
      setViewMode('list');
      showToast(
        `✓ Imported ${newlyCreated.length} new POs${newlyUpdated.length > 0 ? `, updated ${newlyUpdated.length}` : ''}${skippedCount > 0 ? `, skipped ${skippedCount} duplicates` : ''} (${totalPcs.toLocaleString()} pcs)`
      );
    } else {
      showToast(`Skipped ${skippedCount} duplicate PO(s). No new orders added.`);
    }
  };

  const handleUpdateOrder = (updatedOrder: BuyerOrder) => {
    const oldOrder = orders.find((o) => o.id === updatedOrder.id);
    const updated = orders.map((o) => (o.id === updatedOrder.id ? updatedOrder : o));
    setOrders(updated);
    ensureBuyerRegisteredFromOrder(updatedOrder);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('erp_zero_state');
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(updated));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
      }
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      fetch('/api/buyer-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify(updatedOrder),
      }).catch(() => {});
    } catch {}
    onUpdateOrders?.(updated);
    trackEntityUpdate(
      'BUYER_ORDER',
      updatedOrder.id,
      updatedOrder.orderNumber,
      oldOrder || {},
      updatedOrder,
      {
        userName: user?.name || updatedOrder.lastUpdatedBy || 'Authorized Merchandiser',
        userRole: user?.role || 'MERCHANDISER',
        userId: user?.id,
        summary: `Updated Purchase Order ${updatedOrder.orderNumber}`,
      }
    );
    setOrderSubView({ type: 'details', order: updatedOrder });
    showToast(`Saved all updates to order ${updatedOrder.orderNumber}`);
  };

  // Inward Material Receive Handler from Buyer Order Module
  const handleInwardReceive = (record: ReceiveRecord, itemUpdate?: Partial<InventoryItem>) => {
    setReceiveRecords((prev) => [record, ...prev]);

    if (itemUpdate) {
      setInventory((prev) => {
        const idx = prev.findIndex((i) => i.id === record.itemId || i.sku === record.sku);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantityMeters: updated[idx].quantityMeters + record.receivedQty,
            qualityGrade: record.qualityGrade,
            lastUpdatedAt: new Date().toISOString(),
          };
          return updated;
        } else {
          const newItem: InventoryItem = {
            id: record.itemId || `inv-${Date.now()}`,
            sku: record.sku,
            category: record.category,
            styleNumber: record.styleNumber || record.poNumber,
            fabricType: record.itemName,
            color: 'Standard',
            batchLot: record.batchLot,
            rollCount: record.rollsReceived || 0,
            quantityMeters: record.receivedQty,
            unit: record.unit,
            qualityGrade: record.qualityGrade,
            warehouseLocation: record.warehouseLocation,
            status: 'IN_STOCK',
            unitCost: itemUpdate?.unitCost || 3.0,
            updatedBy: record.receivedBy,
            lastUpdatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            supplierName: record.supplierName,
            buyerOrderId: record.buyerOrderId,
            buyerName: record.buyerName,
            poNumber: record.poNumber,
            bomItemId: record.bomItemId,
          };
          return [newItem, ...prev];
        }
      });
    }

    // Auto-update matching Buyer Order's BOM
    const updatedOrders = orders.map((o) => {
      if (o.id === record.buyerOrderId || o.orderNumber === record.poNumber) {
        let bomFound = false;
        const updatedBom = (o.bomItems || []).map((b) => {
          const isMatch =
            (record.bomItemId && b.id === record.bomItemId) ||
            (record.bomItemCode && b.itemCode === record.bomItemCode) ||
            (!record.bomItemId &&
              !bomFound &&
              ((b.itemType === 'FABRIC' && record.category === 'FABRIC') ||
                (b.itemType === 'THREAD' && record.category === 'SEWING_THREAD') ||
                (b.itemType === 'ZIPPER' && record.category === 'ZIPPERS') ||
                (b.itemType === 'BUTTON' && record.category === 'TRIMS_BUTTONS') ||
                (b.itemType === 'LABEL' && record.category === 'LABELS_PACKAGING')));

          if (isMatch && !bomFound) {
            bomFound = true;
            const newRecQty = (b.receivedQty || 0) + record.receivedQty;
            return {
              ...b,
              receivedQty: newRecQty,
              status: newRecQty >= b.totalRequired ? ('RECEIVED' as const) : ('PARTIALLY_RECEIVED' as const),
              grnNumber: record.grnNumber,
              receivedDate: record.date,
              qcGrade: record.qualityGrade,
              inventoryItemId: record.itemId,
            };
          }
          return b;
        });

        const updatedOrder = {
          ...o,
          bomItems: updatedBom,
        };

        trackEntityUpdate(
          'BUYER_ORDER',
          updatedOrder.id,
          updatedOrder.orderNumber,
          o,
          updatedOrder,
          {
            userName: user?.name || record.receivedBy || 'Authorized Merchandiser',
            userRole: user?.role || 'MERCHANDISER',
            userId: user?.id,
            summary: `Inwarded ${record.receivedQty} ${record.unit} (${record.grnNumber}) to BOM`,
          }
        );

        if (orderSubView.type === 'details' && orderSubView.order.id === o.id) {
          setOrderSubView({ type: 'details', order: updatedOrder });
        }

        return updatedOrder;
      }
      return o;
    });

    setOrders(updatedOrders);
    onUpdateOrders?.(updatedOrders);
    onReceiveMaterial?.(record, itemUpdate);

    showToast(`✓ Inwarded ${record.receivedQty} ${record.unit} under ${record.grnNumber} for PO ${record.poNumber}`);
  };

  const handleDeleteOrder = (order: BuyerOrder) => {
    setOrderDeleteModal({
      isOpen: true,
      orders: [order],
    });
  };

  const confirmDeleteOrders = async () => {
    if (!orderDeleteModal || orderDeleteModal.orders.length === 0) return;
    const idsToDelete = new Set(orderDeleteModal.orders.map((o) => o.id));
    const updated = orders.filter((o) => !idsToDelete.has(o.id));
    setOrders(updated);
    try {
      localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(updated));
      localStorage.setItem('erp_buyer_orders', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
    } catch {}
    onUpdateOrders?.(updated);

    // Call server DELETE endpoint to remove from MySQL & Central Host Store
    for (const ord of orderDeleteModal.orders) {
      trackEntityDelete(
        'BUYER_ORDER',
        ord.id,
        ord.orderNumber,
        ord,
        {
          userName: user?.name || 'Authorized Merchandiser',
          userRole: user?.role || 'MERCHANDISER',
          userId: user?.id,
          summary: `Deleted Purchase Order ${ord.orderNumber} (${ord.buyerName})`,
        }
      );
      try {
        const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
        await fetch(`/api/buyer-orders?id=${encodeURIComponent(ord.id)}`, {
          method: 'DELETE',
          headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
        });
      } catch (err) {
        console.warn('Failed to delete buyer order from server:', err);
      }
    }

    if (orderSubView.type === 'details' && idsToDelete.has(orderSubView.order.id)) {
      setOrderSubView({ type: 'none' });
    } else if (orderSubView.type === 'edit' && idsToDelete.has(orderSubView.order.id)) {
      setOrderSubView({ type: 'none' });
    }

    const count = orderDeleteModal.orders.length;
    showToast(
      count === 1
        ? `Deleted purchase order ${orderDeleteModal.orders[0].orderNumber}`
        : `Deleted ${count} purchase orders successfully`
    );
    setOrderDeleteModal(null);
  };

  const confirmDeleteBuyers = () => {
    if (!buyerDeleteModal || buyerDeleteModal.buyers.length === 0) return;
    const idsToDelete = new Set(buyerDeleteModal.buyers.map((b) => b.id));
    setBuyers((prev) => prev.filter((b) => !idsToDelete.has(b.id)));

    for (const buyer of buyerDeleteModal.buyers) {
      trackEntityDelete('BUYER_PROFILE', buyer.id, buyer.code || buyer.name, buyer, {
        userName: user?.name || 'Authorized Merchandiser',
        userRole: user?.role || 'MERCHANDISER',
        userId: user?.id,
        moduleName: 'Buyer & Orders',
        summary: `Deleted Buyer profile ${buyer.name} (${buyer.code})`,
      });
    }

    const count = buyerDeleteModal.buyers.length;
    showToast(
      count === 1
        ? `Deleted buyer ${buyerDeleteModal.buyers[0].name}`
        : `Deleted ${count} buyers successfully`
    );
    setBuyerDeleteModal(null);
  };

  const handleDuplicateOrder = (order: BuyerOrder) => {
    const duplicated: BuyerOrder = {
      ...order,
      id: `ord-dup-${Date.now()}`,
      orderNumber: `${order.orderNumber}-COPY`,
      status: 'PLANNED',
      createdAt: new Date().toISOString(),
    };
    const updated = [duplicated, ...orders];
    setOrders(updated);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('erp_zero_state');
        localStorage.setItem('erp_buyer_orders_v1', JSON.stringify(updated));
        localStorage.setItem('erp_buyer_orders', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
      }
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
      fetch('/api/buyer-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        },
        body: JSON.stringify(duplicated),
      }).catch(() => {});
    } catch {}
    onUpdateOrders?.(updated);
    trackEntityCreate('BUYER_ORDER', duplicated.id, duplicated.orderNumber, duplicated, {
      userName: user?.name || 'Authorized Merchandiser',
      userRole: user?.role || 'MERCHANDISER',
      userId: user?.id,
      summary: `Duplicated Purchase Order ${duplicated.orderNumber} from ${order.orderNumber}`,
    });
    showToast(`Duplicated order as ${duplicated.orderNumber}`);
  };

  // Buyer CRUD Handlers
  const handleSaveBuyer = (buyerData: Partial<BuyerProfile>) => {
    if (buyerToEdit) {
      const targetId = buyerToEdit.id;
      const nextBuyer = { ...buyerToEdit, ...buyerData } as BuyerProfile;
      setBuyers((prev) => prev.map((b) => (b.id === targetId ? { ...b, ...buyerData } as BuyerProfile : b)));
      trackEntityUpdate(
        'BUYER_PROFILE',
        nextBuyer.id,
        nextBuyer.code || nextBuyer.name,
        buyerToEdit,
        nextBuyer,
        {
          userName: user?.name || 'Authorized Merchandiser',
          userRole: user?.role || 'MERCHANDISER',
          userId: user?.id,
          moduleName: 'Buyer & Orders',
          summary: `Updated Buyer profile ${nextBuyer.name} (${nextBuyer.code})`,
        }
      );
      showToast(`Updated buyer ${buyerData.name || nextBuyer.name}`);
    } else {
      const newBuyer: BuyerProfile = {
        id: `byr-${Date.now()}`,
        code: buyerData.code || `BYR-${Math.floor(100 + Math.random() * 900)}`,
        name: buyerData.name || 'New Global Buyer',
        brandDivision: buyerData.brandDivision || 'Main Division',
        country: buyerData.country || 'USA',
        segment: buyerData.segment || 'FAST_FASHION',
        aqlStandard: buyerData.aqlStandard || 'AQL 1.5 Major',
        complianceRating: buyerData.complianceRating || 'A+',
        auditScore: buyerData.auditScore ?? 95.0,
        contactPerson: buyerData.contactPerson || 'Sourcing Manager',
        email: buyerData.email || 'buyer@brand.com',
        phone: buyerData.phone || '+1 555 0199',
        merchandiserName: buyerData.merchandiserName || '',
        merchandiserEmail: buyerData.merchandiserEmail || '',
        merchandiserPhone: buyerData.merchandiserPhone || '',
        paymentTerms: buyerData.paymentTerms || 'LC 60 Days',
        activeOrdersCount: 0,
        totalOrderUnits: 0,
        totalFobValueUSD: 0,
        passRatePercent: 99.0,
        logoUrl: buyerData.logoUrl || 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=150&auto=format&fit=crop&q=60',
        specialProtocols: buyerData.specialProtocols || ['OEKO-TEX Standard 100', '100% Metal Detection'],
        status: buyerData.status || 'ACTIVE',
      };
      setBuyers((prev) => [newBuyer, ...prev]);
      trackEntityCreate('BUYER_PROFILE', newBuyer.id, newBuyer.code, newBuyer, {
        userName: user?.name || 'Authorized Merchandiser',
        userRole: user?.role || 'MERCHANDISER',
        userId: user?.id,
        moduleName: 'Buyer & Orders',
        summary: `Registered new Buyer ${newBuyer.name} (${newBuyer.code})`,
      });
      showToast(`Registered new buyer ${newBuyer.name}`);
    }
    setIsAddBuyerOpen(false);
    setBuyerToEdit(null);
  };

  // Filtered Orders (filtered by status and buyer dropdowns, searchable via DataTable)
  const statusAndBuyerFilteredOrders = orders.filter((o) => {
    const matchesStatus = orderStatusFilter === 'ALL' || o.status === orderStatusFilter;
    const matchesBuyer = orderBuyerFilter === 'ALL' || o.buyerName === orderBuyerFilter;
    return matchesStatus && matchesBuyer;
  });

  // Enrich every BuyerProfile dynamically with live Active POs, Total Units & FOB Value computed from Orders
  const buyersWithLiveMetrics = React.useMemo<BuyerProfile[]>(() => {
    const matchesOrder = (order: BuyerOrder, buyer: BuyerProfile): boolean => {
      const oBuyer = (order.buyerName || '').trim().toLowerCase();
      const oBrand = (order.brand || '').trim().toLowerCase();
      const bName = (buyer.name || '').trim().toLowerCase();
      const bCode = (buyer.code || '').trim().toLowerCase();
      const bDiv = (buyer.brandDivision || '').trim().toLowerCase();
      if (!oBuyer && !oBrand) return false;
      if (oBuyer === bName || (bCode && oBuyer === bCode)) return true;
      if (
        bName &&
        (oBuyer.includes(bName) || bName.includes(oBuyer)) &&
        Math.min(oBuyer.length, bName.length) >= 3
      ) {
        return true;
      }
      const tokens = bName
        .split(/[\/,&()]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 3);
      if (tokens.some((tok) => oBuyer.includes(tok) || oBrand === tok)) return true;
      if (bDiv && oBrand && oBrand === bDiv) return true;
      return false;
    };

    return buyers.map((b) => {
      const matched = orders.filter((o) => matchesOrder(o, b));
      const activeOrdersCount = matched.filter((o) => o.status !== 'SHIPPED').length;
      const totalOrderUnits = matched.reduce((sum, o) => sum + (Number(o.orderQuantity) || 0), 0);
      const totalFobValueUSD = matched.reduce(
        (sum, o) => sum + (Number(o.orderQuantity) || 0) * (Number(o.fobPrice) || 0),
        0
      );
      return {
        ...b,
        activeOrdersCount,
        totalOrderUnits,
        totalFobValueUSD,
      };
    });
  }, [buyers, orders]);

  const formatBuyerUnits = (units: number): string => {
    if (!units || units <= 0) return '0 pcs';
    if (units < 1000) return `${units.toLocaleString()} pcs`;
    if (units < 10000) return `${(units / 1000).toFixed(1).replace(/\.0$/, '')}k pcs`;
    return `${Math.round(units / 1000).toLocaleString()}k pcs`;
  };

  const formatBuyerFob = (usd: number): string => {
    if (!usd || usd <= 0) return '$0';
    if (usd < 1000) return `$${Math.round(usd).toLocaleString()}`;
    if (usd < 10000) return `$${(usd / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return `$${Math.round(usd / 1000).toLocaleString()}k`;
  };

  // Filtered Buyers for Grid View
  const filteredBuyers = buyersWithLiveMetrics.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(buyerSearch.toLowerCase()) ||
      b.code.toLowerCase().includes(buyerSearch.toLowerCase()) ||
      b.country.toLowerCase().includes(buyerSearch.toLowerCase()) ||
      b.contactPerson.toLowerCase().includes(buyerSearch.toLowerCase());
    const matchesSegment = buyerSegmentFilter === 'ALL' || b.segment === buyerSegmentFilter;
    return matchesSearch && matchesSegment;
  });

  // Order List Column Definitions with Full Sorting & Column Filters
  const orderColumns: ColumnDef<BuyerOrder>[] = [
    {
      key: 'productImage',
      header: 'Product / Style',
      accessorKey: 'styleNumber',
      sortable: true,
      accessor: (row) => row.styleNumber,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
            {row.productImage ? (
              <img src={row.productImage} alt={row.styleNumber} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400">
                <Package className="w-5 h-5" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-mono font-bold text-blue-700 text-xs">{row.styleNumber}</div>
            <div className="text-[11px] text-slate-600 truncate max-w-[140px] sm:max-w-[200px]">
              {row.styleDescription}
            </div>
            <div className="text-[10px] text-slate-400">{row.season}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'orderNumber',
      header: 'PO & Buyer',
      accessorKey: 'orderNumber',
      sortable: true,
      accessor: (row) => row.orderNumber,
      cell: (row) => (
        <div>
          <div className="font-mono font-bold text-slate-900 text-xs">{row.orderNumber}</div>
          <div className="text-[11px] font-medium text-slate-700">{row.buyerName}</div>
          <div className="text-[10px] text-slate-500">{row.brand}</div>
        </div>
      ),
    },
    {
      key: 'merchandiser',
      header: 'Merchandiser',
      accessorKey: 'merchandiserName',
      sortable: true,
      accessor: (row) => row.merchandiserName || '',
      cell: (row) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800 truncate max-w-[140px]">
            {row.merchandiserName?.split('(')[0] || 'Farhan Rahman'}
          </div>
          <div className="text-[10px] text-slate-500 truncate max-w-[140px]">
            {row.merchandiserEmail || 'merchandising@texexport.com'}
          </div>
        </div>
      ),
    },
    {
      key: 'orderQuantity',
      header: 'Order Qty',
      accessorKey: 'orderQuantity',
      sortable: true,
      accessor: (row) => row.orderQuantity,
      align: 'right',
      cell: (row) => (
        <div className="text-right">
          <span className="font-mono font-bold text-slate-900 text-xs">
            {row.orderQuantity.toLocaleString()}
          </span>
          <span className="text-[10px] text-slate-500 block">pcs</span>
        </div>
      ),
    },
    {
      key: 'fobPrice',
      header: 'FOB & Value',
      accessorKey: 'fobPrice',
      sortable: true,
      accessor: (row) => row.orderQuantity * row.fobPrice,
      align: 'right',
      cell: (row) => {
        const val = row.orderQuantity * row.fobPrice;
        return (
          <div className="text-right">
            <span className="font-mono font-bold text-emerald-700 text-xs">
              ${val.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] text-slate-500 block font-mono">
              @ ${row.fobPrice.toFixed(2)}
            </span>
          </div>
        );
      },
    },
    {
      key: 'shipDate',
      header: 'Ship Date',
      accessorKey: 'shipDate',
      sortable: true,
      accessor: (row) => row.shipDate,
      cell: (row) => (
        <div className="text-xs font-mono">
          <div className="font-semibold text-slate-800">{row.shipDate}</div>
          <div className="text-[10px] text-slate-500">Cut: {row.cuttingStartDate || 'N/A'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      accessorKey: 'status',
      sortable: true,
      accessor: (row) => row.status,
      filterOptions: [
        { label: 'Planned', value: 'PLANNED' },
        { label: 'Cutting', value: 'CUTTING' },
        { label: 'Sewing', value: 'SEWING' },
        { label: 'Packing', value: 'PACKING' },
        { label: 'Ready Audit', value: 'READY_AUDIT' },
        { label: 'Final Audit Pass', value: 'FINAL_AUDIT_PASS' },
        { label: 'Shipped', value: 'SHIPPED' },
      ],
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          {/* 1. Details Button */}
          <button
            type="button"
            onClick={() => setOrderSubView({ type: 'details', order: row })}
            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 transition-colors cursor-pointer"
            title="Open Separate Order Details Page"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {/* 1B. Quick Start Inspection Button (RBAC gated & hidden for Final Audit Passed / Shipped orders) */}
          {canStartInspection && !isOrderFinalAuditPassedOrShipped(row) && (
            <button
              type="button"
              onClick={() => handleLaunchInspectionForOrders([row])}
              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 border border-indigo-200 transition-colors cursor-pointer"
              title="Start Final Inspection for this PO"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
            </button>
          )}

          {/* 2. Edit Button */}
          {canEdit && (
            <button
              type="button"
              onClick={() => setOrderSubView({ type: 'edit', order: row })}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Open Separate Order Edit Page"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}

          {/* 3. Export Single PO Record Button (PDF or Excel) */}
          {canExport && (
            <button
              type="button"
              onClick={() => {
                setOrderForSingleExport(row);
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
              title="Export PO Record (PDF or Excel)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}

          {/* 4. Duplicate Button */}
          {canCreate && (
            <button
              type="button"
              onClick={() => handleDuplicateOrder(row)}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Duplicate Order"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {/* 5. Delete Button */}
          {canDelete && (
            <button
              type="button"
              onClick={() => setOrderDeleteModal({ isOpen: true, orders: [row] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title="Delete Order"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Buyer List Column Definitions with Full Sorting & Filters
  const buyerColumns: ColumnDef<BuyerProfile>[] = [
    {
      key: 'name',
      header: 'Buyer / Brand',
      accessorKey: 'name',
      sortable: true,
      accessor: (b) => b.name,
      cell: (b) => (
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
            {b.logoUrl ? (
              <img src={b.logoUrl} alt={b.name} className="w-full h-full object-contain rounded-md" />
            ) : (
              <Building2 className="w-4 h-4 text-slate-400" />
            )}
          </div>
          <div>
            <div className="font-bold text-slate-900 text-xs">{b.name}</div>
            <div className="text-[10px] text-slate-500 font-mono">
              {b.code} • {b.brandDivision}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'country',
      header: 'Country & Segment',
      accessorKey: 'country',
      sortable: true,
      accessor: (b) => b.country,
      filterOptions: [
        { label: 'USA', value: 'USA' },
        { label: 'Sweden', value: 'Sweden' },
        { label: 'Spain', value: 'Spain' },
        { label: 'Japan', value: 'Japan' },
        { label: 'UK', value: 'UK' },
        { label: 'Germany', value: 'Germany' },
        { label: 'France', value: 'France' },
      ],
      cell: (b) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{b.country}</div>
          <span className="text-[10px] text-slate-500">{b.segment.replace(/_/g, ' ')}</span>
        </div>
      ),
    },
    {
      key: 'contactPerson',
      header: 'Representative QA',
      accessorKey: 'contactPerson',
      sortable: true,
      accessor: (b) => b.contactPerson,
      cell: (b) => (
        <div className="text-xs">
          <div className="font-medium text-slate-900">{b.contactPerson}</div>
          <div className="text-[10px] text-slate-500">{b.email}</div>
          {b.phone && <div className="text-[10px] text-slate-400 font-mono">{b.phone}</div>}
        </div>
      ),
    },
    {
      key: 'merchandiser',
      header: 'Assigned Merchandiser',
      accessorKey: 'merchandiserName',
      sortable: true,
      accessor: (b) => b.merchandiserName || '',
      cell: (b) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{b.merchandiserName || 'Not Assigned'}</span>
          </div>
          {b.merchandiserEmail && (
            <div className="text-[10px] text-slate-500 truncate mt-0.5">{b.merchandiserEmail}</div>
          )}
          {b.merchandiserPhone && (
            <div className="text-[10px] text-slate-500 font-mono">{b.merchandiserPhone}</div>
          )}
        </div>
      ),
    },
    {
      key: 'complianceRating',
      header: 'AQL & Rating',
      accessorKey: 'complianceRating',
      sortable: true,
      accessor: (b) => b.complianceRating,
      filterOptions: [
        { label: 'A+ Tier', value: 'A+' },
        { label: 'A Tier', value: 'A' },
        { label: 'B+ Tier', value: 'B+' },
        { label: 'B Tier', value: 'B' },
      ],
      cell: (b) => (
        <div>
          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            {b.complianceRating} ({b.auditScore}%)
          </span>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5">{b.aqlStandard}</div>
        </div>
      ),
    },
    {
      key: 'activeOrdersCount',
      header: 'Orders',
      accessorKey: 'activeOrdersCount',
      sortable: true,
      accessor: (b) => b.activeOrdersCount,
      align: 'right',
      cell: (b) => (
        <div className="text-right font-mono font-bold text-xs text-slate-900">
          {b.activeOrdersCount} POs
        </div>
      ),
    },
    {
      key: 'totalFobValueUSD',
      header: 'Total FOB Value',
      accessorKey: 'totalFobValueUSD',
      sortable: true,
      accessor: (b) => b.totalFobValueUSD,
      align: 'right',
      cell: (b) => (
        <div className="text-right font-mono font-bold text-xs text-emerald-700">
          {formatBuyerFob(b.totalFobValueUSD)}
        </div>
      ),
    },
    {
      key: 'paymentTerms',
      header: 'Payment Terms',
      accessorKey: 'paymentTerms',
      sortable: true,
      accessor: (b) => b.paymentTerms,
      align: 'right',
      cell: (b) => (
        <div className="text-right font-mono text-xs text-slate-600">
          {b.paymentTerms}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      cell: (b) => (
        <div className="flex items-center justify-center gap-1">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setBuyerToEdit(b);
                setIsAddBuyerOpen(true);
              }}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 cursor-pointer"
              title="Edit Buyer"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setBuyerDeleteModal({ isOpen: true, buyers: [b] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
              title="Delete Buyer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOrderBuyerFilter(b.name);
              setViewMode('list');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] cursor-pointer"
          >
            <span>Orders</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 sm:top-5 inset-x-3 sm:inset-x-auto sm:right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER */}
      {orderSubView.type !== 'details' && (
        <ModuleHeader
          title="Buyer & Order"
          activeView={orderSubView.type !== 'none' ? 'list' : viewMode}
          onViewChange={(mode) => {
            setOrderSubView({ type: 'none' });
            setViewMode(mode);
          }}
          customTabs={[
            { id: 'summary', label: 'Summary' },
            { id: 'list', label: 'Order List', count: orders.length },
            { id: 'styles', label: 'By Style', count: styleGroups.length },
            { id: 'buyer', label: 'Buyer List', count: buyers.length },
          ]}
          actions={
            canExport ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedOrdersForExport([]);
                  setIsGlobalExportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl transition-colors shadow-2xs hover:shadow-xs cursor-pointer shrink-0"
                title="Global Export: Detailed Summary Sheet (PDF or Excel)"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-600" />
                <span>Export Orders</span>
              </button>
            ) : null
          }
        />
      )}

      {/* RENDER DEDICATED SEPARATE SUB-PAGES IF ACTIVE */}
      {orderSubView.type === 'details' ? (
        <BuyerOrderDetailsPage
          order={orderSubView.order}
          styleMaster={findStyleMasterForOrder(effectiveStyles, orderSubView.order)}
          siblingOrders={orders.filter(
            (o) =>
              normalizeStyleKey(o.buyerName, o.styleNumber) ===
              normalizeStyleKey(orderSubView.order.buyerName, orderSubView.order.styleNumber)
          )}
          onSelectOrder={(ord) => setOrderSubView({ type: 'details', order: ord })}
          onManageStyleVault={(style) => setStyleVaultModal({ isOpen: true, style })}
          onBack={() => setOrderSubView({ type: 'none' })}
          onEdit={(ord) => setOrderSubView({ type: 'edit', order: ord })}
          onDuplicate={(ord) => {
            handleDuplicateOrder(ord);
            setOrderSubView({ type: 'none' });
          }}
          onDelete={(ord) => {
            setOrderDeleteModal({ isOpen: true, orders: [ord] });
          }}
          showToast={showToast}
          inventoryItems={inventory}
          receiveRecords={receiveRecords}
          onOpenReceiveModalForOrder={(ord) => {
            setOrderForReceiveModal(ord);
            setIsReceiveModalOpen(true);
          }}
          onStartInspectionForOrder={
            canStartInspection ? (ord) => handleLaunchInspectionForOrders([ord]) : undefined
          }
        />
      ) : orderSubView.type === 'add' ? (
        <BuyerOrderAddPage
          buyerNames={buyers.map((b) => b.name)}
          buyers={buyers}
          existingStyles={effectiveStyles}
          preselectedStyle={preselectedStyleForAdd}
          onSave={(newOrder) => {
            handleCreateOrder(newOrder, 'table');
            setPreselectedStyleForAdd(null);
          }}
          onSaveMultiple={handleCreateMultipleOrders}
          onCancel={() => {
            setPreselectedStyleForAdd(null);
            setOrderSubView({ type: 'none' });
          }}
          showToast={showToast}
        />
      ) : orderSubView.type === 'edit' ? (
        <BuyerOrderEditPage
          order={orderSubView.order}
          buyerNames={buyers.map((b) => b.name)}
          buyers={buyers}
          onSave={(updated) => {
            handleUpdateOrder(updated);
          }}
          onCancel={() => setOrderSubView({ type: 'details', order: orderSubView.order })}
          showToast={showToast}
        />
      ) : (
        <>
          {/* TAB 1: SUMMARY */}
          {viewMode === 'summary' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Total Export Orders"
                  value={totalOrders.toString()}
                  subtitle="Active buyer contracts"
                  icon={ShoppingBag}
                  tone="blue"
                  delta={{ value: '+12.5%', isPositive: true }}
                />
                <StatCard
                  title="Total Production Units"
                  value={`${(totalVolume / 1000).toFixed(1)}k pcs`}
                  subtitle="Across all buyer styles"
                  icon={Layers}
                  tone="indigo"
                  delta={{ value: '+8.2%', isPositive: true }}
                />
                <StatCard
                  title="Total FOB Value"
                  value={`$${(totalFOBValue / 1000).toFixed(0)}k`}
                  subtitle="Commercial export invoice"
                  icon={DollarSign}
                  tone="emerald"
                  delta={{ value: '+14.1%', isPositive: true }}
                />
                <StatCard
                  title="Active Buyer Brands"
                  value={totalActiveBuyers.toString()}
                  subtitle="Global apparel partners"
                  icon={Building2}
                  tone="purple"
                  delta={{ value: '+4.5%', isPositive: true }}
                />
              </div>

              {/* Status Breakdown & Quick Links */}
              <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
                <div className="lg:col-span-2 xl:col-span-2 2xl:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">
                      Production Pipeline by Stage
                    </h3>
                    <div className="flex items-center gap-3">
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => setIsBulkImportOpen(true)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Bulk Import POs</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        View Order List →
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                    {[
                      { status: 'PLANNED', label: 'Pre-Production', color: 'bg-amber-500' },
                      { status: 'CUTTING', label: 'Cutting Floor', color: 'bg-indigo-500' },
                      { status: 'SEWING', label: 'Sewing Lines', color: 'bg-blue-600' },
                      { status: 'PACKING', label: 'Finishing & Pack', color: 'bg-purple-500' },
                      { status: 'READY_AUDIT', label: 'Final QC Audit', color: 'bg-teal-600' },
                      { status: 'FINAL_AUDIT_PASS', label: 'Final Audit Pass', color: 'bg-emerald-600' },
                      { status: 'SHIPPED', label: 'Shipped & Gated', color: 'bg-slate-700' },
                    ].map((stage) => {
                      const count = orders.filter((o) => o.status === stage.status).length;
                      const qty = orders
                        .filter((o) => o.status === stage.status)
                        .reduce((sum, o) => sum + o.orderQuantity, 0);

                      return (
                        <div
                          key={stage.status}
                          onClick={() => {
                            setOrderStatusFilter(stage.status);
                            setViewMode('list');
                          }}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-800">{stage.label}</span>
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                              {count} POs
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {qty.toLocaleString()} pcs
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Buyers Widget */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">Top Buyer Accounts</h3>
                    <button
                      type="button"
                      onClick={() => setViewMode('buyer')}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      All Buyers →
                    </button>
                  </div>

                  <div className="space-y-3">
                    {[...buyersWithLiveMetrics]
                      .sort((a, b) => b.totalFobValueUSD - a.totalFobValueUSD)
                      .slice(0, 4)
                      .map((b) => (
                      <div
                        key={b.id}
                        onClick={() => {
                          setSelectedBuyerForModal(b);
                        }}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 hover:bg-blue-50/50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
                            {b.logoUrl ? (
                              <img src={b.logoUrl} alt={b.name} className="w-full h-full object-contain rounded-md" />
                            ) : (
                              <Building2 className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{b.name}</div>
                            <div className="text-[10px] text-slate-500">{b.country} • {b.segment.replace('_', ' ')}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[11px] font-mono font-bold text-emerald-700">
                            {formatBuyerFob(b.totalFobValueUSD)}
                          </span>
                          <span className="text-[10px] text-slate-400 block">{b.activeOrdersCount} POs</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ORDER LIST (ONE UNIFIED SEARCH & FILTER BAR WITH ACCENDING/DESCENDING SORTING) */}
          {viewMode === 'list' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <DataTable
                hideExport
                id="buyer-orders-table"
              emptyTitle="No buyer orders yet"
              emptyMessage="Create your first buyer PO with style numbers, GSM specs, and CRD dates to activate planning and QMS tracking."
              emptyActionLabel={canCreate ? 'Create First Buyer Order' : undefined}
              onEmptyAction={canCreate ? () => setOrderSubView({ type: 'add' }) : undefined}
                data={statusAndBuyerFilteredOrders}
                columns={orderColumns}
                searchPlaceholder="Search PO#, style, buyer, merchandiser, or season..."
                searchableKeys={[
                  'orderNumber',
                  'buyerName',
                  'styleNumber',
                  'styleDescription',
                  'season',
                  'merchandiserName',
                  'brand',
                  'status',
                ]}
                secondaryAction={
                  <div className="flex items-center gap-2">
                    <select
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PLANNED">Planned</option>
                      <option value="CUTTING">Cutting</option>
                      <option value="SEWING">Sewing</option>
                      <option value="PACKING">Packing</option>
                      <option value="READY_AUDIT">Ready Audit</option>
                      <option value="FINAL_AUDIT_PASS">Final Audit Pass</option>
                      <option value="SHIPPED">Shipped</option>
                    </select>

                    <select
                      value={orderBuyerFilter}
                      onChange={(e) => setOrderBuyerFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-colors max-w-[160px]"
                    >
                      <option value="ALL">All Buyers</option>
                      {buyers.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                }
                primaryAction={
                  canCreate ? (
                    <div className="inline-flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsBulkImportOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors shadow-2xs cursor-pointer shrink-0"
                        title="Upload multiple POs from Excel / CSV or Copy-Paste"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Bulk Import</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderSubView({ type: 'add' })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Order</span>
                      </button>
                    </div>
                  ) : null
                }
                moduleKey="buyer_order"
                onExport={(items) => {
                  setSelectedOrdersForExport(items.length < orders.length ? items : []);
                  setIsGlobalExportModalOpen(true);
                }}
                batchActions={[
                  ...(canStartInspection
                    ? [
                        {
                          label: (selected: BuyerOrder[]) =>
                            selected.length > 1
                              ? `Start Combined Inspection (${selected.length} POs)`
                              : 'Start Inspection',
                          variant: 'success' as const,
                          icon: <ClipboardCheck className="w-3.5 h-3.5" />,
                          onClick: (selected: BuyerOrder[]) => {
                            handleLaunchInspectionForOrders(selected);
                          },
                        },
                      ]
                    : []),
                  ...(canExport
                    ? [
                        {
                          label: 'Export Selected (PDF/Excel)',
                          icon: <FileDown className="w-3.5 h-3.5" />,
                          onClick: (selected: BuyerOrder[]) => {
                            setSelectedOrdersForExport(selected);
                            setIsGlobalExportModalOpen(true);
                          },
                        },
                      ]
                    : []),
                  ...(canDelete
                    ? [
                        {
                          label: 'Delete Selected',
                          variant: 'danger' as const,
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onClick: (selected: BuyerOrder[]) => {
                            setOrderDeleteModal({
                              isOpen: true,
                              orders: selected,
                            });
                          },
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          )}

          {/* TAB: BY STYLE (GROUPED STYLE VAULT + MULTI-PO TREE) */}
          {viewMode === 'styles' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-sm">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search style #, description, buyer, or PO #..."
                      value={styleSearch}
                      onChange={(e) => setStyleSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <select
                    value={styleBuyerFilter}
                    onChange={(e) => setStyleBuyerFilter(e.target.value)}
                    className="px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
                  >
                    <option value="ALL">All Buyers</option>
                    {Array.from(new Set(styleGroups.map((g) => g.styleMaster.buyerName))).sort().map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                {canCreate && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreselectedStyleForAdd(null);
                      setOrderSubView({ type: 'add' });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Style / Multi-PO</span>
                  </button>
                )}
              </div>

              {(() => {
                const q = styleSearch.trim().toLowerCase();
                const visibleGroups = styleGroups.filter((g) => {
                  if (styleBuyerFilter !== 'ALL' && g.styleMaster.buyerName !== styleBuyerFilter) return false;
                  if (q) {
                    const hay = `${g.styleMaster.styleNumber} ${g.styleMaster.styleDescription} ${g.styleMaster.buyerName} ${g.orders.map((o) => o.orderNumber).join(' ')}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                  }
                  return true;
                });

                if (visibleGroups.length === 0) {
                  return (
                    <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                      No styles match your filter.
                    </div>
                  );
                }

                return (
                  <div className="space-y-3.5">
                    {visibleGroups.map((group) => {
                      const isExpanded = expandedStyleKeys[group.key] ?? group.poCount > 1;
                      const st = group.styleMaster;
                      return (
                        <div
                          key={group.key}
                          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
                        >
                          {/* Style Master Header Card */}
                          <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <div className="w-14 h-16 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                                {st.productImage ? (
                                  <img src={st.productImage} alt={st.styleNumber} className="w-full h-full object-cover" />
                                ) : (
                                  <Package className="w-5 h-5 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                                    {st.styleNumber}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    {group.poCount} {group.poCount === 1 ? 'PO' : 'POs'}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                    {st.buyerName}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                    <Paperclip className="w-3 h-3" />
                                    {group.sharedDocsCount} Shared Doc{group.sharedDocsCount === 1 ? '' : 's'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                  {st.styleDescription || 'Garment Production Style'}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                                  <span>
                                    Total Qty: <strong className="font-mono text-slate-800 dark:text-slate-200">{group.totalOrderQty.toLocaleString()} pcs</strong>
                                  </span>
                                  <span>
                                    Total Value: <strong className="font-mono text-emerald-700">${group.totalFobValueUsd.toLocaleString()}</strong>
                                  </span>
                                  <span>
                                    Earliest CRD: <strong className="font-mono text-slate-800 dark:text-slate-200">{group.earliestShipDate}</strong>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {(canCreate || canEdit) && (
                                <button
                                  type="button"
                                  onClick={() => setStyleVaultModal({ isOpen: true, style: st })}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                                >
                                  <Paperclip className="w-3.5 h-3.5" />
                                  <span>Style Docs ({group.sharedDocsCount})</span>
                                </button>
                              )}
                              {canCreate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreselectedStyleForAdd(st);
                                    setOrderSubView({ type: 'add' });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add PO</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedStyleKeys((prev) => ({ ...prev, [group.key]: !isExpanded }))
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                <span>{isExpanded ? 'Hide POs' : `Show ${group.poCount} POs`}</span>
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          {/* Child POs List */}
                          {isExpanded && (
                            <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 overflow-x-auto">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200/80">
                                  <tr>
                                    <th className="px-4 py-2 font-bold">PO Number</th>
                                    <th className="px-3 py-2 font-bold text-right">Order Qty</th>
                                    <th className="px-3 py-2 font-bold text-right">FOB / Value</th>
                                    <th className="px-3 py-2 font-bold">Cut Start / CRD</th>
                                    <th className="px-3 py-2 font-bold text-center">Status</th>
                                    <th className="px-4 py-2 font-bold text-right">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {group.orders.map((ord) => (
                                    <tr key={ord.id} className="hover:bg-white dark:hover:bg-slate-900 transition-colors">
                                      <td className="px-4 py-2.5">
                                        <button
                                          type="button"
                                          onClick={() => setOrderSubView({ type: 'details', order: ord })}
                                          className="font-mono font-bold text-blue-700 hover:underline cursor-pointer"
                                        >
                                          {ord.orderNumber}
                                        </button>
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                                        {ord.orderQuantity.toLocaleString()} pcs
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono">
                                        <span className="font-bold text-emerald-700">${(ord.orderQuantity * ord.fobPrice).toLocaleString()}</span>
                                        <span className="text-[10px] text-slate-400 ml-1">@${ord.fobPrice.toFixed(2)}</span>
                                      </td>
                                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                                        {ord.cuttingStartDate || '—'} &rarr; <strong className="text-slate-800 dark:text-slate-200">{ord.shipDate || '—'}</strong>
                                      </td>
                                      <td className="px-3 py-2.5 text-center">
                                        <StatusBadge status={ord.status} />
                                      </td>
                                      <td className="px-4 py-2.5 text-right">
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => setOrderSubView({ type: 'details', order: ord })}
                                            className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 cursor-pointer"
                                            title="View PO Details"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                          </button>
                                          {canEdit && (
                                            <button
                                              type="button"
                                              onClick={() => setOrderSubView({ type: 'edit', order: ord })}
                                              className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 cursor-pointer"
                                              title="Edit PO"
                                            >
                                              <Edit className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                          {canStartInspection && !isOrderFinalAuditPassedOrShipped(ord) && (
                                            <button
                                              type="button"
                                              onClick={() => handleLaunchInspectionForOrders([ord])}
                                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                                              title="Start QC Inspection"
                                            >
                                              <ClipboardCheck className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 3: BUYER LIST (WITH ADD BUYER BUTTON & GRID/TABLE VIEW TOGGLE) */}
          {viewMode === 'buyer' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* GRID VIEW RENDERING */}
              {buyerViewType === 'grid' && (
                <>
                  {/* Buyer List Toolbar for Grid View */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      {/* Search */}
                      <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search buyer name, code, country..."
                          value={buyerSearch}
                          onChange={(e) => setBuyerSearch(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      {/* Segment Filter */}
                      <select
                        value={buyerSegmentFilter}
                        onChange={(e) => setBuyerSegmentFilter(e.target.value)}
                        className="w-full sm:w-auto px-3 py-2 sm:py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-medium"
                      >
                        <option value="ALL">All Segments</option>
                        <option value="FAST_FASHION">Fast Fashion</option>
                        <option value="PREMIUM_APPAREL">Premium Apparel</option>
                        <option value="SPORTSWEAR">Sportswear</option>
                        <option value="DENIM_CASUAL">Denim &amp; Casual</option>
                        <option value="BASIC_ESSENTIALS">Basic Essentials</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                      {/* GRID VS TABLE TOGGLE */}
                      <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setBuyerViewType('grid')}
                          className="p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer bg-white text-blue-600 shadow-xs"
                          title="Grid Card View"
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Grid</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBuyerViewType('table')}
                          className="p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer text-slate-600 hover:text-slate-900"
                          title="Table List View"
                        >
                          <List className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Table</span>
                        </button>
                      </div>

                      {/* ADD BUYER BUTTON */}
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => {
                            setBuyerToEdit(null);
                            setIsAddBuyerOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Buyer</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                    {filteredBuyers.map((b) => (
                      <div
                        key={b.id}
                        className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 transition-all space-y-3.5 flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          {/* Card Header with Logo & Status */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-xl border border-slate-200 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                                {b.logoUrl ? (
                                  <img
                                    src={b.logoUrl}
                                    alt={b.name}
                                    className="w-full h-full object-contain rounded-lg"
                                  />
                                ) : (
                                  <Building2 className="w-6 h-6 text-slate-400" />
                                )}
                              </div>
                              <div>
                                <span className="font-mono text-[10px] font-bold text-blue-700 uppercase">
                                  {b.code}
                                </span>
                                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                                  {b.name}
                                </h4>
                                <p className="text-[11px] text-slate-500">{b.country} • {b.brandDivision}</p>
                              </div>
                            </div>

                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {b.complianceRating} Tier
                            </span>
                          </div>

                          {/* Commercial Stats */}
                          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                            <div>
                              <span className="text-[10px] text-slate-500 block">Active POs</span>
                              <span className="font-bold text-slate-900 text-xs font-mono">
                                {b.activeOrdersCount} Orders
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-500 block">Total Units</span>
                              <span className="font-bold text-slate-900 text-xs font-mono">
                                {formatBuyerUnits(b.totalOrderUnits)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-500 block">FOB Value</span>
                              <span className="font-bold text-emerald-700 text-xs font-mono">
                                {formatBuyerFob(b.totalFobValueUSD)}
                              </span>
                            </div>
                          </div>

                          {/* Assigned Merchandiser & Contact */}
                          <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100/90 space-y-1 text-[11px]">
                            <div className="flex items-center justify-between">
                              <div className="font-bold text-blue-950 flex items-center gap-1.5 truncate">
                                <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span className="truncate">{b.merchandiserName || 'Merchandiser Unassigned'}</span>
                              </div>
                              <span className="text-[9px] font-semibold uppercase tracking-wider text-blue-700 bg-blue-100/80 px-1.5 py-0.5 rounded shrink-0">
                                Merch Lead
                              </span>
                            </div>
                            <div className="text-slate-600 truncate flex items-center gap-1.5 text-[10px]">
                              {b.merchandiserEmail && <span className="truncate">{b.merchandiserEmail}</span>}
                              {b.merchandiserEmail && b.merchandiserPhone && <span className="text-slate-300">•</span>}
                              {b.merchandiserPhone && <span className="font-mono text-slate-700 shrink-0">{b.merchandiserPhone}</span>}
                            </div>
                          </div>

                          {/* Representative QA Contact */}
                          <div className="text-[11px] space-y-0.5 pt-0.5 text-slate-600">
                            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="text-[10px] text-slate-400 font-normal">Buyer QA:</span>
                              <span className="truncate">{b.contactPerson}</span>
                            </div>
                            <div className="text-slate-500 truncate text-[10px] pl-5">{b.email} • {b.phone}</div>
                          </div>

                          {/* Special Protocols Chips */}
                          <div className="space-y-1">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                              Special QA Protocols:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {b.specialProtocols.slice(0, 2).map((p, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 text-[10px] font-medium border border-blue-100 truncate max-w-[200px]"
                                >
                                  {p}
                                </span>
                              ))}
                              {b.specialProtocols.length > 2 && (
                                <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px]">
                                  +{b.specialProtocols.length - 2} more
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Card Footer Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                          <span className="text-[10px] text-slate-500 font-mono">
                            Terms: {b.paymentTerms}
                          </span>

                          <div className="flex items-center gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBuyerToEdit(b);
                                  setIsAddBuyerOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                                title="Edit Buyer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setBuyerDeleteModal({ isOpen: true, buyers: [b] })}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                                title="Delete Buyer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setOrderBuyerFilter(b.name);
                                setViewMode('list');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <span>View Orders</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TABLE VIEW RENDERING WITH DATATABLE SORTING & CSV EXPORT */}
              {buyerViewType === 'table' && (
                <DataTable
                  hideExport
                  id="buyers-data-table"
              emptyTitle="No buyer accounts listed yet"
              emptyMessage="Buyer directories automatically aggregate once buyer purchase orders are created."
              emptyActionLabel={canCreate ? 'Create First Buyer Order' : undefined}
              onEmptyAction={canCreate ? () => setOrderSubView({ type: 'add' }) : undefined}
                  data={buyersWithLiveMetrics}
                  columns={buyerColumns}
                  searchPlaceholder="Search buyer by name, code, country, or contact..."
                  searchableKeys={['name', 'code', 'country', 'contactPerson', 'brandDivision', 'email']}
                  secondaryAction={
                    <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setBuyerViewType('grid')}
                        className="p-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer text-slate-600 hover:text-slate-900"
                        title="Grid Card View"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Grid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBuyerViewType('table')}
                        className="p-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer bg-white text-blue-600 shadow-xs"
                        title="Table List View"
                      >
                        <List className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Table</span>
                      </button>
                    </div>
                  }
                  primaryAction={
                    canCreate ? (
                      <button
                        type="button"
                        onClick={() => {
                          setBuyerToEdit(null);
                          setIsAddBuyerOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Buyer</span>
                      </button>
                    ) : null
                  }
                  moduleKey="buyer_order"
                  batchActions={[
                    {
                      label: 'Delete Selected',
                      variant: 'danger',
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      onClick: (selected) => {
                        setBuyerDeleteModal({
                          isOpen: true,
                          buyers: selected,
                        });
                      },
                    },
                    {
                      label: 'Export Selected',
                      onClick: (selected) => {
                        showToast(`Exported ${selected.length} buyer profiles`);
                      },
                    },
                  ]}
                />
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL: ADD / EDIT BUYER */}
      <AddBuyerModal
        isOpen={isAddBuyerOpen}
        onClose={() => {
          setIsAddBuyerOpen(false);
          setBuyerToEdit(null);
        }}
        onSave={handleSaveBuyer}
        initialData={buyerToEdit}
      />

      {/* MODAL: CONFIRM DELETE ORDERS */}
      <DeleteConfirmationModal
        isOpen={Boolean(orderDeleteModal?.isOpen)}
        title={
          orderDeleteModal?.orders.length === 1
            ? `Delete Order ${orderDeleteModal.orders[0].orderNumber}`
            : `Delete ${orderDeleteModal?.orders.length || 0} Purchase Orders`
        }
        itemTypeLabel="purchase order"
        items={
          orderDeleteModal?.orders.map((o) => ({
            id: o.id,
            title: `${o.orderNumber} (${o.buyerName})`,
            subtitle: `Style: ${o.styleNumber} • ${o.styleDescription}`,
            value: `${o.orderQuantity.toLocaleString()} pcs ($${((o.orderQuantity * o.fobPrice) / 1000).toFixed(1)}k)`,
          })) || []
        }
        onConfirm={confirmDeleteOrders}
        onCancel={() => setOrderDeleteModal(null)}
      />

      {/* MODAL: CONFIRM DELETE BUYERS */}
      <DeleteConfirmationModal
        isOpen={Boolean(buyerDeleteModal?.isOpen)}
        title={
          buyerDeleteModal?.buyers.length === 1
            ? `Delete Buyer ${buyerDeleteModal.buyers[0].name}`
            : `Delete ${buyerDeleteModal?.buyers.length || 0} Buyers`
        }
        itemTypeLabel="buyer profile"
        items={
          buyerDeleteModal?.buyers.map((b) => {
            const liveB = buyersWithLiveMetrics.find((m) => m.id === b.id) || b;
            return {
              id: b.id,
              title: `${b.name} (${b.code})`,
              subtitle: `${b.country} • ${b.brandDivision}`,
              value: `${liveB.activeOrdersCount} POs (${formatBuyerFob(liveB.totalFobValueUSD)})`,
            };
          }) || []
        }
        onConfirm={confirmDeleteBuyers}
        onCancel={() => setBuyerDeleteModal(null)}
      />

      {/* Receive Material Modal for Inwarding PO goods directly */}
      {isReceiveModalOpen && (
        <ReceiveMaterialModal
          isOpen={isReceiveModalOpen}
          onClose={() => {
            setIsReceiveModalOpen(false);
            setOrderForReceiveModal(null);
          }}
          onReceive={handleInwardReceive}
          existingItems={inventory}
          orders={orders}
          preSelectedOrderId={orderForReceiveModal?.id}
          preSelectedPoNumber={orderForReceiveModal?.orderNumber}
          preSelectedStyleNumber={orderForReceiveModal?.styleNumber}
        />
      )}

      {/* SHARED STYLE VAULT MANAGER MODAL (Photo, Tech Pack, Measurement Sheet synced across all POs) */}
      <StyleVaultManagerModal
        isOpen={styleVaultModal.isOpen}
        styleMaster={styleVaultModal.style}
        linkedPoCount={
          styleVaultModal.style
            ? orders.filter(
                (o) =>
                  normalizeStyleKey(o.buyerName, o.styleNumber) ===
                  normalizeStyleKey(styleVaultModal.style!.buyerName, styleVaultModal.style!.styleNumber)
              ).length
            : 0
        }
        linkedPoNumbers={
          styleVaultModal.style
            ? orders
                .filter(
                  (o) =>
                    normalizeStyleKey(o.buyerName, o.styleNumber) ===
                    normalizeStyleKey(styleVaultModal.style!.buyerName, styleVaultModal.style!.styleNumber)
                )
                .map((o) => o.orderNumber)
            : []
        }
        onClose={() => setStyleVaultModal({ isOpen: false, style: null })}
        onSave={handleSaveStyleVault}
        showToast={showToast}
      />

      {/* BULK PO IMPORT MODAL: Excel / CSV Upload & Clipboard Copy-Paste */}
      {isBulkImportOpen && (
        <BulkPoImportModal
          isOpen={isBulkImportOpen}
          onClose={() => setIsBulkImportOpen(false)}
          existingOrders={orders}
          buyers={buyers}
          currentUserName={user?.name || 'Authorized Merchandiser'}
          onBulkImportComplete={handleBulkImportOrders}
          showToast={showToast}
        />
      )}

      {/* GLOBAL EXPORT MODAL: PDF / EXCEL Detailed Summary Sheet for All or Selected Records */}
      <BuyerOrderExportModal
        isOpen={isGlobalExportModalOpen}
        onClose={() => {
          setIsGlobalExportModalOpen(false);
          setSelectedOrdersForExport([]);
        }}
        allOrders={orders}
        selectedOrders={selectedOrdersForExport}
      />

      {/* INDIVIDUAL RECORD EXPORT MODAL: PDF / EXCEL Single PO Specification */}
      <BuyerOrderSingleExportModal
        isOpen={isSingleExportModalOpen}
        order={orderForSingleExport}
        onClose={() => {
          setIsSingleExportModalOpen(false);
          setOrderForSingleExport(null);
        }}
        linkedGrn={
          orderForSingleExport
            ? receiveRecords.filter(
                (r) =>
                  r.buyerOrderId === orderForSingleExport.id ||
                  (r.poNumber &&
                    r.poNumber.trim().toLowerCase() === orderForSingleExport.orderNumber.trim().toLowerCase()) ||
                  (r.styleNumber &&
                    r.styleNumber.trim().toLowerCase() === orderForSingleExport.styleNumber.trim().toLowerCase())
              )
            : []
        }
        linkedInventory={
          orderForSingleExport
            ? inventory.filter(
                (i) =>
                  i.buyerOrderId === orderForSingleExport.id ||
                  (i.poNumber &&
                    i.poNumber.trim().toLowerCase() === orderForSingleExport.orderNumber.trim().toLowerCase()) ||
                  (i.styleNumber &&
                    i.styleNumber.trim().toLowerCase() === orderForSingleExport.styleNumber.trim().toLowerCase())
              )
            : []
        }
      />
    </div>
  );
}
