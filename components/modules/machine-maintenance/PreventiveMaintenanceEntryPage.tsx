'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Wrench,
  CheckCheck,
  ShieldCheck,
  User,
  Sliders,
} from 'lucide-react';
import {
  PreventiveMaintenanceRecord,
  MachineMasterRecord,
  PMFrequency,
  PMStatus,
  PMOverallResult,
  CheckingPointItem,
  CheckingPointStatus,
} from '@/lib/types/machine-maintenance';
import { STANDARD_11_CHECKING_POINTS } from '@/lib/db/machine-maintenance-mock-data';
import { trackEntityCreate } from '@/lib/services/audit-trail-service';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import { EntryPageStickyGuard } from '@/components/ui/EntryPageStickyGuard';

interface PreventiveMaintenanceEntryPageProps {
  machines: MachineMasterRecord[];
  initialMachineId?: string;
  onSave: (record: PreventiveMaintenanceRecord) => void;
  onBack: () => void;
}

export function PreventiveMaintenanceEntryPage({
  machines,
  initialMachineId,
  onSave,
  onBack,
}: PreventiveMaintenanceEntryPageProps) {
  const { user } = useErpAuth();

  // Find preselected machine or fallback to first
  const defaultMachine =
    machines.find((m) => m.machineId === initialMachineId) || machines[0];

  const [selectedMachineId, setSelectedMachineId] = useState(defaultMachine?.machineId || '');
  const currentMachine =
    machines.find((m) => m.machineId === selectedMachineId) || defaultMachine;

  const [frequency, setFrequency] = useState<PMFrequency>('MONTHLY');
  const [usageRunHoursThreshold, setUsageRunHoursThreshold] = useState<number | ''>(500);
  const [currentRunHours, setCurrentRunHours] = useState<number | ''>(480);
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [completionDate, setCompletionDate] = useState<string>('');
  const [assignedTechnician, setAssignedTechnician] = useState('Mohammad Ali (Senior Mechanic)');
  const [status, setStatus] = useState<PMStatus>('SCHEDULED');
  const [overallResult, setOverallResult] = useState<PMOverallResult>('PENDING');
  const [verifiedBy, setVerifiedBy] = useState('Engr. Kamal Hossain (Maintenance Head)');
  const [notes, setNotes] = useState('');

  // 11 Interactive Checking Points
  const [checkingPoints, setCheckingPoints] = useState<CheckingPointItem[]>(
    STANDARD_11_CHECKING_POINTS.map((p) => ({
      ...p,
      status: 'NOT_CHECKED',
      remarks: '',
    }))
  );

  // Quick helper to mark all points PASS
  const handleMarkAllPass = () => {
    setCheckingPoints((prev) =>
      prev.map((cp) => ({
        ...cp,
        status: 'PASS',
        remarks: 'Inspected and verified within factory tolerance.',
      }))
    );
    setStatus('COMPLETED');
    setOverallResult('PASS');
    setCompletionDate(new Date().toISOString().split('T')[0]);
  };

  const handleUpdateCheckingPointStatus = (id: number, newStatus: CheckingPointStatus) => {
    setCheckingPoints((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, status: newStatus } : cp))
    );
  };

  const handleUpdateCheckingPointRemarks = (id: number, newRemarks: string) => {
    setCheckingPoints((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, remarks: newRemarks } : cp))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMachineId) {
      erpToast('Please select a machine from the master database.', 'warning');
      return;
    }

    const nowISO = new Date().toISOString();
    const pmCode = `PM-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

    const newRecord: PreventiveMaintenanceRecord = {
      id: `pm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      pmCode,
      machineId: currentMachine?.machineId || selectedMachineId,
      machineName: currentMachine?.machineName || 'Sewing Machine',
      machineType: currentMachine?.machineType || 'Single Needle Lockstitch',
      location: {
        unit: currentMachine?.unit || 'Unit 1',
        floor: currentMachine?.floor || 'Floor 2',
        section: currentMachine?.section || 'Sewing Floor',
        line: currentMachine?.line || 'Line 01',
      },
      frequency,
      usageRunHoursThreshold: frequency === 'USAGE_BASED' && usageRunHoursThreshold !== '' ? Number(usageRunHoursThreshold) : undefined,
      currentRunHours: frequency === 'USAGE_BASED' && currentRunHours !== '' ? Number(currentRunHours) : undefined,
      dueDate,
      completionDate: completionDate || undefined,
      assignedTechnician: assignedTechnician.trim(),
      status,
      checkingPoints,
      overallResult,
      verifiedBy: status === 'COMPLETED' ? verifiedBy.trim() : undefined,
      verificationDate: status === 'COMPLETED' ? new Date().toISOString().split('T')[0] : undefined,
      notes: notes.trim(),
      createdAt: nowISO,
      updatedAt: nowISO,
      createdBy: user?.name || 'Maintenance Planner',
    };

    // Track Audit Log
    trackEntityCreate({
      entity: 'PreventiveMaintenance',
      entityId: newRecord.id,
      entityCode: newRecord.pmCode,
      moduleName: 'Machine Maintenance Management',
      details: `Scheduled ${frequency} PM inspection (${newRecord.pmCode}) for machine ${newRecord.machineId} on ${newRecord.dueDate}.`,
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
    <div className="max-w-5xl mx-auto space-y-6 pb-20 animate-in fade-in duration-200">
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
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                11-Point Maintenance Protocol
              </span>
              <span className="text-xs text-slate-400">ISO 9001:2026 Compliant</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Schedule &amp; Record Preventive Maintenance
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
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save PM Schedule</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Machine Selector & Parameters */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Target Asset &amp; Schedule Timing
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Machine Selection */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Select Machine Asset *
              </label>
              <select
                value={selectedMachineId}
                onChange={(e) => setSelectedMachineId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {machines.map((m) => (
                  <option key={m.id} value={m.machineId}>
                    {m.machineId} &mdash; {m.machineName} ({m.brand} {m.model}) &bull; {m.line}
                  </option>
                ))}
              </select>
            </div>

            {/* Frequency */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Maintenance Frequency *
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as PMFrequency)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="DAILY">Daily Checklist</option>
                <option value="WEEKLY">Weekly Maintenance</option>
                <option value="MONTHLY">Monthly Inspection</option>
                <option value="QUARTERLY">Quarterly Deep Overhaul</option>
                <option value="USAGE_BASED">Usage-Based (Run Hours)</option>
              </select>
            </div>

            {/* Run hours if usage based */}
            {frequency === 'USAGE_BASED' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Threshold Target (Hours)
                  </label>
                  <input
                    type="number"
                    value={usageRunHoursThreshold}
                    onChange={(e) => setUsageRunHoursThreshold(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Current Operating Hours
                  </label>
                  <input
                    type="number"
                    value={currentRunHours}
                    onChange={(e) => setCurrentRunHours(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </>
            )}

            {/* Due Date */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Due Date *</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Completion Date */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Completion Date (If Executed)
              </label>
              <input
                type="date"
                value={completionDate}
                onChange={(e) => {
                  setCompletionDate(e.target.value);
                  if (e.target.value) setStatus('COMPLETED');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Assigned Technician */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Assigned Mechanic / Technician *
              </label>
              <input
                type="text"
                value={assignedTechnician}
                onChange={(e) => setAssignedTechnician(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Status */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Execution Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PMStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="SCHEDULED">Scheduled</option>
                <option value="DUE">Due Now</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Interactive 11-Point Checking Checklist */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                11 Critical Checking Points Inspection Checklist
              </h2>
              <p className="text-xs text-slate-400">
                Verify each point against standard engineering tolerance criteria
              </p>
            </div>

            <button
              type="button"
              onClick={handleMarkAllPass}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer self-start sm:self-auto"
            >
              <CheckCheck className="w-4 h-4 text-emerald-600" />
              <span>Mark All 11 Points PASS</span>
            </button>
          </div>

          <div className="space-y-3">
            {checkingPoints.map((cp) => (
              <div
                key={cp.id}
                className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-black flex items-center justify-center">
                        {cp.id}
                      </span>
                      <strong className="text-xs font-bold text-slate-900 dark:text-white">
                        {cp.name}
                      </strong>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-7">
                      {cp.standardCriteria}
                    </p>
                  </div>

                  {/* Status Buttons */}
                  <div className="flex items-center gap-1.5 pl-7 md:pl-0">
                    {(['PASS', 'ADJUSTED', 'FAIL', 'NOT_CHECKED'] as CheckingPointStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleUpdateCheckingPointStatus(cp.id, st)}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black tracking-wider transition-all cursor-pointer ${
                          cp.status === st
                            ? st === 'PASS'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : st === 'ADJUSTED'
                              ? 'bg-amber-600 text-white shadow-xs'
                              : st === 'FAIL'
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-slate-700 text-white'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Remarks Field */}
                <div className="pl-7">
                  <input
                    type="text"
                    placeholder="Technician observation / adjustment remarks..."
                    value={cp.remarks || ''}
                    onChange={(e) => handleUpdateCheckingPointRemarks(cp.id, e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Overall Evaluation & Sign-off */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
            Overall Result &amp; Engineering Sign-off
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Overall Evaluation Result
              </label>
              <select
                value={overallResult}
                onChange={(e) => setOverallResult(e.target.value as PMOverallResult)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-emerald-600 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="PASS">PASS (Certified Ready for Production)</option>
                <option value="PASS_WITH_REMARKS">PASS WITH REMARKS (Adjusted on floor)</option>
                <option value="FAIL_NEEDS_REPAIR">FAIL (Requires Immediate Repair Ticket)</option>
                <option value="PENDING">PENDING (Inspection not finalized)</option>
              </select>
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Verified &amp; Certified By (Maintenance Head / QA)
              </label>
              <input
                type="text"
                value={verifiedBy}
                onChange={(e) => setVerifiedBy(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1 md:col-span-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Technician Notes / Recommendation
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Next monthly PM recommended on 25th of next month. Oil filter checked clean."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save &amp; Finalize PM</span>
          </button>
        </div>
      </form>
    </div>
    </EntryPageStickyGuard>
  );
}
