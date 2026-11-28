'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
}

export interface ErpFeedbackContextValue {
  toast: (message: string, type?: ToastType, title?: string, durationMs?: number) => void;
  confirmAction: (options: ConfirmOptions) => Promise<boolean>;
}

const GLOBAL_TOAST_EVENT = 'erp-global-toast';

interface GlobalToastDetail {
  message: string;
  type?: ToastType;
  title?: string;
  durationMs?: number;
}

/**
 * Imperative toast dispatcher safe to call from non-React export utilities.
 */
export function erpToast(
  message: string,
  type: ToastType = 'info',
  title?: string,
  durationMs?: number
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<GlobalToastDetail>(GLOBAL_TOAST_EVENT, {
      detail: { message, type, title, durationMs },
    })
  );
}

const ErpFeedbackContext = createContext<ErpFeedbackContextValue>({
  toast: (message, type, title, durationMs) => erpToast(message, type, title, durationMs),
  confirmAction: () => Promise.resolve(false),
});

export function useErpFeedback(): ErpFeedbackContextValue {
  return useContext(ErpFeedbackContext);
}

const TOAST_STYLES: Record<
  ToastType,
  { container: string; iconBg: string; title: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    container:
      'border-emerald-200 bg-white text-slate-900 dark:border-emerald-500/30 dark:bg-slate-900 dark:text-slate-100',
    iconBg: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400',
    title: 'Success',
    Icon: CheckCircle2,
  },
  error: {
    container:
      'border-rose-200 bg-white text-slate-900 dark:border-rose-500/30 dark:bg-slate-900 dark:text-slate-100',
    iconBg: 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400',
    title: 'Action Blocked',
    Icon: XCircle,
  },
  warning: {
    container:
      'border-amber-200 bg-white text-slate-900 dark:border-amber-500/30 dark:bg-slate-900 dark:text-slate-100',
    iconBg: 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400',
    title: 'Notice',
    Icon: AlertTriangle,
  },
  info: {
    container:
      'border-blue-200 bg-white text-slate-900 dark:border-blue-500/30 dark:bg-slate-900 dark:text-slate-100',
    iconBg: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400',
    title: 'Update',
    Icon: Info,
  },
};

export function ErpFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const [pendingConfirm, setPendingConfirm] = useState<ConfirmOptions | null>(null);
  const confirmResolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = 'info', title?: string, durationMs = 4200) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { id, message, type, title }]);
      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    []
  );

  const resolveConfirm = useCallback((accepted: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setPendingConfirm(null);
    resolver?.(accepted);
  }, []);

  const confirmAction = useCallback((options: ConfirmOptions): Promise<boolean> => {
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
    }
    setPendingConfirm(options);
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    const handleGlobalToast = (event: Event) => {
      const detail = (event as CustomEvent<GlobalToastDetail>).detail;
      if (!detail?.message) return;
      toast(detail.message, detail.type ?? 'info', detail.title, detail.durationMs);
    };
    window.addEventListener(GLOBAL_TOAST_EVENT, handleGlobalToast);
    return () => {
      window.removeEventListener(GLOBAL_TOAST_EVENT, handleGlobalToast);
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
    };
  }, [toast]);

  useEffect(() => {
    if (!pendingConfirm) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        resolveConfirm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingConfirm, resolveConfirm]);

  const tone = pendingConfirm?.tone ?? 'danger';
  const confirmBtnClasses =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20'
      : tone === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20';

  const confirmIconClasses =
    tone === 'danger'
      ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400'
      : tone === 'warning'
        ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
        : 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400';

  return (
    <ErpFeedbackContext.Provider value={{ toast, confirmAction }}>
      {children}

      {/* Unified Confirmation Modal */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="erp-confirm-title"
          onClick={() => resolveConfirm(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 sm:p-6 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${confirmIconClasses}`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="erp-confirm-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {pendingConfirm.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {pendingConfirm.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {pendingConfirm.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => resolveConfirm(true)}
                className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer ${confirmBtnClasses}`}
              >
                {pendingConfirm.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-[76px] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-4 z-[9999] flex flex-col gap-2.5 sm:w-full sm:max-w-sm pointer-events-none"
        >
          {toasts.map((item) => {
            const style = TOAST_STYLES[item.type];
            const IconComponent = style.Icon;
            return (
              <div
                key={item.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl transition-all animate-in slide-in-from-bottom-2 fade-in duration-200 ${style.container}`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${style.iconBg}`}>
                  <IconComponent className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.title || style.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                    {item.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Dismiss notification"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ErpFeedbackContext.Provider>
  );
}
