'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6 font-sans antialiased">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-lg p-7 text-center space-y-4">
          <h1 className="text-lg font-extrabold text-slate-900">
            Garments QMS ERP — Recovery Mode
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            A critical rendering error occurred. Your database records remain intact.
          </p>
          {error?.message && (
            <div className="p-2.5 rounded-lg bg-slate-100 text-[11px] font-mono text-slate-600 break-words text-left">
              {error.message}
            </div>
          )}
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => reset()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.reload();
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Full Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
