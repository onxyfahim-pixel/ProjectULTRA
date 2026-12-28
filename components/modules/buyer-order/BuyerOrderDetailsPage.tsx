'use client';

import React from 'react';
import {
  ArrowLeft,
  Calendar,
  DollarSign,
  Package,
  Layers,
  FileCheck2,
  Mail,
  Phone,
  UserCheck,
  Tag,
  ShieldCheck,
  Clock,
  Printer,
  Edit,
  Copy,
  FileText,
  Trash2,
  Boxes,
  Plus,
  CheckCircle2,
  MapPin,
  Sparkles,
  ArrowDownLeft,
  Check,
  AlertCircle,
  FileDown,
  FileSpreadsheet,
  ChevronDown,
  Paperclip,
} from 'lucide-react';
import { BuyerOrder, StyleMasterRecord } from '@/lib/types/modules';
import { mergeOrderWithStyleMaster } from './style-master-utils';
import { InventoryItem, ReceiveRecord } from '@/lib/types/erp';
import { INITIAL_INVENTORY } from '@/lib/db/mock-data';
import { OrderBOMSection } from './OrderBOMSection';
import { OrderProductionTracking } from './OrderProductionTracking';
import { OrderLogisticsSection } from './OrderLogisticsSection';
import { useModulePermission } from '@/hooks/use-module-permission';
import { OrderAttachmentsSection } from './OrderAttachmentsSection';
import { OrderColorSizeSection } from './OrderColorSizeSection';
import {
  exportSingleBuyerOrderPdf,
  exportSingleBuyerOrderExcel,
} from './buyer-order-export-utils';
import { RecordAuditHistory } from '@/components/ui/RecordAuditHistory';

interface BuyerOrderDetailsPageProps {
  order: BuyerOrder;
  styleMaster?: StyleMasterRecord;
  siblingOrders?: BuyerOrder[];
  onSelectOrder?: (order: BuyerOrder) => void;
  onManageStyleVault?: (style: StyleMasterRecord) => void;
  onBack: () => void;
  onEdit: (order: BuyerOrder) => void;
  onDuplicate: (order: BuyerOrder) => void;
  onDelete?: (order: BuyerOrder) => void;
  showToast: (msg: string) => void;
  inventoryItems?: InventoryItem[];
  receiveRecords?: ReceiveRecord[];
  onOpenReceiveModalForOrder?: (order: BuyerOrder) => void;
  onStartInspectionForOrder?: (order: BuyerOrder) => void;
}

const CATEGORY_COLORS: Record<string, { label: string; color: string; bg: string; border: string }> = {
  FABRIC: { label: 'Fabric', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  SEWING_THREAD: { label: 'Thread', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  TRIMS_BUTTONS: { label: 'Trims/Buttons', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  ZIPPERS: { label: 'Zippers', color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
  INTERLINING_ELASTIC: { label: 'Interlining', color: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200' },
  LABELS_PACKAGING: { label: 'Packaging', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  CHEMICALS_DYES: { label: 'Chemicals', color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200' },
};

export function BuyerOrderDetailsPage({
  order,
  styleMaster,
  siblingOrders = [],
  onSelectOrder,
  onManageStyleVault,
  onBack,
  onEdit,
  onDuplicate,
  onDelete,
  showToast,
  inventoryItems = INITIAL_INVENTORY,
  receiveRecords = [],
  onOpenReceiveModalForOrder,
  onStartInspectionForOrder,
}: BuyerOrderDetailsPageProps) {
  const { canCreate, canEdit, canDelete, canExport } = useModulePermission('buyer_order');
  const totalValue = order.orderQuantity * order.fobPrice;
  const mergedAssets = mergeOrderWithStyleMaster(order, styleMaster);
  const totalStylePoCount = Math.max(1, siblingOrders.length);

  // Filter linked GRN records and inventory items for this specific purchase order and style
  const linkedGrn = (receiveRecords || []).filter(
    (rec) =>
      (rec.buyerOrderId && rec.buyerOrderId === order.id) ||
      (rec.poNumber && rec.poNumber.trim().toLowerCase() === order.orderNumber.trim().toLowerCase()) ||
      (rec.styleNumber && rec.styleNumber.trim().toLowerCase() === order.styleNumber.trim().toLowerCase())
  );

  const linkedInventory = (inventoryItems || []).filter(
    (itm) =>
      (itm.buyerOrderId && itm.buyerOrderId === order.id) ||
      (itm.poNumber && itm.poNumber.trim().toLowerCase() === order.orderNumber.trim().toLowerCase()) ||
      (itm.styleNumber && itm.styleNumber.trim().toLowerCase() === order.styleNumber.trim().toLowerCase())
  );

  const totalInwardUnits = linkedGrn.reduce((acc, r) => acc + (Number(r.receivedQty) || 0), 0);
  const passedLotsCount = linkedGrn.filter(
    (r) => r.qcStatus === 'PASSED' || r.qualityGrade === 'GRADE_A'
  ).length;
  const qcPassRate = linkedGrn.length > 0 ? Math.round((passedLotsCount / linkedGrn.length) * 100) : 100;
  const uniqueBins = Array.from(new Set(linkedGrn.map((r) => r.warehouseLocation).filter(Boolean)));

  const [isExportMenuOpen, setIsExportMenuOpen] = React.useState(false);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="w-full max-w-[1920px] mx-auto space-y-5 pb-20">
        {/* Top Navigation & Action Bar */}
        <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              title="Back to Order List"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 font-mono">
                  {order.orderNumber}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                  {order.status.replace(/_/g, ' ')}
                </span>
                {linkedGrn.length > 0 && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>{linkedGrn.length} Materials Inwarded (GRN)</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {order.buyerName} • {order.brand || 'Main Line'} • Style: {order.styleNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Individual PO Export Button with Dropdown (PDF / Excel) */}
            {canExport && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-white hover:bg-slate-50 text-slate-800 transition-colors border border-slate-300 shadow-2xs hover:shadow-xs cursor-pointer"
                  title="Export this Purchase Order as PDF or Excel"
                >
                  <FileDown className="w-3.5 h-3.5 text-blue-600" />
                  <span>Export PO</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {isExportMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setIsExportMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-slate-200 z-30 p-1.5 animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] text-slate-500 font-medium flex items-center justify-between">
                        <span>EXPORT PO {order.orderNumber}</span>
                        <span className="text-[9px] font-bold text-blue-600">Header Linked</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          exportSingleBuyerOrderPdf(order, linkedGrn, linkedInventory);
                          showToast(`Generated PDF for PO ${order.orderNumber}`);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer text-left"
                      >
                        <div className="w-6 h-6 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                          <Printer className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div>Export as PDF</div>
                          <div className="text-[10px] text-slate-400 font-normal">Tech Pack & BOM Sheet</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          exportSingleBuyerOrderExcel(order, linkedGrn, linkedInventory);
                          showToast(`Downloaded Excel for PO ${order.orderNumber}`);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer text-left"
                      >
                        <div className="w-6 h-6 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div>Export as Excel (.xls)</div>
                          <div className="text-[10px] text-slate-400 font-normal">Structured PO Workbook</div>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {onStartInspectionForOrder &&
              order.status !== 'FINAL_AUDIT_PASS' &&
              order.status !== 'SHIPPED' && (
                <button
                  type="button"
                  onClick={() => onStartInspectionForOrder(order)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors shadow-xs cursor-pointer"
                  title="Start Final Inspection for this Purchase Order"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Start Inspection</span>
                </button>
              )}

            {canCreate && onOpenReceiveModalForOrder && (
              <button
                type="button"
                onClick={() => onOpenReceiveModalForOrder(order)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-xs cursor-pointer"
                title="Inward Raw Materials against this Purchase Order"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Inward Material (GRN)</span>
              </button>
            )}

            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(order)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors border border-rose-200 cursor-pointer"
                title="Delete this purchase order"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete PO</span>
              </button>
            )}

            {canCreate && (
              <button
                type="button"
                onClick={() => onDuplicate(order)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors border border-slate-200 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate PO</span>
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(order)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-all shadow-xs hover:shadow cursor-pointer"
                title="Open separate full page editor for this order"
              >
                <Edit className="w-4 h-4" />
                <span>Edit Order</span>
              </button>
            )}
          </div>
        </div>

        {/* Style & Commercial Details Summary Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
          {/* Left: Style Picture & Main Specs */}
          <div className="lg:col-span-2 xl:col-span-2 2xl:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              {/* Product Image (Shared Style Master or PO-Specific) */}
              <div className="w-full sm:w-36 h-40 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shrink-0 relative">
                {mergedAssets.effectiveProductImage ? (
                  <img
                    src={mergedAssets.effectiveProductImage}
                    alt={order.styleDescription}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Package className="w-8 h-8" />
                  </div>
                )}
                <div className="absolute bottom-1 right-1 bg-black/70 text-white text-[9px] font-mono px-1.5 py-0.5 rounded-md backdrop-blur-xs">
                  {order.styleNumber}
                </div>
              </div>

              {/* Style Title & Summary Details */}
              <div className="flex-1 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">
                      {order.season || 'SS-2026 Collection'}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {order.styleDescription || 'Garment Production Order'}
                    </h3>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                    <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                    <span>{mergedAssets.allAttachments.length} Spec File{mergedAssets.allAttachments.length === 1 ? '' : 's'} ({mergedAssets.sharedAttachments.length} Shared)</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-slate-500 text-[10px]">Order Quantity</span>
                    <div className="font-bold text-slate-900 font-mono text-sm">
                      {order.orderQuantity.toLocaleString()} pcs
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-slate-500 text-[10px]">Unit FOB Price</span>
                    <div className="font-bold text-blue-700 font-mono text-sm">
                      ${order.fobPrice.toFixed(2)} USD
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 col-span-2 sm:col-span-1">
                    <span className="text-slate-500 text-[10px]">Total Order Value</span>
                    <div className="font-bold text-emerald-700 font-mono text-sm">
                      ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Secondary specs bar */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-3 border-t border-slate-100 text-xs">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-[10px] text-slate-500 block">Cutting Start</span>
                  <span className="font-semibold text-slate-800">
                    {order.cuttingStartDate || '2026-09-12'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <div>
                  <span className="text-[10px] text-slate-500 block">Ex-Factory Ship</span>
                  <span className="font-semibold text-slate-800 font-mono">{order.shipDate}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <div>
                  <span className="text-[10px] text-slate-500 block">Quality Standard</span>
                  <span className="font-semibold text-slate-800">
                    {order.qualityStandard || 'AQL 1.5/4.0'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-indigo-400" />
                <div>
                  <span className="text-[10px] text-slate-500 block">Buyer Brand</span>
                  <span className="font-semibold text-slate-800">{order.buyerName}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 p-1.5 rounded-lg bg-indigo-50/60 border border-indigo-100">
                <div>
                  <span className="text-[10px] text-indigo-700 font-bold block">Target SMV</span>
                  <span className="font-bold text-indigo-950 font-mono">
                    {order.smv || 18.5} min
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 p-1.5 rounded-lg bg-emerald-50/60 border border-emerald-100">
                <div>
                  <span className="text-[10px] text-emerald-700 font-bold block">Daily Target</span>
                  <span className="font-bold text-emerald-950 font-mono">
                    {(order.productionTarget || order.dailyTarget || 1200).toLocaleString()} pcs/d
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 p-1.5 rounded-lg bg-blue-50/60 border border-blue-100">
                <div>
                  <span className="text-[10px] text-blue-700 font-bold block">Hourly Target</span>
                  <span className="font-bold text-blue-950 font-mono">
                    {(order.hourlyTarget || Math.round((order.productionTarget || order.dailyTarget || 1200) / 8)).toLocaleString()} pcs/hr
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Merchandiser & Account Lead Info Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <UserCheck className="w-4 h-4 text-blue-600" />
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Assigned Merchandiser
              </h4>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="font-bold text-slate-900 text-sm">
                  {order.merchandiserName || 'Not Assigned'}
                </div>
                <div className="text-[11px] text-blue-700 font-medium">In-House Account Merchandiser</div>
              </div>

              <div className="space-y-1.5 text-slate-700">
                {order.merchandiserEmail && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-[11px] truncate">
                      {order.merchandiserEmail}
                    </span>
                  </div>
                )}
                {order.merchandiserPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-[11px] font-mono">
                      {order.merchandiserPhone}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 space-y-1">
                <div className="font-semibold text-slate-800">Factory Compliance</div>
                <div>BSCI &amp; OEKO-TEX Standard 100 Certified Line</div>
              </div>
            </div>
          </div>
        </div>

        {/* SIBLING POs QUICK-SWITCHER WHEN 1 STYLE HAS MULTIPLE POs */}
        {siblingOrders.length > 1 && (
          <div className="bg-white p-4 rounded-2xl border border-indigo-200/80 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-950">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>All POs Linked to Style {order.styleNumber} ({siblingOrders.length} POs)</span>
              </div>
              {styleMaster && onManageStyleVault && canEdit && (
                <button
                  type="button"
                  onClick={() => onManageStyleVault(styleMaster)}
                  className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  Update Shared Photo / Tech Pack Once &rarr;
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {siblingOrders.map((sib) => {
                const isCurrent = sib.id === order.id;
                return (
                  <button
                    key={sib.id}
                    type="button"
                    onClick={() => !isCurrent && onSelectOrder?.(sib)}
                    className={`px-3 py-2 rounded-xl border text-left shrink-0 transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="font-mono text-xs font-bold">{sib.orderNumber}</div>
                    <div className={`text-[10px] mt-0.5 ${isCurrent ? 'text-indigo-100' : 'text-slate-500'}`}>
                      {sib.orderQuantity.toLocaleString()} pcs &bull; CRD {sib.shipDate || '—'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* DEDICATED ORDER ATTACHMENTS & TECHNICAL SPECIFICATIONS SECTION (SHARED STYLE + PO-SPECIFIC) */}
        <OrderAttachmentsSection
          order={order}
          sharedStyleAttachments={mergedAssets.sharedAttachments}
          siblingPoCount={totalStylePoCount}
          onManageStyleDocs={
            styleMaster && onManageStyleVault && (canCreate || canEdit)
              ? () => onManageStyleVault(styleMaster)
              : undefined
          }
          showToast={showToast}
          onEdit={canEdit ? onEdit : undefined}
        />

        {/* DEDICATED COLOR & SIZE BREAKDOWN MATRIX SECTION */}
        <OrderColorSizeSection
          breakdown={order.colorSizeBreakdown}
          orderQuantity={order.orderQuantity}
          fobPrice={order.fobPrice}
          readOnly={true}
        />

        {/* Bill of Materials (BOM) Section (Read-Only with Live Received Qty & Status) */}
        <OrderBOMSection
          orderId={order.id}
          orderQuantity={order.orderQuantity}
          initialBomItems={order.bomItems}
          showToast={showToast}
          readOnly={true}
        />

        {/* DEDICATED SECTION: LINKED INVENTORY & WAREHOUSE RECEIPTS (GRN) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-4 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0 shadow-2xs">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Linked Inventory &amp; Warehouse Receipts (GRN Ledger)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {linkedGrn.length} Inward Lots
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  All raw materials (fabrics, sewing thread, trims, accessories) received and linked to {order.orderNumber}
                </p>
              </div>
            </div>

            {(canCreate || canEdit) && onOpenReceiveModalForOrder && (
              <button
                type="button"
                onClick={() => onOpenReceiveModalForOrder(order)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Inward Material for this PO</span>
              </button>
            )}
          </div>

          {/* 4 Micro Stat Cards for Inventory Fulfillment */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 text-[11px] block">Inward Lots (GRN)</span>
              <div className="font-bold text-slate-900 font-mono text-base mt-0.5">
                {linkedGrn.length} Lots Received
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 text-[11px] block">Total Units Inwarded</span>
              <div className="font-bold text-blue-700 font-mono text-base mt-0.5">
                {totalInwardUnits.toLocaleString()} units
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 text-[11px] block">QC Acceptance Rate</span>
              <div className="font-bold text-emerald-700 font-mono text-base mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{qcPassRate}% Passed (Grade A)</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 text-[11px] block">Storage Bin Locations</span>
              <div className="font-semibold text-slate-800 font-mono text-xs mt-1 truncate">
                {uniqueBins.join(', ') || 'WH-R01-B04'}
              </div>
            </div>
          </div>

          {/* Table of Linked GRN Records */}
          {linkedGrn.length > 0 ? (
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-2.5">GRN # &amp; Date</th>
                    <th className="p-2.5">Material Category &amp; Item</th>
                    <th className="p-2.5">SKU &amp; Lot #</th>
                    <th className="p-2.5">Supplier / Mill</th>
                    <th className="p-2.5 text-right">Inward Qty</th>
                    <th className="p-2.5">Storage Bay</th>
                    <th className="p-2.5 text-center">QC Status &amp; Grade</th>
                    <th className="p-2.5">Store Receiver</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {linkedGrn.map((rec) => {
                    const cat = CATEGORY_COLORS[rec.category] || {
                      label: rec.category,
                      color: 'text-slate-700',
                      bg: 'bg-slate-50',
                      border: 'border-slate-200',
                    };

                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-2.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-blue-700 block">
                            {rec.grnNumber}
                          </span>
                          <span className="text-[10px] text-slate-400 block font-mono">
                            {rec.date}
                          </span>
                        </td>

                        <td className="p-2.5 max-w-xs">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border mb-1 ${cat.bg} ${cat.color} ${cat.border}`}
                          >
                            {cat.label}
                          </span>
                          <div className="font-semibold text-slate-900 truncate">
                            {rec.itemName}
                          </div>
                        </td>

                        <td className="p-2.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-700 text-[11px] block">
                            {rec.sku}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono block">
                            {rec.batchLot}
                          </span>
                        </td>

                        <td className="p-2.5 text-slate-600">{rec.supplierName}</td>

                        <td className="p-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {rec.receivedQty.toLocaleString()} {rec.unit}
                          {rec.rollsReceived ? (
                            <span className="text-[10px] text-slate-500 font-normal block">
                              ({rec.rollsReceived} rolls)
                            </span>
                          ) : null}
                        </td>

                        <td className="p-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{rec.warehouseLocation}</span>
                          </span>
                        </td>

                        <td className="p-2.5 text-center whitespace-nowrap">
                          <div className="space-y-0.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${rec.qcStatus === 'PASSED'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : rec.qcStatus === 'QUARANTINE'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                            >
                              {rec.qcStatus}
                            </span>
                            {rec.qualityGrade && (
                              <div className="text-[9px] font-bold text-emerald-700 flex items-center justify-center gap-0.5">
                                <ShieldCheck className="w-3 h-3" />
                                <span>{rec.qualityGrade.replace('_', ' ')}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="p-2.5 text-xs text-slate-600">
                          <div className="truncate max-w-[120px]">{rec.receivedBy.split('(')[0]}</div>
                          {rec.inspectedBy && (
                            <div className="text-[10px] text-slate-400 truncate max-w-[120px]">
                              QC: {rec.inspectedBy.split('(')[0]}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-200 shadow-2xs">
                <Boxes className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h4 className="text-sm font-bold text-slate-900">
                  No Raw Materials Received for PO {order.orderNumber} Yet
                </h4>
                <p className="text-xs text-slate-500">
                  Inward fabric rolls, sewing thread cones, buttons, or packaging from the warehouse and link them to this purchase order to track BOM fulfillment in real time.
                </p>
              </div>
              {(canCreate || canEdit) && onOpenReceiveModalForOrder && (
                <button
                  type="button"
                  onClick={() => onOpenReceiveModalForOrder(order)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Inward First Material Lot (GRN)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Production Tracking Section (Read-Only) */}
        <OrderProductionTracking
          orderId={order.id}
          orderNumber={order.orderNumber}
          currentStatus={order.status as any}
          orderQuantity={order.orderQuantity}
          stagesData={order.productionTracking?.stages}
          wipRecord={order.wipRecord}
          showToast={showToast}
          readOnly={true}
        />

        {/* Logistics & Container Shipping Section (Read-Only) */}
        <OrderLogisticsSection
          orderId={order.id}
          orderNumber={order.orderNumber}
          shipDate={order.shipDate}
          initialLogistics={order.logistics}
          showToast={showToast}
          readOnly={true}
        />

        {/* Comprehensive Record Audit Trail & View Tracking System */}
        <RecordAuditHistory
          entity="BuyerOrder"
          entityId={order.id}
          entityCode={order.orderNumber}
          moduleName="Buyer Order Management"
          createdAt={(order as any).createdAt || '2026-09-01T08:00:00.000Z'}
          createdBy={(order as any).createdBy || order.merchandiserName || 'Sultana Razia'}
          createdByRole="MERCHANDISER"
          updatedAt={(order as any).updatedAt || (order as any).lastSyncedAt}
          updatedBy={(order as any).updatedBy}
          updatedByRole={(order as any).updatedByRole}
        />
      </div>
    </div>
  );
}
