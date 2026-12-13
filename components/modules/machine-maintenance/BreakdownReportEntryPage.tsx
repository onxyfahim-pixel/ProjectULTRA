'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  AlertTriangle,
  Clock,
  Wrench,
  Flame,
  User,
  Building2,
  Calendar,
} from 'lucide-react';
import {
  BreakdownRepairRecord,
  MachineMasterRecord,
  FaultCategory,
  BreakdownPriority,
} from '@/lib/types/machine-maintenance';
import { trackEntityCreate } from '@/lib/services/audit-trail-service';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { EntryPageStickyGuard } from '@/components/ui/EntryPageStickyGuard';

interface BreakdownReportEntryPageProps {
  machines: MachineMasterRecord[];
  initialMachineId?: string;
  onSave: (record: BreakdownRepairRecord) => void;
  onBack: () => void;
}

export function BreakdownReportEntryPage({
  machines,
  initialMachineId,
  onSave,
  onBack,
}: BreakdownReportEntryPageProps) {
  const { user } = useErpAuth();

  const defaultMachine =
    machines.find((m) => m.machineId === initialMachineId) || machines[0];

  const [selectedMachineId, setSelectedMachineId] = useState(defaultMachine?.machineId || '');
  const currentMachine =
    machines.find((m) => m.machineId === selectedMachineId) || defaultMachine;

  const [faultCategory, setFaultCategory] = useState<FaultCategory>('MECHANICAL');
  const [priority, setPriority] = useState<BreakdownPriority>('HIGH');
  const [faultDescription, setFaultDescription] = useState('');
  const [reportedBy, setReportedBy] = useState(user?.name ? `${user.name} (Floor Incharge)` : 'Line Supervisor');
  const [reportedTime, setReportedTime] = useState(new Date().toISOString().slice(0, 16));
  const [downtimeStart, setDowntimeStart] = useState(new Date().toISOString().slice(0, 16));
  const [assignedMechanic, setAssignedMechanic] = useState('Rafiqul Islam (Lead Mechanic)');
  const [mechanicPhone, setMechanicPhone] = useState('+880 1712-449821');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMachineId) {
      setError('Please select a machine from the fleet.');
      return;
    }

    if (!faultDescription.trim()) {
      setError('Please provide a specific fault description.');
      return;
    }

    const nowISO = new Date().toISOString();
    const ticketNo = `BD-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

    const newRecord: BreakdownRepairRecord = {
      id: `bd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      breakdownTicket: ticketNo,
      machineId: currentMachine?.machineId || selectedMachineId,
      machineName: currentMachine?.machineName || 'Garment Machine',
      machineType: currentMachine?.machineType || 'Single Needle Lockstitch',
      location: {
        unit: currentMachine?.unit || 'Unit 1',
        floor: currentMachine?.floor || 'Floor 2',
        section: currentMachine?.section || 'Sewing Floor',
        line: currentMachine?.line || 'Line 01',
      },
      faultCategory,
      faultDescription: faultDescription.trim(),
      priority,
      reportedBy: reportedBy.trim(),
      reportedTime: new Date(reportedTime).toISOString(),
      downtimeStart: new Date(downtimeStart).toISOString(),
      assignedMechanic: assignedMechanic.trim(),
      mechanicPhone: mechanicPhone.trim(),
      sparePartsUsed: [],
      laborCostUSD: 0,
      sparePartsCostUSD: 0,
      totalCostUSD: 0,
      repairStatus: 'REPORTED',
      notes: notes.trim(),
      createdAt: nowISO,
      updatedAt: nowISO,
      createdBy: user?.name || 'Floor Staff',
    };

    // Track Audit Log
    trackEntityCreate({
      entity: 'BreakdownRepair',
      entityId: newRecord.id,
      entityCode: newRecord.breakdownTicket,
      moduleName: 'Machine Maintenance Management',
      details: `Reported machine breakdown ${newRecord.breakdownTicket} on ${newRecord.machineId} (${priority} - ${faultCategory}). Line: ${newRecord.location.line}.`,
      recordData: newRecord,
      user: {
        name: user?.name,
        role: user?.role,
        id: user?.id,
      },
    });

    onSave(newRecord);
    onBack();
  };

  return (
    <EntryPageStickyGuard onSafeExit={onBack}>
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
                Floor Incident Report
              </span>
              <span className="text-xs text-slate-400">Immediate Dispatch</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Report Machine Breakdown &amp; Dispatch Mechanic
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
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-rose-500/20 transition-all cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Submit Breakdown Ticket</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Machine & Urgency */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Affected Asset &amp; Priority Level
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Select Affected Machine Asset *
              </label>
              <select
                value={selectedMachineId}
                onChange={(e) => setSelectedMachineId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-blue-600 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                {machines.map((m) => (
                  <option key={m.id} value={m.machineId}>
                    {m.machineId} &mdash; {m.machineName} ({m.brand} {m.model}) &bull; {m.line}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Fault Category *
              </label>
              <select
                value={faultCategory}
                onChange={(e) => setFaultCategory(e.target.value as FaultCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                <option value="MECHANICAL">Mechanical Jam / Breakage</option>
                <option value="ELECTRICAL">Electrical / Motor / Wiring</option>
                <option value="PNEUMATIC">Pneumatic / Air Pressure</option>
                <option value="ELECTRONIC_SENSOR">Electronic / Sensor Malfunction</option>
                <option value="OPERATOR_ERROR">Operator Error / Setting</option>
                <option value="FABRIC_JAM">Fabric Jam in Feed Dog/Hook</option>
                <option value="OTHER">Other Issue</option>
              </select>
            </div>

            {/* Priority Selector */}
            <div className="space-y-1 md:col-span-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Priority &amp; Urgency Level *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setPriority('CRITICAL_LINE_STOP')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    priority === 'CRITICAL_LINE_STOP'
                      ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 font-black shadow-md'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-rose-600 font-black text-xs">
                    <Flame className="w-4 h-4" />
                    <span>Critical Line Stop</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">Entire sewing line halted</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPriority('HIGH')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    priority === 'HIGH'
                      ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 font-bold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-xs font-bold text-rose-600">High Priority</span>
                  <p className="text-[10px] text-slate-400 mt-1">Bottleneck operation</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPriority('MEDIUM')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    priority === 'MEDIUM'
                      ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-bold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-xs font-bold text-amber-600">Medium</span>
                  <p className="text-[10px] text-slate-400 mt-1">Minor impact / buffer</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPriority('LOW')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    priority === 'LOW'
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 font-bold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-xs font-bold text-blue-600">Low Priority</span>
                  <p className="text-[10px] text-slate-400 mt-1">Standby / Non-critical</p>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Fault Description */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Fault Details &amp; Downtime Timing
          </h2>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Detailed Fault Description *
              </label>
              <textarea
                rows={3}
                placeholder="Describe what occurred, noise/vibration noticed, error code on control box, needle break, etc..."
                value={faultDescription}
                onChange={(e) => setFaultDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Downtime Start Time *</label>
                <input
                  type="datetime-local"
                  value={downtimeStart}
                  onChange={(e) => setDowntimeStart(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Reported By</label>
                <input
                  type="text"
                  value={reportedBy}
                  onChange={(e) => setReportedBy(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Assigned Mechanic</label>
                <input
                  type="text"
                  value={assignedMechanic}
                  onChange={(e) => setAssignedMechanic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Mechanic Phone</label>
                <input
                  type="text"
                  placeholder="+880 17XX-XXXXXX"
                  value={mechanicPhone}
                  onChange={(e) => setMechanicPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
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
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-rose-500/20 transition-all cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Generate &amp; Dispatch Work Order</span>
          </button>
        </div>
      </form>
    </div>
    </EntryPageStickyGuard>
  );
}
