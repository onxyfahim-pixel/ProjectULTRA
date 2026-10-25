'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Wrench,
  Clock,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  BreakdownRepairRecord,
  SparePartUsed,
  RepairStatus,
} from '@/lib/types/machine-maintenance';
import { trackEntityUpdate } from '@/lib/services/audit-trail-service';
import { useErpAuth } from '@/hooks/use-erp-auth';

interface BreakdownEditPageProps {
  record: BreakdownRepairRecord;
  onSave: (updated: BreakdownRepairRecord) => void;
  onBack: () => void;
}

export function BreakdownEditPage({
  record,
  onSave,
  onBack,
}: BreakdownEditPageProps) {
  const { user } = useErpAuth();

  const [faultDescription, setFaultDescription] = useState(record.faultDescription);
  const [rootCause, setRootCause] = useState(record.rootCause || '');
  const [repairAction, setRepairAction] = useState(record.repairAction || '');
  const [downtimeStart, setDowntimeStart] = useState(record.downtimeStart.slice(0, 16));
  const [downtimeEnd, setDowntimeEnd] = useState(
    record.downtimeEnd ? record.downtimeEnd.slice(0, 16) : new Date().toISOString().slice(0, 16)
  );
  const [assignedMechanic, setAssignedMechanic] = useState(record.assignedMechanic);
  const [mechanicPhone, setMechanicPhone] = useState(record.mechanicPhone || '');
  const [repairStatus, setRepairStatus] = useState<RepairStatus>(record.repairStatus);
  const [laborCostUSD, setLaborCostUSD] = useState<number | ''>(record.laborCostUSD || 10);
  const [verifiedBy, setVerifiedBy] = useState(record.verifiedBy || 'Engr. Kamal Hossain (Maintenance Head)');
  const [verificationNotes, setVerificationNotes] = useState(record.verificationNotes || '');

  // Spare Parts Dynamic List
  const [spareParts, setSpareParts] = useState<SparePartUsed[]>(
    record.sparePartsUsed ? [...record.sparePartsUsed] : []
  );

  // New spare part input row
  const [newPartName, setNewPartName] = useState('');
  const [newPartNumber, setNewPartNumber] = useState('');
  const [newPartQty, setNewPartQty] = useState<number | ''>(1);
  const [newPartUnitCost, setNewPartUnitCost] = useState<number | ''>(5);

  const handleAddSparePart = () => {
    if (!newPartName.trim()) return;
    const qty = newPartQty === '' ? 1 : Number(newPartQty);
    const cost = newPartUnitCost === '' ? 0 : Number(newPartUnitCost);

    const newPart: SparePartUsed = {
      id: `sp-${Date.now()}`,
      partName: newPartName.trim(),
      partNumber: newPartNumber.trim() || 'N/A',
      quantity: qty,
      unitCostUSD: cost,
      totalCostUSD: qty * cost,
    };

    setSpareParts((prev) => [...prev, newPart]);
    setNewPartName('');
    setNewPartNumber('');
    setNewPartQty(1);
    setNewPartUnitCost(5);
  };

  const handleRemoveSparePart = (id: string) => {
    setSpareParts((prev) => prev.filter((p) => p.id !== id));
  };

  // Cost totals
  const totalSparePartsCost = spareParts.reduce((sum, p) => sum + p.totalCostUSD, 0);
  const laborNum = laborCostUSD === '' ? 0 : Number(laborCostUSD);
  const grandTotalCost = totalSparePartsCost + laborNum;

  // Calculate downtime in minutes
  const calculateDowntimeMinutes = (): number => {
    if (!downtimeStart || !downtimeEnd) return record.downtimeMinutes || 0;
    const startMs = new Date(downtimeStart).getTime();
    const endMs = new Date(downtimeEnd).getTime();
    if (endMs <= startMs) return 0;
    return Math.round((endMs - startMs) / (1000 * 60));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const calculatedDowntime = calculateDowntimeMinutes();
    const nowISO = new Date().toISOString();

    const updatedRecord: BreakdownRepairRecord = {
      ...record,
      faultDescription: faultDescription.trim(),
      rootCause: rootCause.trim(),
      repairAction: repairAction.trim(),
      downtimeStart: new Date(downtimeStart).toISOString(),
      downtimeEnd: downtimeEnd ? new Date(downtimeEnd).toISOString() : undefined,
      downtimeMinutes: calculatedDowntime,
      assignedMechanic: assignedMechanic.trim(),
      mechanicPhone: mechanicPhone.trim(),
      sparePartsUsed: spareParts,
      laborCostUSD: laborNum,
      sparePartsCostUSD: totalSparePartsCost,
      totalCostUSD: grandTotalCost,
      repairStatus,
      verifiedBy: repairStatus === 'VERIFIED_CLOSED' ? verifiedBy.trim() : undefined,
      verificationNotes: repairStatus === 'VERIFIED_CLOSED' ? verificationNotes.trim() : undefined,
      verificationTimestamp: repairStatus === 'VERIFIED_CLOSED' ? nowISO : undefined,
      updatedAt: nowISO,
    };

    // Track Audit Log
    trackEntityUpdate({
      entity: 'BreakdownRepair',
      entityId: record.id,
      entityCode: record.breakdownTicket,
      moduleName: 'Machine Maintenance Management',
      oldRecord: record,
      newRecord: updatedRecord,
      details: `Updated repair ticket ${record.breakdownTicket} status to ${repairStatus}. Total Cost: $${grandTotalCost.toFixed(2)}.`,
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
    <div className="max-w-4xl mx-auto space-y-6 pb-20 animate-in fade-in duration-200">
      {/* Top Header */}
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
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300">
                Work Order Update
              </span>
              <span className="text-xs font-mono font-bold text-slate-400">{record.breakdownTicket}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Execute Repair &amp; Add Consumed Parts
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
            onClick={handleSubmit}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save &amp; Update Work Order</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Timing & Status */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Downtime Timing &amp; Status
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Downtime Start</label>
              <input
                type="datetime-local"
                value={downtimeStart}
                onChange={(e) => setDowntimeStart(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Downtime End</label>
              <input
                type="datetime-local"
                value={downtimeEnd}
                onChange={(e) => setDowntimeEnd(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Repair Status</label>
              <select
                value={repairStatus}
                onChange={(e) => setRepairStatus(e.target.value as RepairStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="IN_REPAIR">In Repair</option>
                <option value="WAITING_SPARE_PARTS">Waiting Spare Parts</option>
                <option value="REPAIRED">Repaired (Ready for Testing)</option>
                <option value="VERIFIED_CLOSED">Verified &amp; Closed (Floor Approved)</option>
              </select>
            </div>
          </div>
        </div>

        {/* RCA & Repair Action */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Root Cause &amp; Corrective Repair Action
          </h2>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Root Cause Analysis (RCA)
              </label>
              <textarea
                rows={2}
                placeholder="Identify root cause: e.g. Operator pushed thick fabric seam without feed adjustment, resulting in hook timing slip."
                value={rootCause}
                onChange={(e) => setRootCause(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Corrective Repair Action Taken
              </label>
              <textarea
                rows={2}
                placeholder="Describe actions: e.g. Dismantled hook assembly, polished needle plate burrs, reset rotary hook clearance to 0.05mm."
                value={repairAction}
                onChange={(e) => setRepairAction(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Consumed Spare Parts Management */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Spare Parts Consumed
              </h2>
              <p className="text-xs text-slate-400">Add parts replaced from maintenance inventory</p>
            </div>
            <div className="text-xs font-black text-emerald-600">
              Parts Total: ${totalSparePartsCost.toFixed(2)} USD
            </div>
          </div>

          {/* Add part inline form */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 items-end">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Part Name</label>
              <input
                type="text"
                placeholder="e.g. Rotary Hook Assembly"
                value={newPartName}
                onChange={(e) => setNewPartName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Part Number</label>
              <input
                type="text"
                placeholder="110-38759"
                value={newPartNumber}
                onChange={(e) => setNewPartNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Qty &amp; Unit Cost</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder="Qty"
                  value={newPartQty}
                  onChange={(e) => setNewPartQty(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-16 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="number"
                  placeholder="$"
                  value={newPartUnitCost}
                  onChange={(e) => setNewPartUnitCost(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-20 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={handleAddSparePart}
                className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Parts List */}
          {spareParts.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-400">
                    <th className="pb-2">Part Description</th>
                    <th className="pb-2">Part No</th>
                    <th className="pb-2 text-center">Qty</th>
                    <th className="pb-2 text-right">Unit Cost</th>
                    <th className="pb-2 text-right">Total (USD)</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {spareParts.map((sp) => (
                    <tr key={sp.id}>
                      <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200">{sp.partName}</td>
                      <td className="py-2.5 font-mono text-slate-500">{sp.partNumber}</td>
                      <td className="py-2.5 text-center font-bold text-slate-900 dark:text-white">{sp.quantity}</td>
                      <td className="py-2.5 text-right font-mono">${sp.unitCostUSD.toFixed(2)}</td>
                      <td className="py-2.5 text-right font-bold text-emerald-600">${sp.totalCostUSD.toFixed(2)}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveSparePart(sp.id)}
                          className="w-6 h-6 rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Total Cost Breakdown */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-slate-700 dark:text-slate-300">Labor Charge (USD):</span>
              <div className="relative w-32">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                <input
                  type="number"
                  value={laborCostUSD}
                  onChange={(e) => setLaborCostUSD(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Total Work Order Repair Cost</div>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                ${grandTotalCost.toFixed(2)} USD
              </div>
            </div>
          </div>
        </div>

        {/* Verification & Supervisor Sign-off */}
        {repairStatus === 'VERIFIED_CLOSED' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-emerald-200 dark:border-emerald-800 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Official Floor Incharge / QA Sign-off
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Verified &amp; Certified By
                </label>
                <input
                  type="text"
                  value={verifiedBy}
                  onChange={(e) => setVerifiedBy(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Verification Quality Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Machine stitch quality and sound tested at 4,000 RPM. Approved for line production."
                  value={verificationNotes}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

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
            <span>Save &amp; Update Work Order</span>
          </button>
        </div>
      </form>
    </div>
  );
}
