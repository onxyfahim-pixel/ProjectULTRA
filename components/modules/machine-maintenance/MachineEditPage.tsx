'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  Cpu,
  AlertCircle,
  Building2,
  DollarSign,
  ShieldCheck,
  Wrench,
  User,
} from 'lucide-react';
import {
  MachineMasterRecord,
  MachineCondition,
  MachineWarrantyStatus,
} from '@/lib/types/machine-maintenance';
import { trackEntityUpdate } from '@/lib/services/audit-trail-service';
import { useErpAuth } from '@/hooks/use-erp-auth';

interface MachineEditPageProps {
  machine: MachineMasterRecord;
  existingMachines: MachineMasterRecord[];
  onSave: (updated: MachineMasterRecord) => void;
  onBack: () => void;
}

const COMMON_MACHINE_TYPES = [
  'Single Needle Lockstitch',
  'Double Needle Lockstitch',
  'Overlock / Safety Stitch',
  'Interlock / Flatlock',
  'Button Hole',
  'Button Attach',
  'Bar Tack',
  'Feed Off The Arm',
  'Pattern Sewing & Template',
  'Blind Stitch',
  'Zigzag Machine',
  'Fabric Spreading & Cutting',
  'Band Knife Cutting Machine',
  'Heat Seal / Pressing',
  'Steam Boiler & Ironing Station',
  'Snap Button Attacher',
  'Thread Trimming Station',
  'Other Specialized Machinery',
];

export function MachineEditPage({
  machine,
  existingMachines,
  onSave,
  onBack,
}: MachineEditPageProps) {
  const { user } = useErpAuth();

  // Pre-filled state
  const [machineId, setMachineId] = useState(machine.machineId);
  const [machineName, setMachineName] = useState(machine.machineName);
  const [machineType, setMachineType] = useState(machine.machineType);
  const [brand, setBrand] = useState(machine.brand);
  const [model, setModel] = useState(machine.model);
  const [serialNumber, setSerialNumber] = useState(machine.serialNumber);
  const [unit, setUnit] = useState(machine.unit);
  const [floor, setFloor] = useState(machine.floor);
  const [section, setSection] = useState(machine.section);
  const [line, setLine] = useState(machine.line);
  const [purchaseDate, setPurchaseDate] = useState(machine.purchaseDate);
  const [supplier, setSupplier] = useState(machine.supplier);
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState(machine.warrantyExpiryDate);
  const [warrantyStatus, setWarrantyStatus] = useState<MachineWarrantyStatus>(machine.warrantyStatus);
  const [currentCondition, setCurrentCondition] = useState<MachineCondition>(machine.currentCondition);
  const [purchasePriceUSD, setPurchasePriceUSD] = useState<number | ''>(machine.purchasePriceUSD || 0);
  const [powerRating, setPowerRating] = useState(machine.powerRating || '');
  const [airPressureRequired, setAirPressureRequired] = useState(machine.airPressureRequired || '');
  const [oilType, setOilType] = useState(machine.oilType || '');
  const [assignedOperator, setAssignedOperator] = useState(machine.assignedOperator || '');
  const [notes, setNotes] = useState(machine.notes || '');

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Duplicate ID check (only if changed from original)
  const isDuplicateId =
    machineId.trim().toLowerCase() !== machine.machineId.trim().toLowerCase() &&
    existingMachines.some((m) => m.machineId.trim().toLowerCase() === machineId.trim().toLowerCase());

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!machineId.trim()) {
      errs.machineId = 'Machine ID is required.';
    } else if (isDuplicateId) {
      errs.machineId = `Machine ID "${machineId}" is already taken by another asset.`;
    }

    if (!machineName.trim()) {
      errs.machineName = 'Machine Name is required.';
    }

    if (!brand.trim()) {
      errs.brand = 'Brand is required.';
    }

    if (!model.trim()) {
      errs.model = 'Model is required.';
    }

    if (!serialNumber.trim()) {
      errs.serialNumber = 'Serial Number is required.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const updatedRecord: MachineMasterRecord = {
      ...machine,
      machineId: machineId.trim().toUpperCase(),
      machineName: machineName.trim(),
      machineType,
      brand: brand.trim(),
      model: model.trim(),
      serialNumber: serialNumber.trim(),
      unit,
      floor,
      section,
      line,
      purchaseDate,
      supplier: supplier.trim(),
      warrantyExpiryDate,
      warrantyStatus,
      currentCondition,
      purchasePriceUSD: purchasePriceUSD === '' ? 0 : Number(purchasePriceUSD),
      powerRating: powerRating.trim(),
      airPressureRequired: airPressureRequired.trim(),
      oilType: oilType.trim(),
      assignedOperator: assignedOperator.trim(),
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
      updatedBy: user?.name || 'Authorized Engineer',
    };

    // Track Audit Log Diff
    trackEntityUpdate({
      entity: 'MachineMaster',
      entityId: machine.id,
      entityCode: updatedRecord.machineId,
      moduleName: 'Machine Maintenance Management',
      oldRecord: machine,
      newRecord: updatedRecord,
      details: `Updated machine ${updatedRecord.machineId} (${updatedRecord.brand} ${updatedRecord.model}) specs/allocation.`,
      user: {
        id: user?.id,
        name: user?.name,
        role: user?.role,
      },
    });

    onSave(updatedRecord);
    onBack();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 animate-in fade-in duration-200">
      {/* Top Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                Asset Modification
              </span>
              <span className="text-xs font-mono text-slate-400 font-bold">{machine.machineId}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Edit Machine Specifications
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpdate}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      {/* Main Edit Form */}
      <form onSubmit={handleUpdate} className="space-y-6">
        {/* Section 1: Identification */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Machine Identity &amp; Condition
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Machine ID *</label>
              <input
                type="text"
                value={machineId}
                onChange={(e) => setMachineId(e.target.value.toUpperCase())}
                className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold text-xs text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/80 focus:outline-none focus:ring-2 ${
                  isDuplicateId ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
              {isDuplicateId && (
                <p className="text-[11px] text-rose-500 font-medium">Duplicate Machine ID already exists.</p>
              )}
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Machine Name *</label>
              <input
                type="text"
                value={machineName}
                onChange={(e) => setMachineName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Type</label>
              <select
                value={machineType}
                onChange={(e) => setMachineType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {COMMON_MACHINE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Serial Number</label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Current Condition</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['OPERATIONAL', 'UNDER_MAINTENANCE', 'BREAKDOWN', 'STANDBY'] as MachineCondition[]).map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setCurrentCondition(cond)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      currentCondition === cond
                        ? cond === 'OPERATIONAL'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : cond === 'BREAKDOWN'
                          ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cond.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Location */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Factory Floor Allocation
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Floor</label>
              <input
                type="text"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Section</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Line</label>
              <input
                type="text"
                value={line}
                onChange={(e) => setLine(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Commercial & Technical */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Commercial &amp; Technical Parameters
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Purchase Date</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Supplier</label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Warranty Expiry</label>
              <input
                type="date"
                value={warrantyExpiryDate}
                onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Warranty Status</label>
              <select
                value={warrantyStatus}
                onChange={(e) => setWarrantyStatus(e.target.value as MachineWarrantyStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="UNDER_WARRANTY">Under Warranty</option>
                <option value="EXPIRED">Expired</option>
                <option value="EXTENDED">Extended Support</option>
                <option value="NOT_APPLICABLE">Not Applicable</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Power Rating</label>
              <input
                type="text"
                value={powerRating}
                onChange={(e) => setPowerRating(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Air Pressure</label>
              <input
                type="text"
                value={airPressureRequired}
                onChange={(e) => setAirPressureRequired(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Oil Type</label>
              <input
                type="text"
                value={oilType}
                onChange={(e) => setOilType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Operator</label>
              <input
                type="text"
                value={assignedOperator}
                onChange={(e) => setAssignedOperator(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Update Machine Record</span>
          </button>
        </div>
      </form>
    </div>
  );
}
