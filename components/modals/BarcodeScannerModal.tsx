'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  ScanLine,
  Printer,
  Search,
  Camera,
  CameraOff,
  X,
  Package,
  ShoppingBag,
  Factory,
  ClipboardCheck,
  ArrowUpRight,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { InventoryItem, ProductionOrder, InspectionRecord } from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import { openPaginatedPrintWindow } from '@/lib/pdf/pdf-header-store';
import { useErpAuth } from '@/hooks/use-erp-auth';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: InventoryItem[];
  orders: BuyerOrder[];
  productionOrders: ProductionOrder[];
  inspections: InspectionRecord[];
  onNavigateTab: (tab: any) => void;
  onSelectInventoryItem?: (item: InventoryItem) => void;
}

type ModalTab = 'scan' | 'generate';
type LabelEntityType = 'roll' | 'order' | 'bundle';

interface LabelDescriptor {
  type: LabelEntityType;
  id: string;
  code: string;
  title: string;
  subtitle: string;
  metaLeft: string;
  metaRight: string;
  badge: string;
  qrPayload: string;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  inventory,
  orders,
  productionOrders,
  inspections,
  onNavigateTab,
  onSelectInventoryItem,
}: BarcodeScannerModalProps) {
  const { can } = useErpAuth();
  const canViewInventory = can('inventory', 'view');
  const canEditInventory = can('inventory', 'edit');
  const canViewOrders = can('buyer_order', 'view');
  const canViewProduction = can('production', 'view');
  const canViewInspections = can('inspections', 'view');

  const permittedLabelTypes = useMemo(() => {
    const types: Array<{ key: LabelEntityType; label: string }> = [];
    if (canViewInventory) types.push({ key: 'roll', label: 'Fabric Roll' });
    if (canViewOrders) types.push({ key: 'order', label: 'Buyer PO' });
    if (canViewProduction) types.push({ key: 'bundle', label: 'Line Bundle' });
    return types;
  }, [canViewInventory, canViewOrders, canViewProduction]);

  const [activeTab, setActiveTab] = useState<ModalTab>('scan');
  const [scanQuery, setScanQuery] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [labelType, setLabelType] = useState<LabelEntityType>('roll');

  useEffect(() => {
    if (permittedLabelTypes.length > 0 && !permittedLabelTypes.some((t) => t.key === labelType)) {
      setLabelType(permittedLabelTypes[0].key);
    }
  }, [permittedLabelTypes, labelType]);
  const [selectedEntityId, setSelectedEntityId] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiesCount, setCopiesCount] = useState<number>(4);

  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Focus scanner input whenever modal opens on scan tab
  useEffect(() => {
    if (isOpen && activeTab === 'scan') {
      const timer = setTimeout(() => {
        scanInputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isOpen, activeTab]);

  // Clean up camera stream on close/unmount or when switching away
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen || activeTab !== 'scan') {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, activeTab]);

  const toggleCamera = async () => {
    if (cameraActive) {
      stopCamera();
      return;
    }
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable in this browser/context. Use USB/Bluetooth HID scanner or manual search.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (err: any) {
      setCameraError(err?.message || 'Camera permission denied or no camera device detected.');
      setCameraActive(false);
    }
  };

  // Search matches filtered strictly by permitted modules
  const matches = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    if (!q) {
      return {
        inventory: [] as InventoryItem[],
        orders: [] as BuyerOrder[],
        production: [] as ProductionOrder[],
        inspections: [] as InspectionRecord[],
      };
    }

    const invMatches = canViewInventory
      ? inventory.filter((item) =>
          [item.barcode, item.sku, item.batchLot, item.id, item.styleNumber, item.poNumber]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        )
      : [];

    const orderMatches = canViewOrders
      ? orders.filter((ord) =>
          [ord.orderNumber, ord.id, ord.styleNumber, ord.buyerName, ord.brand]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        )
      : [];

    const prodMatches = canViewProduction
      ? productionOrders.filter((po) =>
          [po.orderNumber, po.id, po.lineId, po.sewingLine, po.styleName, po.styleNumber]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        )
      : [];

    const inspMatches = canViewInspections
      ? inspections.filter((rec) =>
          [rec.inspectionCode, rec.lotNumber, rec.id, rec.orderNumber, rec.styleNumber]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        )
      : [];

    return {
      inventory: invMatches.slice(0, 6),
      orders: orderMatches.slice(0, 6),
      production: prodMatches.slice(0, 6),
      inspections: inspMatches.slice(0, 6),
    };
  }, [
    scanQuery,
    inventory,
    orders,
    productionOrders,
    inspections,
    canViewInventory,
    canViewOrders,
    canViewProduction,
    canViewInspections,
  ]);

  const totalMatches =
    matches.inventory.length +
    matches.orders.length +
    matches.production.length +
    matches.inspections.length;

  // Quick demo chips from permitted live workspace records
  const quickScanChips = useMemo(() => {
    const chips: Array<{ label: string; code: string }> = [];
    if (canViewInventory && inventory[0]) {
      chips.push({
        label: `Roll: ${inventory[0].sku}`,
        code: inventory[0].barcode || inventory[0].sku || inventory[0].batchLot,
      });
    }
    if (canViewOrders && orders[0]) {
      chips.push({
        label: `PO: ${orders[0].orderNumber}`,
        code: orders[0].orderNumber,
      });
    }
    if (canViewProduction && productionOrders[0]) {
      chips.push({
        label: `Line: ${productionOrders[0].sewingLine}`,
        code: productionOrders[0].orderNumber,
      });
    }
    if (canViewInspections && inspections[0]) {
      chips.push({
        label: `AQL: ${inspections[0].inspectionCode}`,
        code: inspections[0].inspectionCode,
      });
    }
    return chips;
  }, [
    inventory,
    orders,
    productionOrders,
    inspections,
    canViewInventory,
    canViewOrders,
    canViewProduction,
    canViewInspections,
  ]);

  // Label options for the QR Thermal Label Generator tab
  const availableLabels = useMemo<LabelDescriptor[]>(() => {
    if (labelType === 'roll') {
      if (!canViewInventory) return [];
      return inventory.map((item) => ({
        type: 'roll',
        id: item.id,
        code: item.barcode || item.sku,
        title: `${item.fabricType} (${item.color})`,
        subtitle: `SKU: ${item.sku} • Lot: ${item.batchLot}`,
        metaLeft: `Qty: ${item.quantityMeters} ${item.unit || 'Meters'} (${item.rollCount} rolls)`,
        metaRight: `Loc: ${item.warehouseLocation}`,
        badge: item.qualityGrade.replace('_', ' '),
        qrPayload: JSON.stringify({
          type: 'FABRIC_ROLL',
          id: item.id,
          sku: item.sku,
          lot: item.batchLot,
          style: item.styleNumber,
          grade: item.qualityGrade,
        }),
      }));
    }

    if (labelType === 'order') {
      if (!canViewOrders) return [];
      return orders.map((ord) => ({
        type: 'order',
        id: ord.id,
        code: ord.orderNumber,
        title: `${ord.buyerName} — ${ord.styleNumber}`,
        subtitle: ord.styleDescription || ord.brand,
        metaLeft: `Order Qty: ${ord.orderQuantity.toLocaleString()} pcs`,
        metaRight: `Ship: ${ord.shipDate}`,
        badge: ord.status,
        qrPayload: JSON.stringify({
          type: 'BUYER_PO',
          id: ord.id,
          po: ord.orderNumber,
          buyer: ord.buyerName,
          style: ord.styleNumber,
          qty: ord.orderQuantity,
        }),
      }));
    }

    if (!canViewProduction) return [];
    return productionOrders.map((po) => ({
      type: 'bundle',
      id: po.id,
      code: `${po.orderNumber}-${po.lineId || po.sewingLine}`,
      title: `${po.sewingLine} — ${po.styleName}`,
      subtitle: `Buyer: ${po.buyer} • PO: ${po.orderNumber}`,
      metaLeft: `Completed: ${po.completedQuantity.toLocaleString()} / ${po.targetQuantity.toLocaleString()} pcs`,
      metaRight: `DHU: ${po.dhuRate ?? po.defectRate}%`,
      badge: po.status,
      qrPayload: JSON.stringify({
        type: 'BUNDLE_LINE',
        id: po.id,
        po: po.orderNumber,
        line: po.sewingLine,
        buyer: po.buyer,
        target: po.targetQuantity,
      }),
    }));
  }, [labelType, inventory, orders, productionOrders]);

  const activeLabel = useMemo(() => {
    if (availableLabels.length === 0) return null;
    return availableLabels.find((l) => l.id === selectedEntityId) || availableLabels[0];
  }, [availableLabels, selectedEntityId]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'generate' || !activeLabel) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(activeLabel.qrPayload, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, activeLabel]);

  const handlePrintThermalLabels = () => {
    if (!activeLabel || !qrDataUrl) return;
    const count = Math.max(1, Math.min(24, copiesCount));
    const safeText = (s: string) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const cardsHtml = Array.from({ length: count })
      .map(
        (_, idx) => `
      <div class="print-card" style="border: 1.5px solid #0f172a; border-radius: 6px; padding: 10px; display: flex; gap: 10px; align-items: center; background: #fff;">
        <img src="${qrDataUrl}" alt="QR" style="width: 88px; height: 88px; flex-shrink: 0; border: 1px solid #e2e8f0;" />
        <div style="flex: 1; min-width: 0; font-size: 10px; line-height: 1.35;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
            <strong style="font-size: 11px; font-family: monospace;">${safeText(activeLabel.code)}</strong>
            <span style="font-size: 9px; font-weight: 700; padding: 1px 5px; border: 1px solid #0f172a; border-radius: 3px;">#${idx + 1}/${count} • ${safeText(activeLabel.badge)}</span>
          </div>
          <div style="font-weight: 700; color: #0f172a; margin-bottom: 2px;">${safeText(activeLabel.title)}</div>
          <div style="color: #475569; margin-bottom: 4px;">${safeText(activeLabel.subtitle)}</div>
          <div style="display: flex; justify-content: space-between; font-size: 9px; color: #334155; border-top: 1px dashed #cbd5e1; padding-top: 3px;">
            <span>${safeText(activeLabel.metaLeft)}</span>
            <span>${safeText(activeLabel.metaRight)}</span>
          </div>
        </div>
      </div>`
      )
      .join('');

    openPaginatedPrintWindow(
      `Thermal QR Labels — ${activeLabel.code}`,
      `
      <div style="margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px;">
        <strong style="font-size: 13px;">Valiant Garments ERP — Thermal QR Labels (${safeText(activeLabel.code)})</strong>
        <span style="font-size: 11px; color: #64748b;">Generated ${new Date().toLocaleString()}</span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">
        ${cardsHtml}
      </div>
      `
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-200 dark:border-indigo-800">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Roll, Bundle &amp; PO QR / Barcode Center
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                USB/Bluetooth HID scanner ready • Instant lookup &amp; 4×2.5&quot; thermal label printing
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close scanner modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'scan'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span>Scan &amp; Instant Lookup</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'generate'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>Thermal QR Label Generator</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'scan' ? (
            <>
              {/* Scanner Input Bar */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={scanInputRef}
                    type="text"
                    value={scanQuery}
                    onChange={(e) => setScanQuery(e.target.value)}
                    placeholder="Scan barcode / QR or type SKU, Batch Lot, PO#, Line, or QMS Inspection Code..."
                    className="w-full pl-10 pr-20 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  {scanQuery && (
                    <button
                      type="button"
                      onClick={() => setScanQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
                    cameraActive
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                  <span>{cameraActive ? 'Stop Camera' : 'Tablet Camera'}</span>
                </button>
              </div>

              {/* Quick Scan Chips */}
              {quickScanChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                    Quick test scans:
                  </span>
                  {quickScanChips.map((chip) => (
                    <button
                      key={chip.code}
                      type="button"
                      onClick={() => setScanQuery(chip.code)}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Camera Viewport (Optional) */}
              {cameraActive && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black aspect-video max-h-56 flex items-center justify-center">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-48 h-28 border-2 border-emerald-400/80 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                  </div>
                  <div className="absolute bottom-2 left-3 right-3 text-center text-[11px] font-semibold text-white bg-black/60 rounded-lg py-1 px-2">
                    Camera feed active — align roll/bundle QR code or type code above
                  </div>
                </div>
              )}

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                  {cameraError}
                </div>
              )}

              {/* Search Results */}
              {!scanQuery.trim() ? (
                <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-900/50">
                  <ScanLine className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Ready for Barcode / QR Scan
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                    Point any USB or Bluetooth scanner at a fabric roll sticker, cutting bundle card, buyer PO sheet, or AQL lot tag. Keyboard input is automatically captured.
                  </p>
                </div>
              ) : totalMatches === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No matching ERP record for &ldquo;{scanQuery}&rdquo;
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Check SKU, Batch Lot, Buyer PO number, or Inspection code spelling.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Fabric & Material Inventory Matches */}
                  {matches.inventory.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-emerald-500" />
                        Warehouse Fabric &amp; Material Rolls ({matches.inventory.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {matches.inventory.map((item) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold font-mono text-indigo-600 dark:text-indigo-400">
                                  {item.sku}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                  {item.qualityGrade.replace('_', ' ')}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-1">
                                {item.fabricType} • {item.color}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                Lot: {item.batchLot} • {item.quantityMeters} {item.unit || 'm'} ({item.rollCount} rolls)
                              </p>
                            </div>
                            <div className="flex flex-col gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onNavigateTab('inventory');
                                  onClose();
                                }}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1 cursor-pointer"
                              >
                                <span>Open</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                              {onSelectInventoryItem && canEditInventory && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectInventoryItem(item);
                                    onClose();
                                  }}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                                >
                                  <SlidersHorizontal className="w-3 h-3" />
                                  <span>Adjust</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Buyer Orders */}
                  {matches.orders.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <ShoppingBag className="w-3.5 h-3.5 text-blue-500" />
                        Buyer Orders ({matches.orders.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {matches.orders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold font-mono text-blue-600 dark:text-blue-400">
                                  {ord.orderNumber}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                                  {ord.status}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-1">
                                {ord.buyerName} • {ord.styleNumber}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {ord.orderQuantity.toLocaleString()} pcs • Ship {ord.shipDate}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateTab('buyer_order');
                                onClose();
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <span>Open</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Production Lines */}
                  {matches.production.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Factory className="w-3.5 h-3.5 text-amber-500" />
                        Production &amp; Sewing Lines ({matches.production.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {matches.production.map((po) => (
                          <div
                            key={po.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold font-mono text-amber-600 dark:text-amber-400">
                                  {po.sewingLine}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                                  {po.status}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-1">
                                {po.orderNumber} • {po.styleName}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {po.completedQuantity.toLocaleString()} / {po.targetQuantity.toLocaleString()} pcs • DHU {po.dhuRate ?? po.defectRate}%
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateTab('production');
                                onClose();
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <span>Open</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* AQL Inspections */}
                  {matches.inspections.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <ClipboardCheck className="w-3.5 h-3.5 text-purple-500" />
                        QMS &amp; AQL Inspections ({matches.inspections.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {matches.inspections.map((rec) => (
                          <div
                            key={rec.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold font-mono text-purple-600 dark:text-purple-400">
                                  {rec.inspectionCode}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                                  {rec.status}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-1">
                                Lot {rec.lotNumber} • {rec.buyer}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {rec.stage} • Sample {rec.sampleSize} pcs
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateTab('inspections');
                                onClose();
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <span>Open</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            /* QR Thermal Label Generator Tab */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    1. Label Target Type
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {permittedLabelTypes.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setLabelType(opt.key);
                          setSelectedEntityId('');
                        }}
                        className={`px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                          labelType === opt.key
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    2. Select Record
                  </label>
                  <select
                    value={activeLabel?.id || ''}
                    onChange={(e) => setSelectedEntityId(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    {availableLabels.length === 0 ? (
                      <option value="">No records available</option>
                    ) : (
                      availableLabels.map((lbl) => (
                        <option key={lbl.id} value={lbl.id}>
                          {lbl.code} — {lbl.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    3. Sticker Copies (A4 Sheet Print)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={copiesCount}
                    onChange={(e) => setCopiesCount(Number(e.target.value) || 1)}
                    className="w-32 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="button"
                  disabled={!activeLabel || !qrDataUrl}
                  onClick={handlePrintThermalLabels}
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Thermal QR Labels ({copiesCount}×)</span>
                </button>
              </div>

              {/* Live Thermal Sticker Preview */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span>THERMAL STICKER PREVIEW (4&quot; × 2.5&quot;)</span>
                  <span className="font-mono">ISO/IEC 18004 QR</span>
                </div>

                {activeLabel && qrDataUrl ? (
                  <div className="p-4 rounded-xl border-2 border-slate-900 bg-white text-slate-900 flex items-center gap-4 shadow-sm">
                    <img
                      src={qrDataUrl}
                      alt={`QR ${activeLabel.code}`}
                      className="w-28 h-28 shrink-0 border border-slate-200 rounded-md"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black font-mono truncate">
                          {activeLabel.code}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm border border-slate-900 shrink-0">
                          {activeLabel.badge}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 line-clamp-2">
                        {activeLabel.title}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">
                        {activeLabel.subtitle}
                      </p>
                      <div className="pt-1.5 border-t border-dashed border-slate-300 flex items-center justify-between text-[10px] text-slate-700">
                        <span>{activeLabel.metaLeft}</span>
                        <span>{activeLabel.metaRight}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Select a record to preview QR thermal sticker
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

