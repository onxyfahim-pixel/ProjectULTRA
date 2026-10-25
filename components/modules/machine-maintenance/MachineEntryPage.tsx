'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  PlusCircle,
  Cpu,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Building2,
  DollarSign,
  ShieldCheck,
  Wrench,
  Gauge,
  User,
} from 'lucide-react';
import {
  MachineMasterRecord,
  MachineCondition,
  MachineWarrantyStatus,
} from '@/lib/types/machine-maintenance';
import { trackEntityCreate } from '@/lib/services/audit-trail-service';
import { useErpAuth } from '@/hooks/use-erp-auth';

interface MachineEntryPageProps {
  existingMachines: MachineMasterRecord[];
  onSave: (machine: MachineMasterRecord) => void;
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

const COMMON_BRANDS = [
  'Juki',
  'Brother',
  'Pegasus',
  'Yamato',
  'Kansai Special',
  'Siruba',
  'Jack',
  'Eastman',
  'Hashima',
  'Duerkopp Adler',
  'Pfaff',
  'Sunstar',
];

export function MachineEntryPage({
  existingMachines,
  onSave,
  onBack,
}: MachineEntryPageProps) {
  const { user } = useErpAuth();

  // Form State
  const [machineId, setMachineId] = useState('');
  const [machineName, setMachineName] = useState('');
  const [machineType, setMachineType] = useState('Single Needle Lockstitch');
  const [brand, setBrand] = useState('Juki');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [unit, setUnit] = useState('Unit 1');
  const [floor, setFloor] = useState('Floor 2');
  const [section, setSection] = useState('Sewing Floor');
  const [line, setLine] = useState('Line 01');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [supplier, setSupplier] = useState('');
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState(
    new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [warrantyStatus, setWarrantyStatus] = useState<MachineWarrantyStatus>('UNDER_WARRANTY');
  const [currentCondition, setCurrentCondition] = useState<MachineCondition>('OPERATIONAL');
  const [purchasePriceUSD, setPurchasePriceUSD] = useState<number | ''>(1200);
  const [powerRating, setPowerRating] = useState('220V 550W Servo Drive');
  const [airPressureRequired, setAirPressureRequired] = useState('0.5 MPa');
  const [oilType, setOilType] = useState('Juki Defrix Oil No. 1 (ISO VG 10)');
  const [assignedOperator, setAssignedOperator] = useState('');
  const [notes, setNotes] = useState('');

  // Error & Validation
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Live duplicate validation for Machine ID
  const isDuplicateId = existingMachines.some(
    (m) => m.machineId.trim().toLowerCase() === machineId.trim().toLowerCase()
  );

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!machineId.trim()) {
      errs.machineId = 'Machine ID is required.';
    } else if (isDuplicateId) {
      errs.machineId = `Machine ID "${machineId}" is already taken in the master database.`;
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

    if (!purchaseDate) {
      errs.purchaseDate = 'Purchase date is required.';
    }

    if (!supplier.trim()) {
      errs.supplier = 'Supplier name is required.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const buildMachineRecord = (): MachineMasterRecord => {
    const nowISO = new Date().toISOString();
    return {
      id: `mc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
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
      status: 'ACTIVE',
      createdAt: nowISO,
      updatedAt: nowISO,
      createdBy: user?.name || 'Authorized Engineer',
    };
  };

  const handleSaveOnly = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const newMachine = buildMachineRecord();

    // Track Audit Log
    trackEntityCreate({
      entity: 'MachineMaster',
      entityId: newMachine.id,
      entityCode: newMachine.machineId,
      moduleName: 'Machine Maintenance Management',
      details: `Added new machine asset ${newMachine.machineId} (${newMachine.brand} ${newMachine.model}) at ${newMachine.unit} / ${newMachine.line}.`,
      recordData: newMachine,
      user: {
        name: user?.name,
        role: user?.role,
        id: user?.id,
      },
    });

    onSave(newMachine);
    onBack();
  };

  const handleSaveAndAddAnother = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const newMachine = buildMachineRecord();

    // Track Audit Log
    trackEntityCreate({
      entity: 'MachineMaster',
      entityId: newMachine.id,
      entityCode: newMachine.machineId,
      moduleName: 'Machine Maintenance Management',
      details: `Added new machine asset ${newMachine.machineId} (${newMachine.brand} ${newMachine.model}) at ${newMachine.unit} / ${newMachine.line}.`,
      recordData: newMachine,
      user: {
        name: user?.name,
        role: user?.role,
        id: user?.id,
      },
    });

    onSave(newMachine);

    // Reset for next
    setMachineId('');
    setModel('');
    setSerialNumber('');
    setAssignedOperator('');
    setNotes('');
    setSaveSuccessMsg(`Saved machine "${newMachine.machineId}" successfully! Ready for next asset.`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 animate-in fade-in duration-200">
      {/* Top Navigation Bar */}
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
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                Asset Registration
              </span>
              <span className="text-xs text-slate-400">Step 1 of 1</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Add Machine to Master Database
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
            onClick={handleSaveAndAddAnother}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 text-blue-600" />
            <span>Save &amp; Add Another</span>
          </button>
          <button
            type="button"
            onClick={handleSaveOnly}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Machine</span>
          </button>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Main Entry Form */}
      <form onSubmit={handleSaveOnly} className="space-y-6">
        {/* Section 1: Machine Identity */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              1
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Machine Identity &amp; Classification
              </h2>
              <p className="text-xs text-slate-400">Core identification, model number, and serial code</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Unique Machine ID */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Unique Machine ID *</span>
                <span className="text-[10px] text-blue-600 font-mono">e.g. MC-SEW-0105</span>
              </label>
              <input
                type="text"
                placeholder="MC-SEW-XXXX"
                value={machineId}
                onChange={(e) => {
                  setMachineId(e.target.value.toUpperCase());
                  if (errors.machineId) setErrors((prev) => ({ ...prev, machineId: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 font-mono font-bold text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  errors.machineId || isDuplicateId
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
              {(errors.machineId || isDuplicateId) && (
                <p className="text-[11px] text-rose-500 font-medium flex items-center gap-1 mt-0.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.machineId || `Machine ID "${machineId}" is already registered.`}</span>
                </p>
              )}
            </div>

            {/* Machine Name */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Machine Descriptive Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Single Needle Direct Drive Lockstitch with Auto Thread Trimmer"
                value={machineName}
                onChange={(e) => {
                  setMachineName(e.target.value);
                  if (errors.machineName) setErrors((prev) => ({ ...prev, machineName: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  errors.machineName
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
              {errors.machineName && (
                <p className="text-[11px] text-rose-500 font-medium mt-0.5">{errors.machineName}</p>
              )}
            </div>

            {/* Machine Type */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Machine Type / Category *
              </label>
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

            {/* Brand */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Brand / Manufacturer *
              </label>
              <input
                type="text"
                list="brand-list"
                placeholder="e.g. Juki, Brother, Jack"
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  if (errors.brand) setErrors((prev) => ({ ...prev, brand: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  errors.brand
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
              <datalist id="brand-list">
                {COMMON_BRANDS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            {/* Model */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Model Number *
              </label>
              <input
                type="text"
                placeholder="e.g. DDL-9000C-FMS"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  if (errors.model) setErrors((prev) => ({ ...prev, model: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  errors.model
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
            </div>

            {/* Serial Number */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Serial Number *
              </label>
              <input
                type="text"
                placeholder="e.g. JK-2024-88492"
                value={serialNumber}
                onChange={(e) => {
                  setSerialNumber(e.target.value);
                  if (errors.serialNumber) setErrors((prev) => ({ ...prev, serialNumber: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  errors.serialNumber
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
            </div>

            {/* Initial Condition */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Current Machine Condition *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['OPERATIONAL', 'UNDER_MAINTENANCE', 'BREAKDOWN', 'STANDBY'] as MachineCondition[]).map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setCurrentCondition(cond)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      currentCondition === cond
                        ? cond === 'OPERATIONAL'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                          : cond === 'BREAKDOWN'
                          ? 'border-rose-500 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                          : 'border-amber-500 bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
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

        {/* Section 2: Factory Location Assignment */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
              2
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Factory Location &amp; Floor Line Assignment
              </h2>
              <p className="text-xs text-slate-400">Unit, floor, manufacturing section, and line allocation</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Unit */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Factory Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Unit 1">Unit 1 (Main Complex)</option>
                <option value="Unit 2">Unit 2 (Knitwear Wing)</option>
                <option value="Unit 3">Unit 3 (Woven & Outerwear)</option>
                <option value="Washing Plant">Industrial Washing Plant</option>
                <option value="Central Cutting">Central Cutting Division</option>
              </select>
            </div>

            {/* Floor */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Floor Level</label>
              <select
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Ground Floor">Ground Floor</option>
                <option value="Floor 1">1st Floor</option>
                <option value="Floor 2">2nd Floor</option>
                <option value="Floor 3">3rd Floor</option>
                <option value="Floor 4">4th Floor</option>
              </select>
            </div>

            {/* Section */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Operational Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Sewing Floor">Sewing Floor</option>
                <option value="Cutting Section">Cutting Section</option>
                <option value="Finishing Section">Finishing Section</option>
                <option value="Sample Room">Sample Room</option>
                <option value="Maintenance Workshop">Maintenance Workshop</option>
                <option value="Embroidery & Print">Embroidery &amp; Print</option>
              </select>
            </div>

            {/* Line */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Production Line</label>
              <select
                value={line}
                onChange={(e) => setLine(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {Array.from({ length: 16 }).map((_, i) => {
                  const lineStr = `Line ${String(i + 1).padStart(2, '0')}`;
                  return (
                    <option key={lineStr} value={lineStr}>
                      {lineStr}
                    </option>
                  );
                })}
                <option value="Cutting Table 01">Cutting Table 01</option>
                <option value="Cutting Table 02">Cutting Table 02</option>
                <option value="Finishing Line 01">Finishing Line 01</option>
                <option value="Finishing Line 02">Finishing Line 02</option>
                <option value="Standby Pool">Standby Floor Pool</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Commercial & Warranty Records */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              3
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Procurement, Supplier &amp; Warranty
              </h2>
              <p className="text-xs text-slate-400">Purchase date, vendor agreements, and warranty tracking</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Purchase Date */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Purchase Date *</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Supplier */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Machinery Supplier *</label>
              <input
                type="text"
                placeholder="e.g. Juki Machinery Singapore / TexMech"
                value={supplier}
                onChange={(e) => {
                  setSupplier(e.target.value);
                  if (errors.supplier) setErrors((prev) => ({ ...prev, supplier: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  errors.supplier
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'
                }`}
              />
            </div>

            {/* Warranty Expiration */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Warranty Expiry Date</label>
              <input
                type="date"
                value={warrantyExpiryDate}
                onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Warranty Status */}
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

            {/* Purchase Price (USD) */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Purchase Cost (USD)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                <input
                  type="number"
                  placeholder="1450"
                  value={purchasePriceUSD}
                  onChange={(e) => setPurchasePriceUSD(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Power Rating */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Power Rating</label>
              <input
                type="text"
                placeholder="220V 550W Direct Drive Servo"
                value={powerRating}
                onChange={(e) => setPowerRating(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Air Pressure */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Pneumatic Air Pressure</label>
              <input
                type="text"
                placeholder="0.5 MPa (5 bar)"
                value={airPressureRequired}
                onChange={(e) => setAirPressureRequired(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Oil Type */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Recommended Oil Lubricant</label>
              <input
                type="text"
                placeholder="Juki Defrix Oil No. 1 / ISO VG 10"
                value={oilType}
                onChange={(e) => setOilType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Operational Personnel & Notes */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              4
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Assigned Operator &amp; Technical Notes
              </h2>
              <p className="text-xs text-slate-400">Floor operator mapping and special maintenance precautions</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Assigned Operator / Incharge
              </label>
              <input
                type="text"
                placeholder="e.g. Fatema Begum (OP-104)"
                value={assignedOperator}
                onChange={(e) => setAssignedOperator(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Technical Notes &amp; Special Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Equipped with automatic thread trimmer and touch stitch dial."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Form Actions Footer */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveAndAddAnother}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 text-blue-600" />
            <span>Save &amp; Add Another</span>
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Machine Asset</span>
          </button>
        </div>
      </form>
    </div>
  );
}
