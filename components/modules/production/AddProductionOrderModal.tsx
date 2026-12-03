'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, CheckCircle2, AlertTriangle, Building2, Layers, ShieldCheck, Target, Activity, Tag } from 'lucide-react';
import { ProductionOrder, LineStatus } from '@/lib/types/erp';
import { getProductionUnits, getProductionLines, getProductionSections, getProductionFloors } from '@/lib/db/production-management-store';
import { ProductionUnit, ProductionLine, ProductionSection, ProductionFloor } from '@/lib/types/production-management';
import { BuyerOrder } from '@/lib/types/modules';
import { getSectionTargetForOrder } from '@/lib/utils/section-target-utils';
import { filterActiveOrdersForEntry } from '@/lib/utils/order-lifecycle-utils';

interface AddProductionOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (order: NewProductionOrderData) => void;
  orderToEdit?: ProductionOrder | null;
}

export interface NewProductionOrderData {
  id?: string;
  orderNumber: string;
  buyer: string;
  styleName: string;
  styleNumber: string;
  unit: string;
  floor?: string;
  section: string;
  targetQuantity: number;
  completedQuantity: number;
  totalDefects: number;
  dhuRate: number;
  rftRate: number;
  efficiencyPercent: number;
  rejectQuantity: number;
  sewingLine: string;
  lineId: string;
  status: LineStatus;
  dueDate: string;
  recordDate?: string;
  createdAt?: string;
  operatorCount: number;
  supervisorName: string;
  remarks: string;
  smvTarget?: number;
  hourlyTarget?: number;
  shiftTarget?: number;
}

const BUYERS = [
  'Inditex (Zara)',
  'H&M Global',
  'Nike Apparel',
  'Tommy Hilfiger',
  'Uniqlo (Fast Retailing)',
  'Gap Inc.',
  'M&S (Marks & Spencer)',
  'Next PLC',
  'Adidas',
];

export function AddProductionOrderModal({
  isOpen,
  onClose,
  onSave,
  orderToEdit,
}: AddProductionOrderModalProps) {
  const [form, setForm] = useState<Partial<NewProductionOrderData>>({
    unit: 'Unit 01 (Dhaka Complex)',
    section: 'Sewing Floor',
    lineId: 'L-01',
    status: 'RUNNING',
    targetQuantity: 10000,
    completedQuantity: 0,
    totalDefects: 50,
    dhuRate: 1.1,
    rftRate: 98.5,
    efficiencyPercent: 82,
    rejectQuantity: 0,
    operatorCount: 45,
    dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString().split('T')[0],
  });
  const [error, setError] = useState('');
  const [managedUnits, setManagedUnits] = useState<ProductionUnit[]>([]);
  const [managedFloors, setManagedFloors] = useState<ProductionFloor[]>([]);
  const [managedSections, setManagedSections] = useState<ProductionSection[]>([]);
  const [managedLines, setManagedLines] = useState<ProductionLine[]>([]);

  useEffect(() => {
    const load = () => {
      setManagedUnits(getProductionUnits());
      setManagedFloors(getProductionFloors());
      setManagedSections(getProductionSections());
      setManagedLines(getProductionLines());
    };
    load();
    window.addEventListener('erp_production_management_updated', load);
    window.addEventListener('erp_production_floors_updated', load);
    return () => {
      window.removeEventListener('erp_production_management_updated', load);
      window.removeEventListener('erp_production_floors_updated', load);
    };
  }, []);

  useEffect(() => {
    if (orderToEdit) {
      setForm({
        id: orderToEdit.id,
        orderNumber: orderToEdit.orderNumber,
        buyer: orderToEdit.buyer,
        styleName: orderToEdit.styleName,
        styleNumber: orderToEdit.styleNumber || '',
        unit: orderToEdit.unit || 'Unit 01 (Dhaka Complex)',
        floor: orderToEdit.floor || 'Floor 2 (Sewing Lines)',
        section: orderToEdit.section || 'Sewing Floor',
        sewingLine: orderToEdit.sewingLine || orderToEdit.lineId || 'Line 01',
        lineId: orderToEdit.lineId || 'Line 01',
        targetQuantity: orderToEdit.targetQuantity,
        completedQuantity: orderToEdit.completedQuantity || 0,
        totalDefects: orderToEdit.totalDefects ?? Math.round(orderToEdit.completedQuantity * ((orderToEdit.dhuRate || orderToEdit.defectRate || 1.2) / 100)),
        dhuRate: orderToEdit.dhuRate ?? orderToEdit.defectRate ?? 1.2,
        rftRate: orderToEdit.rftRate ?? 98.2,
        efficiencyPercent: orderToEdit.efficiencyPercent ?? 82,
        rejectQuantity: orderToEdit.rejectQuantity ?? 0,
        status: orderToEdit.status,
        dueDate: orderToEdit.dueDate ? orderToEdit.dueDate.split('T')[0] : '',
        recordDate: orderToEdit.recordDate || (orderToEdit.createdAt ? orderToEdit.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
        createdAt: orderToEdit.createdAt || new Date().toISOString(),
        operatorCount: orderToEdit.operatorCount || 45,
        supervisorName: orderToEdit.supervisorName || '',
        remarks: orderToEdit.remarks || '',
      });
    } else {
      const defaultUnit = managedUnits[0]?.name || 'Unit 01 (Dhaka Complex)';
      const defaultSec = managedSections[0]?.name || 'Sewing Floor';
      const defaultLine = managedLines[0];
      const defaultFloor = defaultLine?.floor || managedFloors[0]?.name || 'Floor 2 (Sewing Lines)';
      setForm({
        unit: defaultUnit,
        floor: defaultFloor,
        section: defaultSec,
        lineId: defaultLine?.lineCode || 'Line 01',
        sewingLine: defaultLine?.name || 'Sewing Line 01 (Knit Tops)',
        supervisorName: defaultLine?.lineChief || 'Kabir Hossain',
        operatorCount: defaultLine?.operatorCount || 48,
        status: 'RUNNING',
        targetQuantity: 10000,
        completedQuantity: 0,
        totalDefects: 50,
        dhuRate: 1.1,
        rftRate: 98.5,
        efficiencyPercent: 82,
        rejectQuantity: 0,
        recordDate: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString(),
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString().split('T')[0],
      });
    }
  }, [orderToEdit, isOpen, managedUnits.length, managedSections.length, managedLines.length]);

  const set = (field: keyof NewProductionOrderData, value: any) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  // Available Buyer Orders (strictly from live Order module, excludes Final-Audit-Passed / Shipped POs)
  const [availableBuyerOrders, setAvailableBuyerOrders] = useState<BuyerOrder[]>(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      try {
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            return filterActiveOrdersForEntry(parsed, {
              keepPoNumber: orderToEdit?.orderNumber,
            });
          }
        }
      } catch {}
    }
    return [];
  });

  // Keep live orders updated immediately across modules (including when Final Inspection passes)
  useEffect(() => {
    const handleSync = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setAvailableBuyerOrders([]);
          return;
        }
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setAvailableBuyerOrders(
              filterActiveOrdersForEntry(parsed, {
                keepPoNumber: orderToEdit?.orderNumber,
              })
            );
            return;
          }
        }
        setAvailableBuyerOrders([]);
      } catch {
        setAvailableBuyerOrders([]);
      }
    };
    handleSync();
    window.addEventListener('erp_buyer_orders_updated', handleSync);
    window.addEventListener('erp_inspections_updated', handleSync);
    window.addEventListener('erp_inspection_records_updated', handleSync);
    window.addEventListener('erp_system_reset_blank', handleSync);
    return () => {
      window.removeEventListener('erp_buyer_orders_updated', handleSync);
      window.removeEventListener('erp_inspections_updated', handleSync);
      window.removeEventListener('erp_inspection_records_updated', handleSync);
      window.removeEventListener('erp_system_reset_blank', handleSync);
    };
  }, [orderToEdit?.orderNumber, isOpen]);

  const availableUnits = useMemo(() => {
    return managedUnits.filter((u) => u.status === 'ACTIVE' || !u.status);
  }, [managedUnits]);

  // Connected Sections filtered strictly by current unit from Management Tab
  const availableSections = useMemo(() => {
    const selectedUnitObj = managedUnits.find((u) => u.name === form.unit || u.id === form.unit);
    const matching = managedSections.filter((s) => {
      if (!selectedUnitObj || s.unitId === 'ALL') return true;
      return s.unitId === selectedUnitObj.id || s.unitName === selectedUnitObj.name;
    });

    const lineSectionsInUnit = new Set(
      managedLines
        .filter((l) => !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name)
        .map((l) => l.sectionName)
    );

    const merged = matching.map((s) => s.name);
    lineSectionsInUnit.forEach((sec) => {
      if (sec && !merged.includes(sec)) merged.push(sec);
    });

    return merged.length > 0 ? merged : managedSections.map((s) => s.name);
  }, [managedUnits, managedSections, managedLines, form.unit]);

  // Connected Floors filtered by current unit
  const availableFloors = useMemo(() => {
    const selectedUnitObj = managedUnits.find((u) => u.name === form.unit || u.id === form.unit);
    if (!selectedUnitObj) return managedFloors.length > 0 ? managedFloors : getProductionFloors();
    const matching = managedFloors.filter((f) => f.unitId === selectedUnitObj.id || f.unitName === selectedUnitObj.name);
    return matching.length > 0 ? matching : managedFloors;
  }, [managedFloors, form.unit, managedUnits]);

  // Connected Lines filtered strictly by current unit AND section from Management Tab
  const availableLines = useMemo(() => {
    const selectedUnitObj = managedUnits.find((u) => u.name === form.unit || u.id === form.unit);
    const matching = managedLines.filter((l) => {
      const matchUnit = !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name;
      const matchSec = !form.section || l.sectionName === form.section;
      return matchUnit && matchSec;
    });

    if (matching.length > 0) return matching;

    return managedLines.filter(
      (l) => !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name
    );
  }, [managedUnits, managedLines, form.unit, form.section]);

  const handleUnitSelect = (unitName: string) => {
    setForm((prev) => {
      const next = { ...prev, unit: unitName };
      const selectedUnitObj = managedUnits.find((u) => u.name === unitName || u.id === unitName);
      const unitSecs = managedSections.filter(
        (s) => !selectedUnitObj || s.unitId === 'ALL' || s.unitId === selectedUnitObj.id || s.unitName === selectedUnitObj.name
      );
      const hasCurrentSec = unitSecs.some((s) => s.name === next.section);
      const chosenSec = hasCurrentSec ? next.section : (unitSecs[0]?.name || next.section || 'Sewing Section');
      next.section = chosenSec;

      const unitFls = managedFloors.filter(
        (f) => !selectedUnitObj || f.unitId === selectedUnitObj.id || f.unitName === selectedUnitObj.name
      );
      if (unitFls.length > 0 && !unitFls.some((f) => f.name === next.floor)) {
        next.floor = unitFls[0].name;
      }

      const matchedLines = managedLines.filter((l) => {
        if (!selectedUnitObj) return true;
        const matchUnit = l.unitName === unitName || l.unitId === selectedUnitObj.id;
        const matchSec = l.sectionName === chosenSec;
        return matchUnit && matchSec;
      });
      const firstLine = matchedLines[0] || managedLines.find((l) => !selectedUnitObj || l.unitName === unitName || l.unitId === selectedUnitObj.id);
      if (firstLine) {
        next.lineId = firstLine.lineCode;
        next.sewingLine = firstLine.name;
        if (firstLine.floor) next.floor = firstLine.floor;
        if (firstLine.lineChief) next.supervisorName = firstLine.lineChief;
        if (firstLine.operatorCount) next.operatorCount = firstLine.operatorCount;
      }
      return next;
    });
  };

  const handleSectionSelect = (secName: string) => {
    setForm((prev) => {
      const next = { ...prev, section: secName };
      const selectedUnitObj = managedUnits.find((u) => u.name === prev.unit || u.id === prev.unit);
      const matched = managedLines.filter((l) => {
        const matchUnit = !selectedUnitObj || l.unitName === selectedUnitObj.name || l.unitId === selectedUnitObj.id;
        const matchSec = l.sectionName === secName;
        return matchUnit && matchSec;
      });
      const firstLine = matched[0] || managedLines.find((l) => l.sectionName === secName) || managedLines[0];
      if (firstLine) {
        next.lineId = firstLine.lineCode;
        next.sewingLine = firstLine.name;
        if (firstLine.floor) next.floor = firstLine.floor;
        if (firstLine.lineChief) next.supervisorName = firstLine.lineChief;
        if (firstLine.operatorCount) next.operatorCount = firstLine.operatorCount;
        if (firstLine.unitName) next.unit = firstLine.unitName;
      }
      return next;
    });
  };

  const handleLineSelect = (selLineCodeOrName: string) => {
    const found = managedLines.find(
      (l) => l.lineCode === selLineCodeOrName || l.id === selLineCodeOrName || l.name === selLineCodeOrName
    );
    if (found) {
      setForm((prev) => ({
        ...prev,
        lineId: found.lineCode,
        sewingLine: found.name,
        section: found.sectionName || prev.section,
        unit: found.unitName || prev.unit,
        floor: found.floor || prev.floor,
        supervisorName: found.lineChief || prev.supervisorName,
        operatorCount: found.operatorCount || prev.operatorCount,
      }));
    } else {
      set('lineId', selLineCodeOrName);
    }
  };

  const handleSave = () => {
    if (!form.orderNumber?.trim()) {
      setError('Order / Work Order Number is required.');
      return;
    }
    if (!form.buyer?.trim()) {
      setError('Buyer name is required.');
      return;
    }
    if (!form.styleName?.trim()) {
      setError('Style name is required.');
      return;
    }
    if (!form.targetQuantity || form.targetQuantity <= 0) {
      setError('Target quantity must be greater than 0.');
      return;
    }
    if (!form.dueDate) {
      setError('Due date / ship date is required.');
      return;
    }

    const matchedLine = managedLines.find(
      (l) => l.lineCode === form.lineId || l.id === form.lineId || l.name === form.sewingLine
    );

    onSave({
      id: form.id,
      orderNumber: form.orderNumber.trim(),
      buyer: form.buyer.trim(),
      styleName: form.styleName.trim(),
      styleNumber: form.styleNumber?.trim() || `STY-${Math.floor(1000 + Math.random() * 9000)}`,
      unit: form.unit || matchedLine?.unitName || 'Unit 01 (Dhaka Complex)',
      floor: form.floor || matchedLine?.floor || 'Floor 2 (Sewing Lines)',
      section: form.section || matchedLine?.sectionName || 'Sewing Floor',
      targetQuantity: Number(form.targetQuantity) || 10000,
      completedQuantity: Number(form.completedQuantity) || 0,
      totalDefects: Number(form.totalDefects) || 0,
      dhuRate: Number(form.dhuRate) || 1.2,
      rftRate: Number(form.rftRate) || 98.0,
      efficiencyPercent: Number(form.efficiencyPercent) || 82,
      rejectQuantity: Number(form.rejectQuantity) || 0,
      sewingLine: form.sewingLine || matchedLine?.name || form.lineId || 'Line 01',
      lineId: form.lineId || matchedLine?.lineCode || 'Line 01',
      status: (form.status as LineStatus) || 'RUNNING',
      dueDate: form.dueDate,
      recordDate: form.recordDate || new Date().toISOString().split('T')[0],
      createdAt: form.createdAt || new Date().toISOString(),
      operatorCount: Number(form.operatorCount) || matchedLine?.operatorCount || 45,
      supervisorName: form.supervisorName?.trim() || matchedLine?.lineChief || 'Floor Supervisor',
      remarks: form.remarks?.trim() || '',
      smvTarget: form.smvTarget,
      hourlyTarget: form.hourlyTarget,
      shiftTarget: form.shiftTarget,
    });

    onClose();
    setError('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-slate-200">
        {/* Header styled cleanly like Buyer & Order */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-200">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {orderToEdit ? `Edit Record: ${orderToEdit.orderNumber}` : 'New Production & Quality Record'}
              </h2>
              <p className="text-xs text-slate-500">
                Record Unit, Section, Buyer, Style, Target, Production, Defects, DHU, RFT, Efficiency & Rejects
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Facility & Location (Unit, Floor, Section & Line) */}
          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              1. Manufacturing Facility &amp; Location Hierarchy
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit (Facility) *
                </label>
                <select
                  value={form.unit || ''}
                  onChange={(e) => handleUnitSelect(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  {availableUnits.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name} ({u.unitCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Plant Floor Level
                </label>
                <select
                  value={form.floor || ''}
                  onChange={(e) => set('floor', e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  {availableFloors.map((fl) => (
                    <option key={fl.id || fl.name} value={fl.name}>
                      {fl.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Section *
                </label>
                <select
                  value={form.section || 'Sewing Floor'}
                  onChange={(e) => handleSectionSelect(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer font-medium"
                >
                  {availableSections.map((secName) => (
                    <option key={secName} value={secName}>
                      {secName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Line / Station *
                </label>
                <select
                  value={form.lineId || 'Line 01'}
                  onChange={(e) => handleLineSelect(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer font-medium"
                >
                  {availableLines.map((l) => (
                    <option key={l.id || l.lineCode} value={l.lineCode}>
                      [{l.lineCode}] {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Order, Buyer & Style */}
          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-600" />
                2. Order Identity, Buyer &amp; Style
              </span>
              <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full font-semibold">
                Buyer &amp; Order Sync
              </span>
            </div>

            {/* Select from Buyer & Order module */}
            <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-200 space-y-1">
              <label className="block text-xs font-bold text-blue-950 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-blue-600" />
                Select from Buyer &amp; Order Module (Auto-Fills Order, Style &amp; Target):
              </label>
              <select
                value={form.orderNumber || ''}
                onChange={(e) => {
                  const chosen = availableBuyerOrders.find((bo) => bo.orderNumber === e.target.value);
                  if (chosen) {
                    const secTarget = getSectionTargetForOrder(chosen, form.section || 'Sewing Floor');
                    const chosenHourly = chosen.hourlyTarget && chosen.hourlyTarget > 0 ? chosen.hourlyTarget : secTarget.hourlyTarget;
                    setForm((prev) => ({
                      ...prev,
                      orderNumber: chosen.orderNumber,
                      buyer: chosen.buyerName,
                      styleName: chosen.styleDescription,
                      styleNumber: chosen.styleNumber,
                      targetQuantity: chosen.orderQuantity,
                      dueDate: chosen.shipDate ? chosen.shipDate.split('T')[0] : prev.dueDate,
                      smvTarget: secTarget.smv,
                      hourlyTarget: chosenHourly,
                      shiftTarget: chosenHourly * 8,
                    }));
                  } else {
                    set('orderNumber', e.target.value);
                  }
                }}
                className="w-full border border-blue-300 rounded-lg px-3 py-1.5 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold cursor-pointer shadow-xs"
              >
                <option value="">-- Choose Order / PO from Buyer &amp; Order Module --</option>
                {availableBuyerOrders.length === 0 ? (
                  <option value="" disabled>
                    ⚠️ No PO orders found in Order Module
                  </option>
                ) : (
                  availableBuyerOrders.map((bo) => (
                    <option key={bo.id} value={bo.orderNumber}>
                      [{bo.orderNumber}] {bo.buyerName} • {bo.styleNumber} ({bo.styleDescription}) — {bo.orderQuantity.toLocaleString()} pcs
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Order / PO Number *
                </label>
                <input
                  value={form.orderNumber || ''}
                  onChange={(e) => set('orderNumber', e.target.value)}
                  placeholder="e.g. PO-HM-2026-14"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Buyer Name *
                </label>
                <input
                  list="buyer-options"
                  value={form.buyer || ''}
                  onChange={(e) => set('buyer', e.target.value)}
                  placeholder="e.g. H&M Global, Inditex"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <datalist id="buyer-options">
                  {BUYERS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Style Number *
                </label>
                <input
                  value={form.styleNumber || ''}
                  onChange={(e) => set('styleNumber', e.target.value)}
                  placeholder="e.g. STY-HM-2026-01"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold text-blue-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Style Name & Description *
              </label>
              <input
                value={form.styleName || ''}
                onChange={(e) => set('styleName', e.target.value)}
                placeholder="e.g. Essential Organic Tee Crew Neck"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Section 3: Target, Production & Quality Metrics */}
          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              3. Target, Total Production, Defects, DHU, RFT, Efficiency & Reject
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target (pcs) *
                </label>
                <input
                  type="number"
                  value={form.targetQuantity || ''}
                  onChange={(e) => set('targetQuantity', parseInt(e.target.value) || 0)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Production (pcs) *
                </label>
                <input
                  type="number"
                  value={form.completedQuantity !== undefined ? form.completedQuantity : ''}
                  onChange={(e) => set('completedQuantity', parseInt(e.target.value) || 0)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-blue-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Defects (count) *
                </label>
                <input
                  type="number"
                  value={form.totalDefects !== undefined ? form.totalDefects : ''}
                  onChange={(e) => {
                    const def = parseInt(e.target.value) || 0;
                    set('totalDefects', def);
                    // auto calculate DHU if total production > 0
                    if (form.completedQuantity && form.completedQuantity > 0) {
                      set('dhuRate', Number(((def / form.completedQuantity) * 100).toFixed(2)));
                    }
                  }}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-amber-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  DHU Rate (%) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.dhuRate !== undefined ? form.dhuRate : ''}
                  onChange={(e) => set('dhuRate', parseFloat(e.target.value) || 0)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RFT (Right First Time %) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.rftRate !== undefined ? form.rftRate : ''}
                  onChange={(e) => set('rftRate', parseFloat(e.target.value) || 0)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-emerald-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Efficiency (%) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.efficiencyPercent !== undefined ? form.efficiencyPercent : ''}
                  onChange={(e) => set('efficiencyPercent', parseFloat(e.target.value) || 0)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reject (Garment Scrap pcs) *
                </label>
                <input
                  type="number"
                  value={form.rejectQuantity !== undefined ? form.rejectQuantity : ''}
                  onChange={(e) => set('rejectQuantity', parseInt(e.target.value) || 0)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-rose-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Order Status *
                </label>
                <select
                  value={form.status || 'RUNNING'}
                  onChange={(e) => set('status', e.target.value as LineStatus)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="RUNNING">Running</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PAUSED">Paused / Hold</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 4: Operations & Scheduling */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ship / Due Date *
              </label>
              <input
                type="date"
                value={form.dueDate || ''}
                onChange={(e) => set('dueDate', e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Operator Count
              </label>
              <input
                type="number"
                value={form.operatorCount || ''}
                onChange={(e) => set('operatorCount', parseInt(e.target.value) || 0)}
                placeholder="e.g. 45"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Line Supervisor
              </label>
              <input
                value={form.supervisorName || ''}
                onChange={(e) => set('supervisorName', e.target.value)}
                placeholder="e.g. Kabir Hossain"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks & Technical Quality Notes
            </label>
            <textarea
              value={form.remarks || ''}
              onChange={(e) => set('remarks', e.target.value)}
              rows={2}
              placeholder="e.g. Needle breakage logs verified, shade tolerance delta E < 0.5"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 bg-white resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Footer styled cleanly like Buyer & Order */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50 sticky bottom-0 z-10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{orderToEdit ? 'Save Changes' : 'Create Record'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
