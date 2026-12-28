'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Save, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useErpFeedback } from '@/components/ui/ErpFeedbackProvider';

interface EntryPageStickyGuardProps {
  children: React.ReactNode;
  /** Back / Cancel callback to run after confirming unsaved changes */
  onSafeExit?: () => void;
  /** Optional explicit save callback; if omitted, triggers nested <form> submit or primary Save button */
  onSave?: () => void;
  /** Optional custom label for the sticky bottom Save button */
  saveLabel?: string;
  /** Optional custom label for the sticky bottom Cancel button */
  cancelLabel?: string;
  /** Set true if the page already renders its own custom sticky bottom bar */
  hideBottomBar?: boolean;
  className?: string;
}

/**
 * Reusable wrapper for all ERP Entry Pages:
 * 1. Automatically tracks dirty state via native DOM input/change events across all fields.
 * 2. Protects against accidental tab close/refresh via `beforeunload`.
 * 3. Protects against accidental Back/Cancel/ESC exits with a clean ERP confirm dialog.
 * 4. Provides a clean Sticky Bottom Save Bar (with Ctrl+S shortcut) so users never scroll 2,000px to save.
 */
export function EntryPageStickyGuard({
  children,
  onSafeExit,
  onSave,
  saveLabel = 'Save Record',
  cancelLabel = 'Cancel',
  hideBottomBar = false,
  className = '',
}: EntryPageStickyGuardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { confirmAction } = useErpFeedback();
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  isDirtyRef.current = isDirty;

  const handleGuardedExit = useCallback(async () => {
    if (!onSafeExit) return;
    if (!isDirtyRef.current) {
      onSafeExit();
      return;
    }
    const confirmed = await confirmAction({
      title: 'Discard Unsaved Changes?',
      message: 'You have unsaved edits on this form. Are you sure you want to leave without saving?',
      confirmLabel: 'Discard & Leave',
      cancelLabel: 'Keep Editing',
      tone: 'danger',
    });
    if (confirmed) {
      setIsDirty(false);
      onSafeExit();
    }
  }, [onSafeExit, confirmAction]);

  // Track any user edit inside the entry form automatically
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const markDirty = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        // Ignore pure search/filter inputs inside modals or tables
        const placeholder = (target.getAttribute('placeholder') || '').toLowerCase();
        if (placeholder.startsWith('search ') || placeholder.startsWith('filter ')) return;
        setIsDirty(true);
      }
    };

    const markSubmitted = () => {
      setIsDirty(false);
    };

    // Intercept in-page Back / Cancel / Return buttons inside Entry Pages when dirty
    const handleCaptureClick = (e: MouseEvent) => {
      if (!isDirtyRef.current || !onSafeExit) return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button') as HTMLButtonElement | null;
      if (!btn || btn.disabled) return;
      if (btn.hasAttribute('data-sticky-guard-btn')) return;
      // Ignore buttons inside open modals / popups
      if (btn.closest('[role="dialog"], [aria-modal="true"], .fixed.inset-0')) return;

      const text = (btn.textContent || '').trim();
      const titleOrAria = `${btn.getAttribute('title') || ''} ${btn.getAttribute('aria-label') || ''}`.trim();
      const isExcluded = /\b(remove|delete|clear|filter|reset|photo|image|row|item|modal)\b/i.test(
        `${text} ${titleOrAria}`
      );
      if (isExcluded) return;

      const isExitText = /^(back|cancel|go back|return|discard)$/i.test(text);
      const isExitMeta = !text && /\b(back|return|cancel)\b/i.test(titleOrAria);
      const isIconBack =
        Boolean(btn.querySelector('svg')) &&
        /\b(back|return|cancel)\b/i.test(titleOrAria) &&
        (!text || /^(back|cancel|return)$/i.test(text));

      if (isExitText || isExitMeta || isIconBack) {
        e.preventDefault();
        e.stopPropagation();
        handleGuardedExit();
      }
    };

    el.addEventListener('input', markDirty, true);
    el.addEventListener('change', markDirty, true);
    el.addEventListener('submit', markSubmitted, true);
    el.addEventListener('click', handleCaptureClick, true);

    return () => {
      el.removeEventListener('input', markDirty, true);
      el.removeEventListener('change', markDirty, true);
      el.removeEventListener('submit', markSubmitted, true);
      el.removeEventListener('click', handleCaptureClick, true);
    };
  }, [onSafeExit, handleGuardedExit]);

  // Browser refresh / tab-close warning when unsaved edits exist
  useEffect(() => {
    if (!isDirty || typeof window === 'undefined') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const triggerPrimarySave = useCallback(() => {
    if (onSave) {
      setIsDirty(false);
      onSave();
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    // 1. Prefer native HTML form submission so required field validation runs properly
    const form = el.querySelector('form') as HTMLFormElement | null;
    if (form) {
      if (typeof form.requestSubmit === 'function') {
        form.requestSubmit();
      } else {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
      return;
    }

    // 2. Fallback for button-driven entry pages: click the primary Save / Publish / Submit button
    const buttons = Array.from(el.querySelectorAll('button')).filter(
      (btn) => !btn.hasAttribute('data-sticky-guard-btn') && !btn.disabled
    );
    const saveBtn = buttons.find((btn) =>
      /\b(save|publish|submit|create|update|register|confirm)\b/i.test((btn.textContent || '').trim())
    );
    if (saveBtn) {
      setIsDirty(false);
      saveBtn.click();
    }
  }, [onSave]);

  // Ctrl+S / Cmd+S shortcut to save + ESC guarded exit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        triggerPrimarySave();
      } else if (e.key === 'Escape' && onSafeExit && isDirtyRef.current) {
        // Let open nested modals, dialogs, or lightboxes handle Escape first
        const hasOpenOverlay = Boolean(
          document.querySelector('[role="dialog"], [aria-modal="true"]') ||
            containerRef.current?.querySelector('.fixed.inset-0')
        );
        if (hasOpenOverlay) return;

        // Intercept ESC only when dirty so users never lose form work silently
        e.preventDefault();
        e.stopPropagation();
        handleGuardedExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [triggerPrimarySave, handleGuardedExit, onSafeExit]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {children}

      {!hideBottomBar && (
        <div
          data-sticky-save-bar="true"
          className="sticky bottom-2 z-30 mt-6 rounded-2xl px-4 sm:px-5 py-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 shadow-lg shadow-slate-900/10 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs min-w-0">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 font-semibold text-[11px]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Unsaved changes</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Ready to save</span>
              </span>
            )}
            <span className="hidden md:inline text-[11px] text-slate-400 dark:text-slate-500">
              Press <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Ctrl+S</kbd> anytime to save
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {onSafeExit && (
              <button
                type="button"
                data-sticky-guard-btn="cancel"
                onClick={handleGuardedExit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{cancelLabel}</span>
              </button>
            )}
            <button
              type="button"
              data-sticky-guard-btn="save"
              onClick={triggerPrimarySave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saveLabel}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
