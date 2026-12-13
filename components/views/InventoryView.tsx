'use client';

import React, { useState } from 'react';
import {
  Boxes,
  Plus,
  Edit,
  Copy,
  Trash2,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Sliders,
  ShieldAlert,
  Layers,
  Archive,
  BarChart3,
  PieChart,
  DollarSign,
  Search,
  Filter,
  Eye,
  User,
  Tag,
  Building2,
  ArrowDownLeft,
  ArrowUpRight,
  Scissors,
  Factory,
  Package,
  Clock,
  Sparkles,
  FileDown,
  ShieldCheck,
  XCircle,
  X,
  Check,
} from 'lucide-react';
import { DataTable, ColumnDef, BatchAction } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { GradeBadge, StatusBadge } from '@/components/ui/Badge';
import { ModuleHeader } from '@/components/ui/ModuleHeader';
import {
  InventoryItem,
  MaterialCategory,
  QualityGrade,
  StockStatus,
  ReceiveRecord,
  IssueRecord,
} from '@/lib/types/erp';
import {
  INITIAL_INVENTORY,
} from '@/lib/db/mock-data';
import { BuyerOrder, SubSupplier } from '@/lib/types/modules';
import { MOCK_BUYER_ORDERS, MOCK_SUB_SUPPLIERS } from '@/lib/db/modules-mock-data';
import { saveInventoryItems, getInventoryItems } from '@/lib/db/inventory-store';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';
import { AddInventoryModal } from '../modules/inventory/AddInventoryModal';
import { InventoryDetailsPage } from '../modules/inventory/InventoryDetailsPage';
import { ReceiveMaterialModal } from '../modules/inventory/ReceiveMaterialModal';
import { IssueMaterialModal } from '../modules/inventory/IssueMaterialModal';
import { DeleteConfirmationModal } from '../modules/buyer-order/DeleteConfirmationModal';
import {
  InventoryExportModal,
  InventoryRegisterTab,
} from '../modules/inventory/InventoryExportModal';
import {
  InventorySingleExportModal,
  InventorySingleExportTarget,
} from '../modules/inventory/InventorySingleExportModal';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';

interface InventoryViewProps {
  items?: InventoryItem[];
  orders?: BuyerOrder[];
  subSuppliers?: SubSupplier[];
  receiveRecords?: ReceiveRecord[];
  issueRecords?: IssueRecord[];
  onOpenStockAdjust?: (item: InventoryItem) => void;
  onBatchGradeUpdate?: (ids: string[], grade: QualityGrade) => Promise<void>;
  onAddNewItem?: () => void;
  onSaveItem?: (item: InventoryItem, isEdit: boolean) => void;
  onDeleteItems?: (ids: string[]) => void;
  onReceiveRecord?: (record: ReceiveRecord, itemUpdate?: Partial<InventoryItem>) => void;
  onReceiveRecordsChange?: (records: ReceiveRecord[]) => void;
  onIssueRecord?: (record: IssueRecord) => void;
  onIssueRecordsChange?: (records: IssueRecord[]) => void;
  onApproveReceive?: (
    recordId: string,
    decision: 'APPROVED' | 'REJECTED',
    notes: string
  ) => { ok: boolean; error?: string } | void;
  onApproveIssue?: (
    recordId: string,
    decision: 'APPROVED' | 'REJECTED',
    notes: string
  ) => { ok: boolean; error?: string } | void;
}

type InventorySubView =
  | { type: 'none' }
  | { type: 'details'; item: InventoryItem };

const CATEGORY_LABELS: Record<MaterialCategory, { label: string; color: string; bg: string; border: string }> = {
  FABRIC: { label: 'Fabric (Knit/Woven)', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  SEWING_THREAD: { label: 'Sewing Thread', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  TRIMS_BUTTONS: { label: 'Trims & Buttons', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  ZIPPERS: { label: 'Zippers & Metal', color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
  INTERLINING_ELASTIC: { label: 'Interlining & Elastic', color: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200' },
  LABELS_PACKAGING: { label: 'Labels & Packaging', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  CHEMICALS_DYES: { label: 'Chemicals & Dyes', color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200' },
};

export function InventoryView({
  items: initialItems,
  orders = [],
  subSuppliers = MOCK_SUB_SUPPLIERS,
  receiveRecords: propReceiveRecords,
  issueRecords: propIssueRecords,
  onOpenStockAdjust,
  onBatchGradeUpdate,
  onAddNewItem,
  onSaveItem,
  onDeleteItems,
  onReceiveRecord,
  onReceiveRecordsChange,
  onIssueRecord,
  onIssueRecordsChange,
  onApproveReceive,
  onApproveIssue,
}: InventoryViewProps) {
  // 4 Tabs: summary, stock (Master Ledger), receive (GRN), issue (SIV)
  const [viewMode, setViewMode] = useState<'summary' | 'stock' | 'receive' | 'issue'>('summary');
  
  // Active state ledgers with localStorage persistence
  const [items, setItems] = useState<InventoryItem[]>(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') {
      return [];
    }
    if (initialItems !== undefined) {
      return initialItems;
    }
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('erp_inventory_v1') || localStorage.getItem('erp_inventory');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch {}
      }
    }
    return INITIAL_INVENTORY;
  });

  const [receiveRecords, setReceiveRecords] = useState<ReceiveRecord[]>(() => {
    if (propReceiveRecords !== undefined) return propReceiveRecords;
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      const saved = localStorage.getItem('erp_inventory_receive_records');
      if (saved !== null) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) {}
      }
    }
    return [];
  });

  const [issueRecords, setIssueRecords] = useState<IssueRecord[]>(() => {
    if (propIssueRecords !== undefined) return propIssueRecords;
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      const saved = localStorage.getItem('erp_inventory_issue_records');
      if (saved !== null) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) {}
      }
    }
    return [];
  });

  // Sync to localStorage
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true' && receiveRecords.length === 0) {
        localStorage.setItem('erp_inventory_receive_records', '[]');
        return;
      }
      localStorage.setItem('erp_inventory_receive_records', JSON.stringify(receiveRecords));
    }
  }, [receiveRecords]);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true' && issueRecords.length === 0) {
        localStorage.setItem('erp_inventory_issue_records', '[]');
        return;
      }
      localStorage.setItem('erp_inventory_issue_records', JSON.stringify(issueRecords));
    }
  }, [issueRecords]);

  // Sync items to localStorage only when InventoryView is used standalone (without parent ErpApp state)
  React.useEffect(() => {
    if (initialItems !== undefined) return;
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true' && items.length === 0) {
        localStorage.setItem('erp_inventory_v1', '[]');
        localStorage.setItem('erp_inventory', '[]');
        return;
      }
      saveInventoryItems(items);
    }
  }, [items, initialItems]);

  const { user, permissions } = useErpAuth();
  const { canCreate, canEdit, canDelete, canExport, canApprove } = useModulePermission('inventory');

  // Approval Modal State
  const [approvalModal, setApprovalModal] = useState<{
    isOpen: boolean;
    type: 'receive' | 'issue';
    record: ReceiveRecord | IssueRecord;
  } | null>(null);
  const [approvalDecision, setApprovalDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [approvalNotes, setApprovalNotes] = useState<string>('');

  const openApprovalDialog = (type: 'receive' | 'issue', record: ReceiveRecord | IssueRecord) => {
    if (!canApprove) {
      erpToast('You do not have RBAC approval permission for Inventory transactions.', 'error', 'Access Denied');
      return;
    }
    setApprovalModal({ isOpen: true, type, record });
    setApprovalDecision(record.approvalStatus === 'REJECTED' ? 'REJECTED' : 'APPROVED');
    setApprovalNotes(
      record.approvalNotes ||
        (type === 'receive'
          ? 'Physical fabric/raw material inspection passed. Authorized for inventory intake.'
          : 'Requisition verified against production line quota. Authorized for dispatch.')
    );
  };

  const handleProcessApproval = (
    type: 'receive' | 'issue',
    recordId: string,
    decision: 'APPROVED' | 'REJECTED',
    notes: string
  ) => {
    if (!canApprove) {
      erpToast('You do not have permission to approve or reject inventory transactions.', 'error', 'Access Denied');
      return;
    }

    const isSuperAdmin = Boolean(
      user?.isSuperAdmin ||
        user?.role === 'Super Admin' ||
        user?.role === 'ADMIN' ||
        (user?.role as string) === 'super_admin'
    );
    const approverName = user?.name || 'Authorized Supervisor';
    const approverId = user?.id || 'usr_auth';
    const approverRole = user?.role || 'QC Manager';
    const nowISO = new Date().toISOString();
    const formattedDate = nowISO.replace('T', ' ').substring(0, 16);

    if (type === 'receive') {
      const targetRec = receiveRecords.find((r) => r.id === recordId);
      if (!targetRec) return;
      const isSameUser =
        Boolean(user?.name) &&
        targetRec.receivedBy.toLowerCase().includes((user?.name || '').toLowerCase());
      if (decision === 'APPROVED' && isSameUser && !isSuperAdmin) {
        erpToast(
          'Dual-Authorization Policy: Another supervisor or Super Admin must approve a GRN you logged.',
          'warning',
          'Self-Approval Blocked'
        );
        return;
      }

      const res = onApproveReceive?.(recordId, decision, notes);
      if (res && !res.ok) {
        erpToast(res.error || 'Failed to process GRN approval.', 'error', 'Approval Failed');
        return;
      }

      const updated: ReceiveRecord = {
        ...targetRec,
        approvalStatus: decision,
        approvedBy: approverName,
        approvedById: approverId,
        approvedByRole: approverRole,
        approvedAt: formattedDate,
        approvalNotes:
          notes ||
          (decision === 'APPROVED'
            ? 'Approved for inventory receipt'
            : 'Rejected by authorized supervisor'),
      };
      const nextList = receiveRecords.map((r) => (r.id === recordId ? updated : r));
      setReceiveRecords(nextList);
      if (!onApproveReceive) {
        onReceiveRecordsChange?.(nextList);
      }

      trackEntityUpdate('INVENTORY_RECEIVE', targetRec.id, targetRec.grnNumber, targetRec, updated, {
        userName: approverName,
        userRole: approverRole,
        userId: approverId,
        summary: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'} Inward GRN ${targetRec.grnNumber} (${targetRec.itemName})`,
      });

      const msg =
        decision === 'APPROVED'
          ? `Approved GRN ${targetRec.grnNumber}: +${targetRec.receivedQty} ${targetRec.unit} posted to Stock & synced to linked Order BOM.`
          : `Rejected GRN ${targetRec.grnNumber}${targetRec.approvalStatus === 'APPROVED' ? ' (stock & BOM reversed).' : '.'}`;
      erpToast(msg, decision === 'APPROVED' ? 'success' : 'warning', 'GRN Authorization');
      showToast(`✓ ${msg}`);
    } else {
      const targetSiv = issueRecords.find((s) => s.id === recordId);
      if (!targetSiv) return;
      const isSameUser =
        Boolean(user?.name) &&
        targetSiv.issuedBy.toLowerCase().includes((user?.name || '').toLowerCase());
      if (decision === 'APPROVED' && isSameUser && !isSuperAdmin) {
        erpToast(
          'Dual-Authorization Policy: Another supervisor or Super Admin must approve an SIV you logged.',
          'warning',
          'Self-Approval Blocked'
        );
        return;
      }

      const res = onApproveIssue?.(recordId, decision, notes);
      if (res && !res.ok) {
        erpToast(res.error || 'Failed to process SIV approval.', 'error', 'Approval Failed');
        return;
      }

      const updated: IssueRecord = {
        ...targetSiv,
        approvalStatus: decision,
        approvedBy: approverName,
        approvedById: approverId,
        approvedByRole: approverRole,
        approvedAt: formattedDate,
        approvalNotes:
          notes ||
          (decision === 'APPROVED'
            ? 'Approved for production floor dispatch'
            : 'Rejected by authorized supervisor'),
      };
      const nextList = issueRecords.map((s) => (s.id === recordId ? updated : s));
      setIssueRecords(nextList);
      if (!onApproveIssue) {
        onIssueRecordsChange?.(nextList);
      }

      trackEntityUpdate('INVENTORY_ISSUE', targetSiv.id, targetSiv.sivNumber, targetSiv, updated, {
        userName: approverName,
        userRole: approverRole,
        userId: approverId,
        summary: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'} SIV Issue ${targetSiv.sivNumber} to ${targetSiv.departmentDetail}`,
      });

      const msg =
        decision === 'APPROVED'
          ? `Approved SIV ${targetSiv.sivNumber}: -${targetSiv.issuedQty} ${targetSiv.unit} deducted from Stock.`
          : `Rejected SIV ${targetSiv.sivNumber}${targetSiv.approvalStatus === 'APPROVED' ? ' (stock restored).' : '.'}`;
      erpToast(msg, decision === 'APPROVED' ? 'success' : 'warning', 'SIV Authorization');
      showToast(`✓ ${msg}`);
    }

    setApprovalModal(null);
  };

  // Sub-view: Detailed single-item view
  const [inventorySubView, setInventorySubView] = useState<InventorySubView>({ type: 'none' });

  // Modals
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [itemToIssue, setItemToIssue] = useState<InventoryItem | null>(null);

  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<InventoryItem | null>(null);

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    items: InventoryItem[];
  } | null>(null);

  const [deleteReceiveModal, setDeleteReceiveModal] = useState<{
    isOpen: boolean;
    records: ReceiveRecord[];
  } | null>(null);

  const [deleteIssueModal, setDeleteIssueModal] = useState<{
    isOpen: boolean;
    records: IssueRecord[];
  } | null>(null);

  // Global & Individual Export states
  const [isGlobalExportModalOpen, setIsGlobalExportModalOpen] = useState(false);
  const [selectedStockIds, setSelectedStockIds] = useState<string[]>([]);
  const [selectedReceiveIds, setSelectedReceiveIds] = useState<string[]>([]);
  const [selectedIssueIds, setSelectedIssueIds] = useState<string[]>([]);

  const [isSingleExportModalOpen, setIsSingleExportModalOpen] = useState(false);
  const [singleExportTarget, setSingleExportTarget] = useState<InventorySingleExportTarget | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MaterialCategory>('ALL');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Floating Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Sync prop changes if parent updates
  React.useEffect(() => {
    if (initialItems !== undefined) {
      if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true' && initialItems.length === 0) {
        setItems([]);
        return;
      }
      setItems(initialItems);
    }
  }, [initialItems]);

  React.useEffect(() => {
    if (propReceiveRecords !== undefined) {
      setReceiveRecords(propReceiveRecords);
    }
  }, [propReceiveRecords]);

  React.useEffect(() => {
    if (propIssueRecords !== undefined) {
      setIssueRecords(propIssueRecords);
    }
  }, [propIssueRecords]);

  // Real-time synchronization and system reset listeners
  React.useEffect(() => {
    const handleResetBlank = () => {
      setItems([]);
      setReceiveRecords([]);
      setIssueRecords([]);
      onReceiveRecordsChange?.([]);
      try {
        localStorage.setItem('erp_inventory_receive_records', '[]');
        localStorage.setItem('erp_inventory_issue_records', '[]');
        localStorage.setItem('erp_inventory_v1', '[]');
        localStorage.setItem('erp_inventory', '[]');
      } catch {}
    };

    const handleInventoryUpdated = () => {
      if (typeof window !== 'undefined' && localStorage.getItem('erp_zero_state') === 'true') {
        setItems([]);
        setReceiveRecords([]);
        setIssueRecords([]);
        return;
      }
      try {
        const rawRec = localStorage.getItem('erp_inventory_receive_records');
        if (rawRec !== null) {
          const parsed = JSON.parse(rawRec);
          if (Array.isArray(parsed)) setReceiveRecords(parsed);
        }
        const rawIssue = localStorage.getItem('erp_inventory_issue_records');
        if (rawIssue !== null) {
          const parsed = JSON.parse(rawIssue);
          if (Array.isArray(parsed)) setIssueRecords(parsed);
        }
        const rawItems = localStorage.getItem('erp_inventory_v1') || localStorage.getItem('erp_inventory');
        if (rawItems !== null) {
          const parsed = JSON.parse(rawItems);
          if (Array.isArray(parsed)) setItems(parsed);
        }
      } catch {}
    };

    window.addEventListener('erp_system_reset_blank', handleResetBlank);
    window.addEventListener('erp_inventory_updated', handleInventoryUpdated);
    window.addEventListener('erp_inventory_receive_records_updated', handleInventoryUpdated);
    window.addEventListener('erp_inventory_issue_records_updated', handleInventoryUpdated);

    // Cross-tab broadcast channel sync
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel('garments_erp_sync');
        bc.onmessage = (e) => {
          if (e.data?.type === 'SYSTEM_RESET' && e.data?.mode === 'blank') {
            handleResetBlank();
          }
        };
      } catch {}
    }

    return () => {
      window.removeEventListener('erp_system_reset_blank', handleResetBlank);
      window.removeEventListener('erp_inventory_updated', handleInventoryUpdated);
      window.removeEventListener('erp_inventory_receive_records_updated', handleInventoryUpdated);
      window.removeEventListener('erp_inventory_issue_records_updated', handleInventoryUpdated);
      if (bc) bc.close();
    };
  }, [onReceiveRecordsChange]);

  // --- HANDLER: INWARD RECEIVE MATERIAL (GRN) ---
  // Logged as PENDING until formally approved; approval posts to Stock Ledger & linked Buyer Order BOM in MySQL.
  const handleReceiveMaterial = (newRecord: ReceiveRecord, itemUpdate?: Partial<InventoryItem>) => {
    setReceiveRecords((prev) => [newRecord, ...prev]);
    onReceiveRecord?.(newRecord, itemUpdate);

    if (newRecord.approvalStatus === 'APPROVED') {
      erpToast(
        `Inwarded ${newRecord.receivedQty} ${newRecord.unit} under ${newRecord.grnNumber} and synced to Buyer Order BOM.`,
        'success',
        'GRN Posted'
      );
      showToast(`✓ Inwarded ${newRecord.receivedQty} ${newRecord.unit} under ${newRecord.grnNumber}`);
    } else {
      erpToast(
        `GRN ${newRecord.grnNumber} (${newRecord.receivedQty} ${newRecord.unit}) logged as Pending Approval. Approve it in the Inward Register to post stock & update the linked Order BOM.`,
        'info',
        'Pending GRN Approval'
      );
      showToast(`✓ Logged ${newRecord.grnNumber} (Pending Approval)`);
    }
  };

  // --- HANDLER: ISSUE MATERIAL TO FLOOR (SIV) ---
  // Logged as PENDING until formally approved; approval validates balance & deducts from Stock Ledger in MySQL.
  const handleIssueMaterial = (newSiv: IssueRecord, _itemSnapshot: InventoryItem) => {
    setIssueRecords((prev) => [newSiv, ...prev]);
    onIssueRecord?.(newSiv);

    erpToast(
      `SIV ${newSiv.sivNumber} (${newSiv.issuedQty} ${newSiv.unit} → ${newSiv.departmentDetail}) logged as Pending Approval. Approve in Store Issue Register to deduct stock.`,
      'info',
      'Pending SIV Approval'
    );
    showToast(`✓ Logged ${newSiv.sivNumber} (Pending Approval)`);
  };

  // --- HANDLER: SAVE / EDIT ITEM ---
  const handleSaveItem = (itemData: Partial<InventoryItem>) => {
    if (itemToEdit) {
      const updatedItem = { ...itemToEdit, ...itemData, lastUpdatedAt: new Date().toISOString() } as InventoryItem;
      const updated = items.map((i) =>
        i.id === itemToEdit.id ? updatedItem : i
      );
      setItems(updated);
      onSaveItem?.(updatedItem, true);
      trackEntityUpdate(
        'INVENTORY',
        itemToEdit.id,
        itemToEdit.sku,
        itemToEdit,
        updatedItem,
        {
          userName: user?.name || 'Warehouse Officer',
          userRole: user?.role || 'INVENTORY_MANAGER',
          userId: user?.id,
          summary: `Updated inventory item ${itemToEdit.sku} (${itemToEdit.fabricType})`,
        }
      );
      if (inventorySubView.type === 'details' && inventorySubView.item.id === itemToEdit.id) {
        setInventorySubView({
          type: 'details',
          item: updatedItem,
        });
      }
      erpToast(`Saved changes to SKU ${updatedItem.sku} in database.`, 'success', 'Stock Updated');
      showToast(`Updated material SKU ${itemData.sku}`);
    } else {
      const newItem: InventoryItem = {
        id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        sku: itemData.sku || `RAW-${Math.floor(100 + Math.random() * 900)}`,
        category: itemData.category || 'FABRIC',
        styleNumber: itemData.styleNumber || 'GENERAL-STOCK',
        fabricType: itemData.fabricType || 'Raw Material Item',
        color: itemData.color || 'Standard',
        batchLot: itemData.batchLot || `LOT-${Math.floor(1000 + Math.random() * 9000)}`,
        rollCount: Number(itemData.rollCount) || 0,
        quantityMeters: Number(itemData.quantityMeters) || 0,
        unit: itemData.unit || 'Meters',
        qualityGrade: itemData.qualityGrade || 'PENDING',
        warehouseLocation: itemData.warehouseLocation || 'WH-R01-B01',
        status: itemData.status || (itemData.qualityGrade === 'PENDING' ? 'INSPECTING' : 'IN_STOCK'),
        qcInspectionVerdict: itemData.qualityGrade === 'PENDING' ? 'PENDING' : itemData.qcInspectionVerdict,
        unitCost: Number(itemData.unitCost) || 0,
        updatedBy: user?.name || 'Warehouse Officer',
        lastUpdatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        supplierName: itemData.supplierName || '',
        poNumber: itemData.poNumber,
        buyerOrderId: itemData.buyerOrderId,
        buyerName: itemData.buyerName,
        bomItemId: itemData.bomItemId,
        linkedOrderNumber: itemData.poNumber,
      };
      setItems([newItem, ...items]);
      onSaveItem?.(newItem, false);
      trackEntityCreate(
        'INVENTORY',
        newItem.id,
        newItem.sku,
        newItem,
        {
          userName: user?.name || newItem.updatedBy || 'Warehouse Officer',
          userRole: user?.role || 'INVENTORY_MANAGER',
          userId: user?.id,
          summary: `Added new raw material ${newItem.sku} (${newItem.fabricType}) - Qty: ${newItem.quantityMeters} ${newItem.unit}`,
        }
      );
      erpToast(
        newItem.poNumber
          ? `Added SKU ${newItem.sku} and synced to Buyer Order ${newItem.poNumber}.`
          : `Added raw material SKU ${newItem.sku} to stock ledger.`,
        'success',
        'Stock Added'
      );
      showToast(`Added raw material SKU ${newItem.sku}`);
    }
    setIsAddEditModalOpen(false);
    setItemToEdit(null);
  };

  // --- HANDLER: DELETE CONFIRMATION ---
  const confirmDeleteItems = () => {
    if (!deleteModal) return;
    const idsToDeleteArr = deleteModal.items.map((i) => i.id);
    const idsToDelete = new Set(idsToDeleteArr);
    for (const item of deleteModal.items) {
      trackEntityDelete(
        'INVENTORY',
        item.id,
        item.sku,
        item,
        {
          userName: user?.name || 'Warehouse Officer',
          userRole: user?.role || 'INVENTORY_MANAGER',
          userId: user?.id,
          summary: `Deleted raw material ${item.sku} (${item.fabricType})`,
        }
      );
    }
    const next = items.filter((i) => !idsToDelete.has(i.id));
    setItems(next);
    onDeleteItems?.(idsToDeleteArr);
    if (typeof window !== 'undefined') {
      localStorage.setItem('erp_inventory_v1', JSON.stringify(next));
      localStorage.setItem('erp_inventory', JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('erp_inventory_updated'));
    }
    if (inventorySubView.type === 'details' && idsToDelete.has(inventorySubView.item.id)) {
      setInventorySubView({ type: 'none' });
    }
    erpToast(`Deleted ${deleteModal.items.length} raw material item(s) from database.`, 'success', 'Stock Deleted');
    showToast(`Deleted ${deleteModal.items.length} raw material items`);
    setDeleteModal(null);
  };

  // --- HANDLER: DELETE RECEIVE (GRN) CONFIRMATION ---
  const confirmDeleteReceiveRecords = () => {
    if (!deleteReceiveModal) return;
    const idsToDelete = new Set(deleteReceiveModal.records.map((r) => r.id));
    for (const record of deleteReceiveModal.records) {
      trackEntityDelete(
        'INVENTORY',
        record.id,
        record.grnNumber,
        record,
        {
          userName: user?.name || 'Warehouse Officer',
          userRole: user?.role || 'INVENTORY_MANAGER',
          userId: user?.id,
          summary: `Deleted GRN record ${record.grnNumber} (${record.itemName} - ${record.receivedQty} ${record.unit})`,
        }
      );
    }
    const next = receiveRecords.filter((r) => !idsToDelete.has(r.id));
    setReceiveRecords(next);
    onReceiveRecordsChange?.(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('erp_inventory_receive_records', JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('erp_inventory_updated'));
    }
    showToast(`Deleted ${deleteReceiveModal.records.length} inward GRN record(s)`);
    setDeleteReceiveModal(null);
  };

  // --- HANDLER: DELETE ISSUE (SIV) CONFIRMATION ---
  const confirmDeleteIssueRecords = () => {
    if (!deleteIssueModal) return;
    const idsToDelete = new Set(deleteIssueModal.records.map((s) => s.id));
    for (const record of deleteIssueModal.records) {
      trackEntityDelete(
        'INVENTORY',
        record.id,
        record.sivNumber,
        record,
        {
          userName: user?.name || 'Warehouse Officer',
          userRole: user?.role || 'INVENTORY_MANAGER',
          userId: user?.id,
          summary: `Deleted SIV record ${record.sivNumber} (${record.itemName} - ${record.issuedQty} ${record.unit})`,
        }
      );
    }
    const next = issueRecords.filter((s) => !idsToDelete.has(s.id));
    setIssueRecords(next);
    onIssueRecordsChange?.(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('erp_inventory_issue_records', JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('erp_inventory_updated'));
    }
    showToast(`Deleted ${deleteIssueModal.records.length} store issue voucher(s)`);
    setDeleteIssueModal(null);
  };

  // Filtered Stock Ledger Items
  const filteredStockItems = items.filter((i) => {
    if (categoryFilter !== 'ALL' && (i.category || 'FABRIC') !== categoryFilter) return false;
    if (gradeFilter !== 'ALL' && i.qualityGrade !== gradeFilter) return false;
    if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
    return true;
  });

  // KPI Metrics Calculation (Strictly based on real stock & APPROVED transactions)
  const totalSKUs = items.length;
  const totalOnHandQty = items.reduce((sum, i) => sum + (Number(i.quantityMeters) || 0), 0);
  const totalValuationUSD = items.reduce(
    (sum, i) => sum + (Number(i.quantityMeters) || 0) * (Number(i.unitCost) || 0),
    0
  );
  const approvedReceiveRecords = receiveRecords.filter((r) => r.approvalStatus === 'APPROVED');
  const pendingReceiveCount = receiveRecords.filter(
    (r) => !r.approvalStatus || r.approvalStatus === 'PENDING'
  ).length;
  const totalInwardQty = approvedReceiveRecords.reduce(
    (sum, r) => sum + (Number(r.receivedQty) || 0),
    0
  );
  const approvedIssueRecords = issueRecords.filter((s) => s.approvalStatus === 'APPROVED');
  const pendingIssueCount = issueRecords.filter(
    (s) => !s.approvalStatus || s.approvalStatus === 'PENDING'
  ).length;
  const totalIssuedQty = approvedIssueRecords.reduce(
    (sum, s) => sum + (Number(s.issuedQty) || 0),
    0
  );
  const holdCount = items.filter(
    (i) => i.qualityGrade === 'ON_HOLD' || i.qualityGrade === 'REJECTED' || i.qualityGrade === 'PENDING'
  ).length;

  const formatExactQty = (qty: number) =>
    (Number(qty) || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const formatValuation = (usd: number) => {
    const val = Number(usd) || 0;
    return val >= 10000
      ? `$${(val / 1000).toFixed(1)}k`
      : `$${val.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  };

  // Batch actions on Stock Ledger
  const batchActions: BatchAction<InventoryItem>[] = [
    {
      label: 'Update Grade to A (Pass)',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      variant: 'default',
      onClick: async (selected: InventoryItem[]) => {
        const ids = selected.map((s) => s.id);
        if (onBatchGradeUpdate) {
          await onBatchGradeUpdate(ids, 'GRADE_A');
        }
        setItems(items.map((i) => (ids.includes(i.id) ? { ...i, qualityGrade: 'GRADE_A' } : i)));
        showToast(`Updated ${ids.length} items to Grade A`);
      },
    },
    {
      label: 'Hold for Mill Inspection',
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      variant: 'danger',
      onClick: async (selected: InventoryItem[]) => {
        const ids = selected.map((s) => s.id);
        if (onBatchGradeUpdate) {
          await onBatchGradeUpdate(ids, 'ON_HOLD');
        }
        setItems(items.map((i) => (ids.includes(i.id) ? { ...i, qualityGrade: 'ON_HOLD' } : i)));
        showToast(`Placed ${ids.length} items On Hold`);
      },
    },
    {
      label: 'Export Selected (PDF/Excel)',
      icon: <FileDown className="w-3.5 h-3.5" />,
      onClick: (selected: InventoryItem[]) => {
        setSelectedStockIds(selected.map((s) => s.id));
        setIsGlobalExportModalOpen(true);
      },
    },
    {
      label: 'Delete Selected',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      variant: 'danger',
      onClick: (selected: InventoryItem[]) => {
        setDeleteModal({ isOpen: true, items: selected });
      },
    },
  ];

  // Stock Ledger Table Columns with reduced gaps and tight fit
  const stockColumns: ColumnDef<InventoryItem>[] = [
    {
      key: 'sku',
      header: 'Material & SKU',
      sortable: true,
      width: '230px',
      render: (i) => {
        const cat = i.category || 'FABRIC';
        const catInfo = CATEGORY_LABELS[cat] || { label: cat, color: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-200' };

        return (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg border border-blue-200 bg-blue-50/80 shrink-0 flex items-center justify-center text-blue-600 shadow-2xs">
              <Boxes className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-xs font-bold text-blue-700 uppercase whitespace-nowrap">
                  {i.sku}
                </span>
                <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${catInfo.bg} ${catInfo.color} ${catInfo.border} whitespace-nowrap`}>
                  {catInfo.label}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-900 truncate max-w-[170px]" title={i.fabricType}>
                {i.fabricType}
              </div>
              <div className="text-[10px] text-slate-500 flex items-center gap-1 whitespace-nowrap">
                <span>{i.color}</span>
                <span className="text-slate-300">•</span>
                <span className="font-mono">Lot: {i.batchLot}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'styleNumber',
      header: 'Order / Mill',
      sortable: true,
      width: '130px',
      render: (i) => (
        <div className="text-xs space-y-0.5 min-w-0">
          <div className="font-mono font-bold text-slate-800 truncate" title={i.styleNumber}>{i.styleNumber}</div>
          <div className="text-[10px] text-slate-500 truncate max-w-[125px]" title={i.supplierName}>
            {i.supplierName || 'Pacific Textiles'}
          </div>
        </div>
      ),
    },
    {
      key: 'quantityMeters',
      header: 'On-Hand Stock',
      sortable: true,
      width: '110px',
      render: (i) => {
        const unit = i.unit || 'Meters';
        const isFabric = !i.category || i.category === 'FABRIC';

        return (
          <div className="text-xs whitespace-nowrap">
            <div className="font-mono font-bold text-blue-700">
              {(Number(i.quantityMeters) || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}{' '}
              <span className="text-[10px] font-semibold text-slate-600 font-sans">{unit}</span>
            </div>
            {isFabric && i.rollCount > 0 ? (
              <span className="text-[10px] text-slate-500 font-mono block">
                {i.rollCount} Rolls
              </span>
            ) : (
              <span className="text-[10px] text-emerald-600 font-medium block">
                Ready
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'warehouseLocation',
      header: 'Location',
      sortable: true,
      width: '100px',
      render: (i) => (
        <div className="flex items-center gap-1 text-xs whitespace-nowrap">
          <MapPin className="w-3 h-3 text-blue-600 shrink-0" />
          <span className="font-mono font-semibold text-slate-800">{i.warehouseLocation}</span>
        </div>
      ),
    },
    {
      key: 'unitCost',
      header: 'Valuation',
      sortable: true,
      width: '105px',
      render: (i) => {
        const qty = Number(i.quantityMeters) || 0;
        const cost = Number(i.unitCost) || 0;
        const total = qty * cost;
        return (
          <div className="text-xs whitespace-nowrap">
            <div className="font-mono font-bold text-emerald-700">
              ${total >= 1000 ? `${(total / 1000).toFixed(1)}k` : total.toFixed(0)}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              @${cost.toFixed(2)}/{i.unit?.slice(0, 1) || 'm'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'qualityGrade',
      header: 'Grade / QC',
      sortable: true,
      width: '130px',
      render: (i) => {
        const hasPassedQc = i.qcInspectionVerdict === 'ACCEPTED' || i.qcInspectionVerdict === 'CONDITIONAL_ACCEPT' || !!i.qcInspectionLot;
        const isPendingQc = i.qualityGrade === 'PENDING' || i.status === 'INSPECTING' || (!hasPassedQc && !i.qcInspectionVerdict);

        if (hasPassedQc) {
          return (
            <div className="flex flex-col gap-0.5">
              <GradeBadge grade={i.qualityGrade} />
              <span className="text-[10px] font-mono font-medium text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 inline shrink-0" />
                <span className="truncate" title={`QC Certified Lot: ${i.qcInspectionLot || 'Verified'}`}>
                  QC: {i.qcInspectionLot || 'Verified'}
                </span>
              </span>
            </div>
          );
        }

        if (isPendingQc) {
          return (
            <div className="flex flex-col gap-0.5">
              <GradeBadge grade="PENDING" />
              <span className="text-[10px] font-mono text-amber-700 flex items-center gap-1">
                <Clock className="w-2.5 h-2.5 text-amber-500 inline shrink-0 animate-pulse" />
                <span>Awaiting QC</span>
              </span>
            </div>
          );
        }

        return <GradeBadge grade={i.qualityGrade} />;
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      width: '95px',
      render: (i) => <StatusBadge status={i.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '155px',
      align: 'right',
      render: (i) => (
        <div className="flex items-center gap-1 justify-end">
          {/* Quick Issue Button */}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setItemToIssue(i);
                setIsIssueModalOpen(true);
              }}
              className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer"
              title="Issue to Floor (SIV)"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}

          {/* View Specs Button */}
          <button
            type="button"
            onClick={() => setInventorySubView({ type: 'details', item: i })}
            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 transition-colors cursor-pointer"
            title="View Specifications"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {/* Individual Export Button (PDF or Excel) */}
          {canExport && (
            <button
              type="button"
              onClick={() => {
                const linkedGrns = receiveRecords.filter(
                  (r) => r.sku === i.sku || (r.batchLot && r.batchLot === i.batchLot)
                );
                const linkedIssues = issueRecords.filter((s) => s.sku === i.sku);
                setSingleExportTarget({
                  type: 'stock',
                  item: i,
                  linkedGrns,
                  linkedIssues,
                });
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
              title="Export Item Record (PDF or Excel)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Edit Button */}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setItemToEdit(i);
                setIsAddEditModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              title="Modify Stock Item"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Delete Button */}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteModal({ isOpen: true, items: [i] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title="Delete Item"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Receive Register (GRN) Table Columns with compact widths
  const receiveColumns: ColumnDef<ReceiveRecord>[] = [
    {
      key: 'grnNumber',
      header: 'GRN # & Date',
      sortable: true,
      width: '110px',
      render: (r) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-blue-700">{r.grnNumber}</div>
          <div className="text-[10px] text-slate-500">{r.date}</div>
        </div>
      ),
    },
    {
      key: 'supplierName',
      header: 'Supplier & Challan',
      sortable: true,
      width: '160px',
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-900 truncate max-w-[150px]" title={r.supplierName}>{r.supplierName}</div>
          <div className="text-[10px] text-slate-500 font-mono truncate max-w-[150px]">
            Ch: {r.challanNumber} • PO: {r.poNumber}
          </div>
        </div>
      ),
    },
    {
      key: 'itemName',
      header: 'Material & SKU',
      sortable: true,
      width: '210px',
      render: (r) => {
        const catInfo = CATEGORY_LABELS[r.category] || { label: r.category, bg: 'bg-slate-100', color: 'text-slate-700', border: 'border-slate-200' };
        return (
          <div className="text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-slate-800">{r.sku}</span>
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${catInfo.bg} ${catInfo.color} ${catInfo.border}`}>
                {catInfo.label}
              </span>
            </div>
            <div className="text-slate-600 truncate mt-0.5 max-w-[190px]" title={r.itemName}>{r.itemName}</div>
          </div>
        );
      },
    },
    {
      key: 'receivedQty',
      header: 'Inward Qty',
      sortable: true,
      width: '110px',
      render: (r) => (
        <div className="text-xs">
          <span className="font-mono font-bold text-emerald-700">
            +{r.receivedQty.toLocaleString()} {r.unit}
          </span>
          {r.rollsReceived && (
            <span className="block text-[10px] text-slate-500 font-mono">
              {r.rollsReceived} Rolls • Lot: {r.batchLot}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'qcStatus',
      header: 'QC Inspection',
      sortable: true,
      width: '125px',
      render: (r) => {
        const isPassed = r.qcStatus === 'PASSED';
        const isQuarantine = r.qcStatus === 'QUARANTINE';
        return (
          <div className="flex items-center gap-1.5">
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                isPassed
                  ? 'bg-emerald-100 text-emerald-800'
                  : isQuarantine
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {r.qcStatus}
            </span>
            <GradeBadge grade={r.qualityGrade} />
          </div>
        );
      },
    },
    {
      key: 'warehouseLocation',
      header: 'Location & By',
      sortable: true,
      width: '110px',
      render: (r) => (
        <div className="text-xs">
          <div className="flex items-center gap-1 font-mono font-semibold text-slate-800">
            <MapPin className="w-3 h-3 text-blue-600" />
            <span>{r.warehouseLocation}</span>
          </div>
          <div className="text-[10px] text-slate-400">By: {r.receivedBy.split(' ')[0]}</div>
        </div>
      ),
    },
    {
      key: 'notes',
      header: 'Remarks',
      width: '140px',
      render: (r) => (
        <div className="text-xs text-slate-600 truncate max-w-[130px]" title={r.notes}>
          {r.notes || 'Inspection passed with 0 defects.'}
        </div>
      ),
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      sortable: true,
      width: '140px',
      render: (r) => {
        const isApproved = r.approvalStatus === 'APPROVED';
        const isRejected = r.approvalStatus === 'REJECTED';
        return (
          <div className="text-xs">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isApproved
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                  : isRejected
                  ? 'bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
              }`}
            >
              {isApproved ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              ) : isRejected ? (
                <XCircle className="w-3 h-3 text-rose-600 shrink-0" />
              ) : (
                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
              )}
              {r.approvalStatus || 'PENDING'}
            </span>
            <div
              className="text-[10px] text-slate-500 truncate mt-0.5 max-w-[130px]"
              title={r.approvedBy ? `Approved by ${r.approvedBy} (${r.approvedByRole || 'Auth'}) on ${r.approvedAt || 'N/A'}` : 'Pending Authorization'}
            >
              {r.approvedBy ? (
                <span className="font-semibold text-slate-700 dark:text-slate-300">By: {r.approvedBy.split(' ')[0]}</span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400 font-medium">Needs Approval</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '125px',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {canApprove && (
            <button
              type="button"
              onClick={() => openApprovalDialog('receive', r)}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                r.approvalStatus === 'APPROVED'
                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                  : r.approvalStatus === 'REJECTED'
                  ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                  : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-300 ring-2 ring-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
              title={
                r.approvalStatus === 'APPROVED'
                  ? `Approved by ${r.approvedBy || 'Admin'}. Click to re-review decision`
                  : `Review & Authorize Inward GRN ${r.grnNumber}`
              }
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
          )}

          {canExport && (
            <button
              type="button"
              onClick={() => {
                const matched = items.find((i) => i.sku === r.sku);
                setSingleExportTarget({ type: 'receive', record: r, matchedItem: matched });
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
              title="Export GRN (PDF or Excel)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteReceiveModal({ isOpen: true, records: [r] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title={`Delete GRN ${r.grnNumber}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Issue Register (SIV) Table Columns with compact widths
  const issueColumns: ColumnDef<IssueRecord>[] = [
    {
      key: 'sivNumber',
      header: 'SIV # & Date',
      sortable: true,
      width: '110px',
      render: (s) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-amber-800">{s.sivNumber}</div>
          <div className="text-[10px] text-slate-500">{s.date}</div>
        </div>
      ),
    },
    {
      key: 'departmentDetail',
      header: 'Floor / Line',
      sortable: true,
      width: '150px',
      render: (s) => (
        <div className="flex items-center gap-1.5 text-xs">
          <div className="w-6 h-6 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0">
            {s.issuedTo === 'CUTTING_FLOOR' ? (
              <Scissors className="w-3 h-3" />
            ) : (
              <Factory className="w-3 h-3" />
            )}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate max-w-[110px]" title={s.departmentDetail}>{s.departmentDetail}</div>
            <div className="text-[10px] text-slate-500 font-mono">Req: {s.requisitionNumber}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'styleNumber',
      header: 'Order / Style',
      sortable: true,
      width: '120px',
      render: (s) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-blue-700">{s.poNumber}</div>
          <div className="text-[10px] text-slate-500">Style: {s.styleNumber}</div>
        </div>
      ),
    },
    {
      key: 'itemName',
      header: 'Material & SKU',
      sortable: true,
      width: '210px',
      render: (s) => {
        const catInfo = CATEGORY_LABELS[s.category] || { label: s.category, bg: 'bg-slate-100', color: 'text-slate-700', border: 'border-slate-200' };
        return (
          <div className="text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-slate-800">{s.sku}</span>
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${catInfo.bg} ${catInfo.color} ${catInfo.border}`}>
                {catInfo.label}
              </span>
            </div>
            <div className="text-slate-600 truncate mt-0.5 max-w-[190px]" title={s.itemName}>{s.itemName}</div>
          </div>
        );
      },
    },
    {
      key: 'issuedQty',
      header: 'Issued Qty',
      sortable: true,
      width: '110px',
      render: (s) => (
        <div className="text-xs font-mono font-bold text-amber-900">
          -{s.issuedQty.toLocaleString()} {s.unit}
        </div>
      ),
    },
    {
      key: 'purpose',
      header: 'Purpose',
      width: '130px',
      render: (s) => (
        <div className="text-xs text-slate-600 truncate max-w-[120px]" title={s.purpose}>
          {s.purpose}
        </div>
      ),
    },
    {
      key: 'receivedByFloor',
      header: 'Sign-Off',
      width: '110px',
      render: (s) => (
        <div className="text-xs text-slate-600">
          <div>Floor: <span className="font-semibold text-slate-900">{s.receivedByFloor.split(' ')[0]}</span></div>
          <div className="text-[10px] text-slate-400">Store: {s.issuedBy.split(' ')[0]}</div>
        </div>
      ),
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      sortable: true,
      width: '140px',
      render: (s) => {
        const isApproved = s.approvalStatus === 'APPROVED';
        const isRejected = s.approvalStatus === 'REJECTED';
        return (
          <div className="text-xs">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isApproved
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                  : isRejected
                  ? 'bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
              }`}
            >
              {isApproved ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              ) : isRejected ? (
                <XCircle className="w-3 h-3 text-rose-600 shrink-0" />
              ) : (
                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
              )}
              {s.approvalStatus || 'PENDING'}
            </span>
            <div
              className="text-[10px] text-slate-500 truncate mt-0.5 max-w-[130px]"
              title={s.approvedBy ? `Approved by ${s.approvedBy} (${s.approvedByRole || 'Auth'}) on ${s.approvedAt || 'N/A'}` : 'Pending Authorization'}
            >
              {s.approvedBy ? (
                <span className="font-semibold text-slate-700 dark:text-slate-300">By: {s.approvedBy.split(' ')[0]}</span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400 font-medium">Needs Approval</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '125px',
      align: 'right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1.5">
          {canApprove && (
            <button
              type="button"
              onClick={() => openApprovalDialog('issue', s)}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                s.approvalStatus === 'APPROVED'
                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                  : s.approvalStatus === 'REJECTED'
                  ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                  : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-300 ring-2 ring-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
              title={
                s.approvalStatus === 'APPROVED'
                  ? `Approved by ${s.approvedBy || 'Admin'}. Click to re-review decision`
                  : `Review & Authorize SIV ${s.sivNumber}`
              }
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
          )}

          {canExport && (
            <button
              type="button"
              onClick={() => {
                const matched = items.find((i) => i.sku === s.sku);
                setSingleExportTarget({ type: 'issue', record: s, matchedItem: matched });
                setIsSingleExportModalOpen(true);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
              title="Export SIV (PDF or Excel)"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteIssueModal({ isOpen: true, records: [s] })}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
              title={`Delete SIV ${s.sivNumber}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification matching Buyer & Order module */}
      {toastMessage && (
        <div className="fixed top-16 sm:top-5 inset-x-3 sm:inset-x-auto sm:right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER: Clean navigation matching Buyer & Order module */}
      {inventorySubView.type !== 'details' && (
        <ModuleHeader
          title="All Inventory"
          activeView={inventorySubView.type !== 'none' ? 'stock' : viewMode}
          onViewChange={(mode) => {
            setInventorySubView({ type: 'none' });
            setViewMode(mode as any);
          }}
          customTabs={[
            { id: 'summary', label: 'Summary', icon: BarChart3 },
            { id: 'stock', label: 'Stock Ledger', count: items.length, icon: Boxes },
            { id: 'receive', label: 'Receive Register (GRN)', count: receiveRecords.length, icon: ArrowDownLeft },
            { id: 'issue', label: 'Issue Register (SIV)', count: issueRecords.length, icon: ArrowUpRight },
          ]}
          actions={
            canExport ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedStockIds([]);
                  setSelectedReceiveIds([]);
                  setSelectedIssueIds([]);
                  setIsGlobalExportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl transition-colors shadow-2xs hover:shadow-xs cursor-pointer shrink-0"
                title="Global Export: Register Summary Sheet (PDF or Excel)"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-600" />
                <span>Export Register</span>
              </button>
            ) : null
          }
        />
      )}

      {/* SUB-PAGE: DEDICATED ITEM DETAILS */}
      {inventorySubView.type === 'details' ? (
        <InventoryDetailsPage
          item={inventorySubView.item}
          onBack={() => setInventorySubView({ type: 'none' })}
          onEdit={(itm) => {
            setItemToEdit(itm);
            setIsAddEditModalOpen(true);
          }}
          onDuplicate={(itm) => {
            handleSaveItem({
              ...itm,
              sku: `${itm.sku}-DUP`,
            });
            setInventorySubView({ type: 'none' });
          }}
          onDelete={(itm) => {
            setDeleteModal({ isOpen: true, items: [itm] });
          }}
          onExport={(itm) => {
            const linkedGrns = receiveRecords.filter(
              (r) => r.sku === itm.sku || (r.batchLot && r.batchLot === itm.batchLot)
            );
            const linkedIssues = issueRecords.filter((s) => s.sku === itm.sku);
            setSingleExportTarget({
              type: 'stock',
              item: itm,
              linkedGrns,
              linkedIssues,
            });
            setIsSingleExportModalOpen(true);
          }}
          showToast={showToast}
        />
      ) : (
        <>
          {/* TAB 1: SUMMARY */}
          {viewMode === 'summary' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 4 Stat Cards synced strictly with live stock & approved transactions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Total On-Hand Stock"
                  value={`${formatExactQty(totalOnHandQty)} Units`}
                  subtitle={`${totalSKUs} SKUs • Valuation ${formatValuation(totalValuationUSD)}`}
                  icon={Boxes}
                  tone="blue"
                  delta={{ value: formatValuation(totalValuationUSD), isPositive: true }}
                />
                <StatCard
                  title="Approved Inward GRN"
                  value={`${formatExactQty(totalInwardQty)} Units`}
                  subtitle={`${approvedReceiveRecords.length} Approved • ${pendingReceiveCount} Pending`}
                  icon={ArrowDownLeft}
                  tone="emerald"
                  delta={{ value: `${pendingReceiveCount} Pending`, isPositive: pendingReceiveCount === 0 }}
                />
                <StatCard
                  title="Approved Floor Issues (SIV)"
                  value={`${formatExactQty(totalIssuedQty)} Units`}
                  subtitle={`${approvedIssueRecords.length} Approved • ${pendingIssueCount} Pending`}
                  icon={ArrowUpRight}
                  tone="indigo"
                  delta={{ value: `${approvedIssueRecords.length} Posted`, isPositive: true }}
                />
                <StatCard
                  title="Pending QC & Quality Holds"
                  value={`${holdCount} Lots`}
                  subtitle="Awaiting QC, On Hold, or Rejected"
                  icon={ShieldAlert}
                  tone="amber"
                  delta={{ value: `${holdCount} Lots`, isPositive: holdCount === 0 }}
                />
              </div>

              {/* RAW MATERIAL CATEGORIES BREAKDOWN */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Raw Material Categories in Stock
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500">
                    Click category to filter in Stock Ledger
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                  {(
                    [
                      { id: 'FABRIC', label: 'Fabric (Knit/Woven)', icon: Layers },
                      { id: 'SEWING_THREAD', label: 'Sewing Thread', icon: Boxes },
                      { id: 'TRIMS_BUTTONS', label: 'Trims & Buttons', icon: Tag },
                      { id: 'ZIPPERS', label: 'Zippers', icon: Sparkles },
                      { id: 'INTERLINING_ELASTIC', label: 'Interlining & Elastic', icon: Scissors },
                      { id: 'LABELS_PACKAGING', label: 'Packaging & Labels', icon: Package },
                      { id: 'CHEMICALS_DYES', label: 'Chemicals & Dyes', icon: ShieldAlert },
                    ] as const
                  ).map((cat) => {
                    const catItems = items.filter((i) => (i.category || 'FABRIC') === cat.id);
                    const count = catItems.length;
                    const catQty = catItems.reduce((s, i) => s + (Number(i.quantityMeters) || 0), 0);
                    const catValuation = catItems.reduce(
                      (s, i) => s + (Number(i.quantityMeters) || 0) * (Number(i.unitCost) || 0),
                      0
                    );

                    return (
                      <div
                        key={cat.id}
                        onClick={() => {
                          setCategoryFilter(cat.id);
                          setViewMode('stock');
                        }}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/40 transition-all cursor-pointer space-y-1.5 group min-w-0"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <cat.icon className="w-4 h-4 text-blue-600 group-hover:scale-110 transition-transform shrink-0" />
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0 whitespace-nowrap">
                            {count} SKUs
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-800 leading-snug truncate" title={cat.label}>
                          {cat.label}
                        </div>
                        <div className="text-xs font-mono font-bold text-blue-700 whitespace-nowrap">
                          {formatExactQty(catQty)} <span className="text-[10px] font-sans text-slate-500">qty</span>
                        </div>
                        <div className="text-[11px] font-mono text-emerald-700 font-semibold whitespace-nowrap">
                          {formatValuation(catValuation)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* TWO SPLIT QUICK REGISTERS */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
                {/* Recent Receipts (GRN) */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 min-w-0">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        Recent Material Receipts (GRN)
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewMode('receive')}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      All GRNs ({receiveRecords.length}) →
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {receiveRecords.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">
                        No inward GRN records logged yet.
                      </p>
                    ) : (
                      receiveRecords.slice(0, 4).map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 gap-3"
                        >
                          <div className="min-w-0 flex items-center gap-2.5 sm:gap-3 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shrink-0 font-mono text-xs font-bold">
                              GRN
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5" title={`${r.grnNumber} • ${r.supplierName}`}>
                                <span className="truncate">{r.grnNumber} • {r.supplierName}</span>
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                                    r.approvalStatus === 'APPROVED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : r.approvalStatus === 'REJECTED'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {r.approvalStatus || 'PENDING'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate" title={`${r.itemName} (${r.sku})`}>
                                {r.itemName} ({r.sku})
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono text-xs font-bold text-emerald-700 block whitespace-nowrap">
                              +{(Number(r.receivedQty) || 0).toLocaleString()} {r.unit}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono block whitespace-nowrap">{r.date}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Recent Floor Issues (SIV) */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 min-w-0">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ArrowUpRight className="w-4 h-4 text-amber-600 shrink-0" />
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        Recent Factory Floor Issues (SIV)
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewMode('issue')}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      All SIVs ({issueRecords.length}) →
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {issueRecords.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">
                        No floor issue SIV records logged yet.
                      </p>
                    ) : (
                      issueRecords.slice(0, 4).map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 gap-3"
                        >
                          <div className="min-w-0 flex items-center gap-2.5 sm:gap-3 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center border border-amber-200 shrink-0 font-mono text-xs font-bold">
                              SIV
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5" title={`${s.sivNumber} → ${s.departmentDetail}`}>
                                <span className="truncate">{s.sivNumber} → {s.departmentDetail}</span>
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                                    s.approvalStatus === 'APPROVED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : s.approvalStatus === 'REJECTED'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {s.approvalStatus || 'PENDING'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate" title={`${s.itemName} • PO: ${s.poNumber}`}>
                                {s.itemName} • PO: {s.poNumber || 'General'}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono text-xs font-bold text-amber-900 block whitespace-nowrap">
                              -{(Number(s.issuedQty) || 0).toLocaleString()} {s.unit}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono block whitespace-nowrap">{s.date}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STOCK LEDGER (MASTER INVENTORY BALANCE) */}
          {viewMode === 'stock' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Category Filter Pills Toolbar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    categoryFilter === 'ALL'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Raw Materials ({items.length})
                </button>
                {(
                  [
                    { id: 'FABRIC', label: 'Fabric' },
                    { id: 'SEWING_THREAD', label: 'Sewing Thread' },
                    { id: 'TRIMS_BUTTONS', label: 'Trims & Buttons' },
                    { id: 'ZIPPERS', label: 'Zippers' },
                    { id: 'INTERLINING_ELASTIC', label: 'Interlining & Elastic' },
                    { id: 'LABELS_PACKAGING', label: 'Packaging & Labels' },
                  ] as const
                ).map((cat) => {
                  const count = items.filter((i) => (i.category || 'FABRIC') === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                        categoryFilter === cat.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {cat.label} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Master Stock DataTable with Search, Secondary Filters & Actions */}
              <DataTable
                hideExport
                id="warehouse-master-stock-ledger"
          emptyTitle="No warehouse stock items yet"
          emptyMessage="Receive your first fabric lot, yarn batch, or trim shipment to initialize warehouse stock ledgers."
          emptyActionLabel={canCreate ? 'Add First Stock Item' : undefined}
          onEmptyAction={
            canCreate
              ? () => {
                  setItemToEdit(null);
                  setIsAddEditModalOpen(true);
                }
              : undefined
          }
                data={filteredStockItems}
                columns={stockColumns}
                dense
                searchPlaceholder="Search SKU, raw material, lot#, color, or bay..."
                searchableKeys={['sku', 'fabricType', 'color', 'batchLot', 'warehouseLocation', 'styleNumber', 'supplierName']}
                secondaryAction={
                  <div className="flex items-center gap-2">
                    <select
                      value={gradeFilter}
                      onChange={(e) => setGradeFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="ALL">All Grades</option>
                      <option value="PENDING">Pending QC Inspection</option>
                      <option value="GRADE_A">Grade A (Export)</option>
                      <option value="GRADE_B">Grade B (Commercial)</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="REJECTED">Rejected</option>
                    </select>

                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="IN_STOCK">In Stock</option>
                      <option value="ALLOCATED">Allocated</option>
                      <option value="INSPECTING">Inspecting</option>
                      <option value="DISPATCHED">Dispatched</option>
                    </select>
                  </div>
                }
                primaryAction={
                  canCreate ? (
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setItemToEdit(null);
                          setIsAddEditModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Add Item</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setItemToIssue(null);
                          setIsIssueModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>Issue (SIV)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsReceiveModalOpen(true)}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                        <span>Receive (GRN)</span>
                      </button>
                    </div>
                  ) : null
                }
                moduleKey="inventory"
                onExport={(exportItems) => {
                  setSelectedStockIds(exportItems.map((x) => x.id));
                  setIsGlobalExportModalOpen(true);
                }}
                batchActions={batchActions}
              />
            </div>
          )}

          {/* TAB 3: RECEIVE REGISTER (GOODS RECEIVED NOTE - GRN) */}
          {viewMode === 'receive' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <DataTable
                hideExport
                id="warehouse-receive-grn-register"
                data={receiveRecords}
                columns={receiveColumns}
                dense
                searchPlaceholder="Search GRN number, supplier, challan, PO, or SKU..."
                searchableKeys={['grnNumber', 'supplierName', 'challanNumber', 'poNumber', 'sku', 'itemName', 'batchLot']}
                primaryAction={
                  canCreate ? (
                    <button
                      type="button"
                      onClick={() => setIsReceiveModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Inward Shipment (GRN)</span>
                    </button>
                  ) : null
                }
                moduleKey="inventory"
                onExport={(exportRecords) => {
                  setSelectedReceiveIds(exportRecords.map((r) => r.id));
                  setIsGlobalExportModalOpen(true);
                }}
                batchActions={[
                  {
                    label: 'Export Selected (PDF/Excel)',
                    icon: <FileDown className="w-3.5 h-3.5" />,
                    onClick: (selected) => {
                      setSelectedReceiveIds(selected.map((r) => r.id));
                      setIsGlobalExportModalOpen(true);
                    },
                  },
                  ...(canDelete
                    ? [
                        {
                          label: 'Delete Selected',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          variant: 'danger' as const,
                          onClick: (selected: ReceiveRecord[]) => {
                            setDeleteReceiveModal({ isOpen: true, records: selected });
                          },
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          )}

          {/* TAB 4: ISSUE REGISTER (STORE ISSUE VOUCHER - SIV) */}
          {viewMode === 'issue' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <DataTable
                hideExport
                id="warehouse-issue-siv-register"
                data={issueRecords}
                columns={issueColumns}
                dense
                searchPlaceholder="Search SIV number, destination line, style, PO, or SKU..."
                searchableKeys={['sivNumber', 'departmentDetail', 'poNumber', 'styleNumber', 'requisitionNumber', 'sku', 'itemName']}
                primaryAction={
                  canCreate ? (
                    <button
                      type="button"
                      onClick={() => {
                        setItemToIssue(null);
                        setIsIssueModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Issue to Floor (SIV)</span>
                    </button>
                  ) : null
                }
                moduleKey="inventory"
                onExport={(exportRecords) => {
                  setSelectedIssueIds(exportRecords.map((s) => s.id));
                  setIsGlobalExportModalOpen(true);
                }}
                batchActions={[
                  {
                    label: 'Export Selected (PDF/Excel)',
                    icon: <FileDown className="w-3.5 h-3.5" />,
                    onClick: (selected) => {
                      setSelectedIssueIds(selected.map((s) => s.id));
                      setIsGlobalExportModalOpen(true);
                    },
                  },
                  ...(canDelete
                    ? [
                        {
                          label: 'Delete Selected',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          variant: 'danger' as const,
                          onClick: (selected: IssueRecord[]) => {
                            setDeleteIssueModal({ isOpen: true, records: selected });
                          },
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          )}
        </>
      )}

      {/* RECEIVE MATERIAL MODAL (GRN) */}
      <ReceiveMaterialModal
        isOpen={isReceiveModalOpen}
        onClose={() => setIsReceiveModalOpen(false)}
        onReceive={handleReceiveMaterial}
        existingItems={items}
        orders={orders}
        subSuppliers={subSuppliers}
      />

      {/* ISSUE MATERIAL MODAL (SIV) */}
      <IssueMaterialModal
        isOpen={isIssueModalOpen}
        onClose={() => {
          setIsIssueModalOpen(false);
          setItemToIssue(null);
        }}
        onIssue={handleIssueMaterial}
        items={items}
        orders={orders}
        preselectedItem={itemToIssue}
      />

      {/* ADD / EDIT ITEM MODAL */}
      <AddInventoryModal
        isOpen={isAddEditModalOpen}
        onClose={() => {
          setIsAddEditModalOpen(false);
          setItemToEdit(null);
        }}
        onSave={handleSaveItem}
        initialData={itemToEdit}
        orders={orders}
        subSuppliers={subSuppliers}
      />

      {/* DELETE CONFIRMATION MODAL matching Buyer & Order module */}
      {deleteModal && (
        <DeleteConfirmationModal
          isOpen={deleteModal.isOpen}
          title={deleteModal.items.length > 1 ? 'Delete Stock Items' : 'Delete Stock Item'}
          itemTypeLabel="raw material stock item"
          confirmLabel={deleteModal.items.length > 1 ? 'Delete Stock Items' : 'Delete Stock Item'}
          items={deleteModal.items.map((i) => ({
            id: i.id,
            title: `${i.sku} (${i.color})`,
            subtitle: `${i.fabricType} • ${i.warehouseLocation}`,
            value: `${i.quantityMeters} ${i.unit || 'm'}`,
          }))}
          onConfirm={confirmDeleteItems}
          onCancel={() => setDeleteModal(null)}
        />
      )}

      {/* DELETE RECEIVE (GRN) CONFIRMATION MODAL */}
      {deleteReceiveModal && (
        <DeleteConfirmationModal
          isOpen={deleteReceiveModal.isOpen}
          title={deleteReceiveModal.records.length > 1 ? 'Delete Inward GRN Records' : 'Delete Inward GRN Record'}
          itemTypeLabel="goods received note (GRN)"
          confirmLabel={deleteReceiveModal.records.length > 1 ? 'Delete GRNs' : 'Delete GRN'}
          items={deleteReceiveModal.records.map((r) => ({
            id: r.id,
            title: `${r.grnNumber} • ${r.sku}`,
            subtitle: `${r.supplierName} (PO: ${r.poNumber || '-'}) • ${r.date}`,
            value: `+${r.receivedQty.toLocaleString()} ${r.unit}`,
          }))}
          onConfirm={confirmDeleteReceiveRecords}
          onCancel={() => setDeleteReceiveModal(null)}
        />
      )}

      {/* DELETE ISSUE (SIV) CONFIRMATION MODAL */}
      {deleteIssueModal && (
        <DeleteConfirmationModal
          isOpen={deleteIssueModal.isOpen}
          title={deleteIssueModal.records.length > 1 ? 'Delete Issue SIV Records' : 'Delete Issue SIV Record'}
          itemTypeLabel="store issue voucher (SIV)"
          confirmLabel={deleteIssueModal.records.length > 1 ? 'Delete SIVs' : 'Delete SIV'}
          items={deleteIssueModal.records.map((s) => ({
            id: s.id,
            title: `${s.sivNumber} • ${s.sku}`,
            subtitle: `${s.departmentDetail} • Style: ${s.styleNumber || '-'} • ${s.date}`,
            value: `-${s.issuedQty.toLocaleString()} ${s.unit}`,
          }))}
          onConfirm={confirmDeleteIssueRecords}
          onCancel={() => setDeleteIssueModal(null)}
        />
      )}

      {/* GLOBAL REGISTER EXPORT MODAL: PDF / EXCEL */}
      <InventoryExportModal
        isOpen={isGlobalExportModalOpen}
        onClose={() => {
          setIsGlobalExportModalOpen(false);
          setSelectedStockIds([]);
          setSelectedReceiveIds([]);
          setSelectedIssueIds([]);
        }}
        activeRegister={
          viewMode === 'receive' ? 'receive' : viewMode === 'issue' ? 'issue' : 'stock'
        }
        stockItems={items}
        receiveRecords={receiveRecords}
        issueRecords={issueRecords}
        selectedStockIds={selectedStockIds}
        selectedReceiveIds={selectedReceiveIds}
        selectedIssueIds={selectedIssueIds}
      />

      {/* INDIVIDUAL RECORD EXPORT MODAL: Stock Item, GRN, or SIV */}
      <InventorySingleExportModal
        isOpen={isSingleExportModalOpen}
        onClose={() => {
          setIsSingleExportModalOpen(false);
          setSingleExportTarget(null);
        }}
        target={singleExportTarget}
      />

      {/* ========================================================================= */}
      {/* MODAL: INVENTORY TRANSACTION APPROVAL & AUTHORIZATION DIALOG               */}
      {/* ========================================================================= */}
      {approvalModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden space-y-0 animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight">
                    {approvalModal.type === 'receive'
                      ? `Authorize GRN: ${(approvalModal.record as ReceiveRecord).grnNumber}`
                      : `Authorize SIV: ${(approvalModal.record as IssueRecord).sivNumber}`}
                  </h3>
                  <p className="text-xs text-slate-400">
                    RBAC Authorized Multi-User Verification &amp; Store Approval
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setApprovalModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Approver Authorization & Identity Banner */}
            <div className="px-6 py-3 bg-indigo-50/80 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  <strong>Authorizing Officer:</strong> {user?.name || 'Administrator'} ({user?.role || 'Super Admin'})
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                <Check className="w-3 h-3 text-emerald-600" />
                RBAC Approved Role
              </span>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Creator check warning if the same user created it */}
              {(() => {
                const creator =
                  approvalModal.type === 'receive'
                    ? (approvalModal.record as ReceiveRecord).receivedBy
                    : (approvalModal.record as IssueRecord).issuedBy;
                const isSameUser =
                  Boolean(user?.name) &&
                  creator.toLowerCase().includes((user?.name || '').toLowerCase());

                if (isSameUser && !user?.isSuperAdmin && user?.role !== 'Super Admin' && user?.role !== 'ADMIN') {
                  return (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex items-start gap-2.5 text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-[11px] leading-relaxed">
                        <strong>Dual-Authorization Policy:</strong> You originally logged this transaction. Standard warehouse controls require approval by a separate supervisor or manager. Super Admins may bypass.
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Transaction Summary Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">
                      {approvalModal.record.itemName}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      SKU: {approvalModal.record.sku} &bull; PO: {approvalModal.record.poNumber || 'N/A'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-mono font-bold text-sm ${approvalModal.type === 'receive' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {approvalModal.type === 'receive'
                        ? `+${(approvalModal.record as ReceiveRecord).receivedQty} ${(approvalModal.record as ReceiveRecord).unit}`
                        : `-${(approvalModal.record as IssueRecord).issuedQty} ${(approvalModal.record as IssueRecord).unit}`}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Date: {approvalModal.record.date}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                  <div>
                    <span className="text-slate-400 block text-[10px]">
                      {approvalModal.type === 'receive' ? 'Supplier / Mill:' : 'Destination Floor:'}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {approvalModal.type === 'receive'
                        ? (approvalModal.record as ReceiveRecord).supplierName
                        : (approvalModal.record as IssueRecord).departmentDetail}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px]">Logged By (Creator):</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {approvalModal.type === 'receive'
                        ? (approvalModal.record as ReceiveRecord).receivedBy
                        : (approvalModal.record as IssueRecord).issuedBy}
                    </span>
                  </div>
                </div>

                {approvalModal.record.approvedBy && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Current Decision:</span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {approvalModal.record.approvalStatus} by {approvalModal.record.approvedBy} ({approvalModal.record.approvedAt || 'N/A'})
                    </span>
                  </div>
                )}
              </div>

              {/* Decision Toggle */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider">
                  Select Authorization Decision
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setApprovalDecision('APPROVED')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      approvalDecision === 'APPROVED'
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Approve Transaction</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setApprovalDecision('REJECTED')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      approvalDecision === 'REJECTED'
                        ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 ring-2 ring-rose-500/30 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span>Reject Transaction</span>
                  </button>
                </div>
              </div>

              {/* Remarks / Notes Textarea */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Approval Remarks / Authorization Notes
                </label>
                <textarea
                  rows={3}
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Enter remarks for the approval record and printable voucher..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 px-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setApprovalModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>

              {(() => {
                const creator =
                  approvalModal.type === 'receive'
                    ? (approvalModal.record as ReceiveRecord).receivedBy
                    : (approvalModal.record as IssueRecord).issuedBy;
                const isSameUser =
                  Boolean(user?.name) &&
                  creator.toLowerCase().includes((user?.name || '').toLowerCase());
                const isSuperAdminUser = Boolean(
                  user?.isSuperAdmin ||
                    user?.role === 'Super Admin' ||
                    user?.role === 'ADMIN' ||
                    (user?.role as string) === 'super_admin'
                );
                const selfApprovalBlocked =
                  approvalDecision === 'APPROVED' && isSameUser && !isSuperAdminUser;

                return (
                  <button
                    type="button"
                    disabled={selfApprovalBlocked}
                    onClick={() =>
                      handleProcessApproval(
                        approvalModal.type,
                        approvalModal.record.id,
                        approvalDecision,
                        approvalNotes
                      )
                    }
                    className={`px-5 py-2.5 rounded-xl font-semibold text-xs shadow-md transition-all flex items-center gap-2 ${
                      selfApprovalBlocked
                        ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed shadow-none'
                        : approvalDecision === 'APPROVED'
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 cursor-pointer'
                          : 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20 cursor-pointer'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {selfApprovalBlocked
                        ? 'Separate Approver Required'
                        : `Confirm ${approvalDecision === 'APPROVED' ? 'Approval' : 'Rejection'}`}
                    </span>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
