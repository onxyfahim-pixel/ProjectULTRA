'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle2, Loader2, RefreshCw, Server } from 'lucide-react';

interface ErpBootSplashProps {
  brandName: string;
  logoUrl?: string;
  authReady: boolean;
  setupReady: boolean;
}

export function ErpBootSplash({
  brandName,
  logoUrl,
  authReady,
  setupReady,
}: ErpBootSplashProps) {
  const [cachedLogo, setCachedLogo] = useState<string>('');
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('garments_erp_general_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        const logo = (parsed?.erpLogoUrl || parsed?.logoUrl || '').trim();
        if (logo) setCachedLogo(logo);
      }
    } catch {}
    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const effectiveLogo = logoUrl || cachedLogo;
  const step1Done = setupReady || elapsedSec >= 1;
  const step2Done = authReady;
  const progressPct = step1Done && step2Done ? 95 : step1Done ? 64 : 32;

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-br from-[#EEF4FB] via-[#F6F9FD] to-[#E6EEF9] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center p-4 text-slate-900 dark:text-slate-100">
      <div className="relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-2xl shadow-slate-900/10 px-7 py-8 max-w-sm w-full flex flex-col items-center text-center space-y-5 animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Emblem or Uploaded Factory Logo */}
        <div className="relative">
          <div className="absolute -inset-2 rounded-3xl bg-blue-500/15 dark:bg-blue-500/20 blur-xl animate-pulse pointer-events-none" />
          {effectiveLogo ? (
            <div className="relative w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center overflow-hidden p-1.5">
              <img
                src={effectiveLogo}
                alt={brandName}
                className="max-w-full max-h-full object-contain"
              />
            </div>
          ) : (
            <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center">
              <ShieldCheck className="w-8 h-8 stroke-[2.2]" />
            </div>
          )}
        </div>

        {/* Title */}
        <div className="space-y-1">
          <div className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
            {brandName && brandName !== 'Garments QMS ERP (Demo)' ? brandName : 'Garments ERP'}
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Initializing Enterprise Quality &amp; Production Suite
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="w-full space-y-3">
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500 transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Phased Boot Checklist */}
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 p-3 space-y-2 text-left text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                {step1Done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                )}
                <span>Connecting to ERP Host</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {step1Done ? 'OK' : '...'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                {step2Done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                )}
                <span>Verifying Security &amp; RBAC Session</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {step2Done ? 'OK' : '...'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium text-slate-500 dark:text-slate-400">
                <Server className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Preparing Live Workspace</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400">Ready</span>
            </div>
          </div>
        </div>

        {/* Recovery CTA if host takes > 8 seconds */}
        {elapsedSec >= 8 && (
          <div className="w-full pt-1 space-y-2 animate-in fade-in">
            <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
              Server is taking longer than usual to respond.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Connection</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
