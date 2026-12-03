'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowUpRight,
  Boxes,
  Scissors,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Factory,
} from 'lucide-react';
import { InventoryItem, IssueRecord } from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import { ProductionLine, ProductionSection } from '@/lib/types/production-management';
import {
  getProductionLines,
  getProductionSections,
} from '@/lib/db/production-management-store';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { filterActiveOrdersForEntry } from '@/lib/utils/order-lifecycle-utils';

interface IssueMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onIssue: (record: IssueRecord, updatedItem: InventoryItem) => void;
  items: InventoryItem[];
  orders?: BuyerOrder[];
  preselectedItem?: InventoryItem | null;
}

function inferIssuedToType(
  sectionName: string
): 'CUTTING_FLOOR' | 'SEWING_LINE' | 'FINISHING_DEPT' | 'SAMPLE_SECTION' {
  const lower = (sectionName || '').toLowerCase();
  if (lower.includes('cut') || lower.includes('spread') || lower.includes('fus')) {
    return 'CUTTING_FLOOR';
  }
  if (lower.includes('finish') || lower.includes('pack') || lower.includes('wash') || lower.includes('iron')) {
    return 'FINISHING_DEPT';
  }
  if (lower.includes('sample') || lower.includes('proto') || lower.includes('r&d')) {
    return 'SAMPLE_SECTION';
  }
  return 'SEWING_LINE';
}

export function IssueMaterialModal({
  isOpen,
  onClose,
  onIssue,
  items,
  orders = [],
  preselectedItem,
}: IssueMaterialModalProps) {
  const { user } = useErpAuth();
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Exclude POs that already passed Final Inspection / Shipped from Material Issue select menu
  const activeOrders = React.useMemo(
    () =>
      filterActiveOrdersForEntry(orders, {
        keepOrderId: preselectedItem?.buyerOrderId,
        keepPoNumber: preselectedItem?.poNumber,
      }),
    [orders, preselectedItem?.buyerOrderId, preselectedItem?.poNumber, isOpen]
  );

  // Live Sections & Lines synced from Production & Quality Management Module
  const [sections, setSections] = useState<ProductionSection[]>(() =>
    getProductionSections().filter((s) => s.status !== 'INACTIVE')
  );
  const [lines, setLines] = useState<ProductionLine[]>(() =>
    getProductionLines().filter((l) => l.status !== 'INACTIVE')
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [selectedLineId, setSelectedLineId] = useState<string>('');

  const [formData, setFormData] = useState({
    sivNumber: `SIV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    date: new Date().toISOString().split('T')[0],
    issuedTo: 'SEWING_LINE' as 'CUTTING_FLOOR' | 'SEWING_LINE' | 'FINISHING_DEPT' | 'SAMPLE_SECTION',
    departmentDetail: '',
    poNumber: '',
    styleNumber: '',
    buyerName: '',
    requisitionNumber: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
    issuedQty: 100,
    issuedBy: user?.name || 'Store Officer',
    receivedByFloor: '',
    purpose: 'Bulk production material requisition',
    notes: '',
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live sync Sections & Lines from Production & Quality store + MySQL backend
  useEffect(() => {
    const refreshFromLocal = () => {
      setSections(getProductionSections().filter((s) => s.status !== 'INACTIVE'));
      setLines(getProductionLines().filter((l) => l.status !== 'INACTIVE'));
    };

    refreshFromLocal();
    window.addEventListener('erp_production_management_updated', refreshFromLocal);

    if (isOpen) {
      const headers = getClientAuthHeaders();
      Promise.all([
        fetch('/api/modules/production_sections', { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/modules/production_lines', { headers }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([secRes, lineRes]) => {
          if (Array.isArray(secRes?.data) && secRes.data.length > 0) {
            setSections(secRes.data.filter((s: ProductionSection) => s.status !== 'INACTIVE'));
            try {
              localStorage.setItem('erp_module_production_sections', JSON.stringify(secRes.data));
            } catch {}
          }
          if (Array.isArray(lineRes?.data) && lineRes.data.length > 0) {
            setLines(lineRes.data.filter((l: ProductionLine) => l.status !== 'INACTIVE'));
            try {
              localStorage.setItem('erp_module_production_lines', JSON.stringify(lineRes.data));
            } catch {}
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('erp_production_management_updated', refreshFromLocal);
    };
  }, [isOpen]);

  const activeSection = sections.find((s) => s.id === selectedSectionId) || sections[0] || null;
  const linesForSection = activeSection
    ? lines.filter(
        (l) =>
          l.sectionId === activeSection.id ||
          (l.sectionName && l.sectionName.toLowerCase() === activeSection.name.toLowerCase())
      )
    : [];

  // Keep section/line selection aligned with live Production Management data
  useEffect(() => {
    if (!isOpen) return;
    const chosenSection = sections.find((s) => s.id === selectedSectionId) || sections[0];
    if (!chosenSection) return;
    if (chosenSection.id !== selectedSectionId) {
      setSelectedSectionId(chosenSection.id);
    }
    const matchingLines = lines.filter(
      (l) =>
        l.sectionId === chosenSection.id ||
        (l.sectionName && l.sectionName.toLowerCase() === chosenSection.name.toLowerCase())
    );
    const chosenLine = matchingLines.find((l) => l.id === selectedLineId) || matchingLines[0] || null;
    if ((chosenLine?.id || '') !== selectedLineId) {
      setSelectedLineId(chosenLine?.id || '');
    }
    const detailLabel = chosenLine
      ? `${chosenLine.name} (${chosenSection.name}${chosenLine.unitName ? ` • ${chosenLine.unitName}` : ''})`
      : `${chosenSection.name}${chosenSection.unitName ? ` (${chosenSection.unitName})` : ''}`;
    const floorReceiver = chosenLine?.lineChief || chosenSection.inchargeName || 'Floor Supervisor';

    setFormData((prev) => ({
      ...prev,
      issuedTo: inferIssuedToType(chosenSection.name),
      departmentDetail: detailLabel,
      receivedByFloor: prev.receivedByFloor || floorReceiver,
    }));
  }, [isOpen, sections, lines, selectedSectionId, selectedLineId]);

  // Initialize or update selected item whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const target = preselectedItem || items[0] || null;
    if (target) {
      setSelectedItemId(target.id);
      setSelectedItem(target);
      const linkedOrd = activeOrders.find(
        (o) =>
          o.id === target.buyerOrderId ||
          (target.poNumber && o.orderNumber === target.poNumber) ||
          (target.styleNumber && o.styleNumber === target.styleNumber)
      );
      setFormData((prev) => ({
        ...prev,
        sivNumber: `SIV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().split('T')[0],
        requisitionNumber: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
        poNumber: linkedOrd?.orderNumber || activeOrders[0]?.orderNumber || '',
        styleNumber: linkedOrd?.styleNumber || activeOrders[0]?.styleNumber || '',
        buyerName: linkedOrd?.buyerName || activeOrders[0]?.buyerName || '',
        issuedQty: Math.min(prev.issuedQty || 100, Math.max(1, target.quantityMeters || 1)),
        issuedBy: user?.name || prev.issuedBy,
      }));
    }
  }, [isOpen, preselectedItem, items, orders, user?.name]);

  useEffect(() => {
    if (selectedItemId) {
      const itm = items.find((i) => i.id === selectedItemId);
      if (itm) {
        setSelectedItem(itm);
        const linkedOrd = orders.find(
          (o) =>
            o.id === itm.buyerOrderId ||
            (itm.poNumber && o.orderNumber === itm.poNumber) ||
            (itm.styleNumber && o.styleNumber === itm.styleNumber)
        );
        setFormData((prev) => ({
          ...prev,
          poNumber: itm.poNumber || linkedOrd?.orderNumber || prev.poNumber,
          styleNumber: itm.styleNumber || linkedOrd?.styleNumber || prev.styleNumber,
          buyerName: itm.buyerName || linkedOrd?.buyerName || prev.buyerName,
        }));
      }
    }
  }, [selectedItemId, items, orders]);

  if (!isOpen) return null;

  const currentMaxAvailable = selectedItem ? selectedItem.quantityMeters : 0;
  const currentUnit = selectedItem?.unit || 'Meters';

  const handleSectionChange = (sectionId: string) => {
    setSelectedSectionId(sectionId);
    const sec = sections.find((s) => s.id === sectionId);
    if (!sec) return;
    const matchingLines = lines.filter(
      (l) =>
        l.sectionId === sec.id ||
        (l.sectionName && l.sectionName.toLowerCase() === sec.name.toLowerCase())
    );
    const firstLine = matchingLines[0] || null;
    setSelectedLineId(firstLine?.id || '');
    const detailLabel = firstLine
      ? `${firstLine.name} (${sec.name}${firstLine.unitName ? ` • ${firstLine.unitName}` : ''})`
      : `${sec.name}${sec.unitName ? ` (${sec.unitName})` : ''}`;

    setFormData((prev) => ({
      ...prev,
      issuedTo: inferIssuedToType(sec.name),
      departmentDetail: detailLabel,
      receivedByFloor: firstLine?.lineChief || sec.inchargeName || prev.receivedByFloor,
    }));
  };

  const handleLineChange = (lineId: string) => {
    setSelectedLineId(lineId);
    const line = linesForSection.find((l) => l.id === lineId);
    if (line && activeSection) {
      setFormData((prev) => ({
        ...prev,
        departmentDetail: `${line.name} (${activeSection.name}${line.unitName ? ` • ${line.unitName}` : ''})`,
        receivedByFloor: line.lineChief || activeSection.inchargeName || prev.receivedByFloor,
      }));
    } else if (activeSection) {
      setFormData((prev) => ({
        ...prev,
        departmentDetail: `${activeSection.name}${activeSection.unitName ? ` (${activeSection.unitName})` : ''}`,
        receivedByFloor: activeSection.inchargeName || prev.receivedByFloor,
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedItem) {
      setErrorMsg('Please select a material to issue.');
      return;
    }

    const qtyToIssue = Number(formData.issuedQty);
    if (qtyToIssue <= 0) {
      setErrorMsg('Issue quantity must be greater than zero.');
      return;
    }

    if (qtyToIssue > selectedItem.quantityMeters) {
      setErrorMsg(
        `Cannot issue ${qtyToIssue} ${currentUnit}. Available on-hand balance is only ${selectedItem.quantityMeters} ${currentUnit}.`
      );
      return;
    }

    const newSivRecord: IssueRecord = {
      id: `siv-${Date.now()}`,
      sivNumber: formData.sivNumber,
      date: formData.date,
      itemId: selectedItem.id,
      sku: selectedItem.sku,
      category: selectedItem.category || 'FABRIC',
      itemName: selectedItem.fabricType,
      issuedTo: formData.issuedTo,
      departmentDetail: formData.departmentDetail,
      poNumber: formData.poNumber,
      styleNumber: formData.styleNumber,
      buyerName: formData.buyerName || selectedItem.buyerName,
      requisitionNumber: formData.requisitionNumber,
      issuedQty: qtyToIssue,
      unit: currentUnit,
      issuedBy: formData.issuedBy,
      receivedByFloor: formData.receivedByFloor,
      purpose: formData.purpose,
      notes: formData.notes,
      approvalStatus: 'PENDING',
    };

    // Stock deduction occurs upon formal SIV Approval in InventoryView so Reject/Pending never corrupt balances
    onIssue(newSivRecord, selectedItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header matching Buyer & Order Modal */}
        <div className="px-6 py-4 bg-gradient-to-r from-blue-700 to-indigo-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <ArrowUpRight className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">
                Store Issue Voucher (SIV) - Material Issue
              </h3>
              <p className="text-xs text-blue-100">
                Issue raw material to Cutting, Sewing, or Finishing lines
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Select Material from Stock */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Select Raw Material to Issue *
            </label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              required
              className="w-full px-3 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
            >
              {items.map((itm) => (
                <option key={itm.id} value={itm.id}>
                  [{itm.category || 'FABRIC'}] {itm.sku} - {itm.fabricType} ({itm.color}) • Stock Available: {itm.quantityMeters.toLocaleString()} {itm.unit || 'Meters'} • Loc: {itm.warehouseLocation}
                </option>
              ))}
            </select>

            {selectedItem && (
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500 text-[11px] block">Current Available Balance</span>
                  <span className="font-mono font-bold text-blue-700 text-sm">
                    {selectedItem.quantityMeters.toLocaleString()} {currentUnit}
                  </span>
                  {selectedItem.category === 'FABRIC' && selectedItem.rollCount > 0 && (
                    <span className="text-[11px] text-slate-500 ml-2 font-mono">
                      ({selectedItem.rollCount} Rolls in {selectedItem.warehouseLocation})
                    </span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-slate-500 text-[11px] block">Unit Valuation</span>
                  <span className="font-mono font-semibold text-slate-800">
                    ${selectedItem.unitCost.toFixed(2)} / {currentUnit}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Row 1: SIV Number, Date, Requisition Slip # */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                SIV Voucher # *
              </label>
              <input
                type="text"
                value={formData.sivNumber}
                onChange={(e) => setFormData({ ...formData, sivNumber: e.target.value })}
                required
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Issue Date *
              </label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Floor Requisition Slip # *
              </label>
              <input
                type="text"
                value={formData.requisitionNumber}
                onChange={(e) => setFormData({ ...formData, requisitionNumber: e.target.value })}
                placeholder="REQ-CUT-2026-088"
                required
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
          </div>

          {/* Row 2: Live Destination Section & Line (Synced from Production & Quality Module) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Production Section / Department *{' '}
                <span className="text-[10px] font-medium text-emerald-600">(Live Synced)</span>
              </label>
              <select
                value={activeSection?.id || ''}
                onChange={(e) => handleSectionChange(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
              >
                {sections.length === 0 ? (
                  <option value="">No active sections configured in Production &amp; Quality</option>
                ) : (
                  sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      [{sec.sectionCode}] {sec.name} ({sec.unitName}
                      {sec.floor ? ` • ${sec.floor}` : ''})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Specific Production Line *{' '}
                <span className="text-[10px] font-medium text-slate-500">
                  ({linesForSection.length} line{linesForSection.length === 1 ? '' : 's'} in section)
                </span>
              </label>
              {linesForSection.length > 0 ? (
                <select
                  value={selectedLineId}
                  onChange={(e) => handleLineChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-medium text-slate-800"
                >
                  {linesForSection.map((line) => (
                    <option key={line.id} value={line.id}>
                      {line.name} [{line.lineCode}] — {line.unitName}
                      {line.lineChief ? ` (Chief: ${line.lineChief})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={formData.departmentDetail}
                  onChange={(e) => setFormData({ ...formData, departmentDetail: e.target.value })}
                  placeholder="Section general floor / enter specific table or line"
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-medium text-slate-800"
                />
              )}
            </div>
          </div>

          {/* Row 3: Target PO Number & Style Reference (Linked to Active Buyer Orders) */}
          <div className="space-y-2.5">
            {orders.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Link to Active Buyer Order
                </label>
                <select
                  value={
                    orders.find(
                      (o) =>
                        o.orderNumber === formData.poNumber && o.styleNumber === formData.styleNumber
                    )?.id || ''
                  }
                  onChange={(e) => {
                    const ord = orders.find((o) => o.id === e.target.value);
                    if (ord) {
                      setFormData((prev) => ({
                        ...prev,
                        poNumber: ord.orderNumber,
                        styleNumber: ord.styleNumber,
                        buyerName: ord.buyerName,
                      }));
                    }
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-blue-50/60 border border-blue-200 focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
                >
                  <option value="">-- Select Buyer Order (optional) --</option>
                  {activeOrders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.orderNumber} • {ord.styleNumber} ({ord.buyerName})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Buyer PO # Reference *
                </label>
                <input
                  type="text"
                  value={formData.poNumber}
                  onChange={(e) => setFormData({ ...formData, poNumber: e.target.value })}
                  placeholder="Enter or select Buyer PO #"
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Target Garment Style # *
                </label>
                <input
                  type="text"
                  value={formData.styleNumber}
                  onChange={(e) => setFormData({ ...formData, styleNumber: e.target.value })}
                  placeholder="Enter or select Style #"
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Row 4: Issue Quantity & Unit */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-950">
                Quantity to Issue ({currentUnit}) *
              </label>
              <span className="text-[11px] text-amber-800 font-mono">
                Max Allowed: {currentMaxAvailable.toLocaleString()} {currentUnit}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="number"
                step="any"
                max={currentMaxAvailable}
                value={formData.issuedQty}
                onChange={(e) => setFormData({ ...formData, issuedQty: parseFloat(e.target.value) || 0 })}
                required
                className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-white border border-amber-300 focus:ring-2 focus:ring-amber-500 font-mono font-bold text-slate-900"
              />
              <span className="px-3.5 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold text-xs">
                {currentUnit}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <span>
                Remaining Balance after issue:{' '}
                <strong className="text-slate-800 font-mono">
                  {Math.max(0, currentMaxAvailable - (Number(formData.issuedQty) || 0)).toLocaleString()} {currentUnit}
                </strong>
              </span>
              <span>
                Floor Value Issued:{' '}
                <strong className="text-emerald-700 font-mono">
                  ${((Number(formData.issuedQty) || 0) * (selectedItem?.unitCost || 0)).toFixed(2)}
                </strong>
              </span>
            </div>
          </div>

          {/* Row 5: Store Issuer & Floor Receiver */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Issued By (Store Officer) *
              </label>
              <input
                type="text"
                value={formData.issuedBy}
                onChange={(e) => setFormData({ ...formData, issuedBy: e.target.value })}
                required
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Received By (Floor Supervisor / In-Charge) *
              </label>
              <input
                type="text"
                value={formData.receivedByFloor}
                onChange={(e) => setFormData({ ...formData, receivedByFloor: e.target.value })}
                required
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Issue Purpose & Operation Notes
            </label>
            <textarea
              rows={2}
              value={formData.purpose}
              onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
              placeholder="e.g. Spreading lay #04, waistband attachment, or zipper fly insertion..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Footer Buttons matching Buyer & Order design */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm SIV Issue & Deduct Stock</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
