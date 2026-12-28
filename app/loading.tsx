import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function Loading() {
  return (
    <div className="min-h-[100dvh] w-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl px-7 py-8 flex flex-col items-center text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/25 animate-pulse">
          <ShieldCheck className="w-7 h-7 stroke-[2.2]" />
        </div>
        <div className="space-y-1">
          <div className="text-base font-black text-slate-900 dark:text-white tracking-tight">
            Garments QMS ERP
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Loading Factory Operations Suite...
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
