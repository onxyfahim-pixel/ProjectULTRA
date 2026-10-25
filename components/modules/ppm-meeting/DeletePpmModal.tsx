'use client';

import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { PpmMeetingItem } from '@/lib/types/modules';

interface DeletePpmModalProps {
  isOpen: boolean;
  onClose: () => void;
  meetings: PpmMeetingItem[];
  onConfirmDelete: (ids: string[]) => void;
}

export function DeletePpmModal({
  isOpen,
  onClose,
  meetings,
  onConfirmDelete,
}: DeletePpmModalProps) {
  if (!isOpen || meetings.length === 0) return null;

  const isMultiple = meetings.length > 1;

  const handleDelete = () => {
    onConfirmDelete(meetings.map((m) => m.id));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-rose-50/50 dark:bg-rose-950/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-200 dark:border-rose-800">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isMultiple ? `Delete ${meetings.length} PPM Meetings` : 'Delete PPM Meeting Record'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This action is logged in Universal Audit Trails.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Are you sure you want to permanently delete the following{' '}
            <strong className="text-slate-900 dark:text-white">
              {isMultiple ? `${meetings.length} meeting records` : 'meeting record'}
            </strong>? All linked checklist verifications, attendee records, and action items will be removed from active registry.
          </p>

          <div className="max-h-48 overflow-y-auto space-y-2 p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            {meetings.map((m) => (
              <div
                key={m.id}
                className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700/60 flex items-center justify-between"
              >
                <div>
                  <div className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {m.meetingCode}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {m.buyerName} • Style: {m.styleNumber}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    PO: {m.poNumber}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {m.meetingDate}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Confirm Deletion
          </button>
        </div>
      </div>
    </div>
  );
}
