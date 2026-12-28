'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Save,
  Layers,
  Image as ImageIcon,
  Upload,
  Paperclip,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { StyleMasterRecord, OrderAttachment } from '@/lib/types/modules';
import { OrderAttachmentsUploader } from './OrderAttachmentsUploader';

interface StyleVaultManagerModalProps {
  isOpen: boolean;
  styleMaster: StyleMasterRecord | null;
  linkedPoCount: number;
  linkedPoNumbers: string[];
  onClose: () => void;
  onSave: (updatedStyle: StyleMasterRecord) => void;
  showToast: (msg: string) => void;
}

export function StyleVaultManagerModal({
  isOpen,
  styleMaster,
  linkedPoCount,
  linkedPoNumbers,
  onClose,
  onSave,
  showToast,
}: StyleVaultManagerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [productImage, setProductImage] = useState('');
  const [styleDescription, setStyleDescription] = useState('');
  const [season, setSeason] = useState('');
  const [qualityStandard, setQualityStandard] = useState('AQL 2.5');
  const [attachments, setAttachments] = useState<OrderAttachment[]>([]);

  useEffect(() => {
    if (styleMaster && isOpen) {
      setProductImage(styleMaster.productImage || '');
      setStyleDescription(styleMaster.styleDescription || '');
      setSeason(styleMaster.season || '');
      setQualityStandard(styleMaster.qualityStandard || 'AQL 2.5');
      setAttachments(Array.isArray(styleMaster.attachments) ? [...styleMaster.attachments] : []);
    }
  }, [styleMaster, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !styleMaster) return null;

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Style photo must be under 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProductImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: StyleMasterRecord = {
      ...styleMaster,
      productImage: productImage.trim() || undefined,
      styleDescription: styleDescription.trim() || styleMaster.styleDescription,
      season: season.trim() || styleMaster.season,
      qualityStandard: qualityStandard.trim() || styleMaster.qualityStandard,
      attachments,
      updatedAt: new Date().toISOString(),
    };
    onSave(updated);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-3xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black font-mono tracking-tight truncate">
                  {styleMaster.styleNumber}
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 uppercase">
                  Shared Style Vault
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {styleMaster.buyerName} • Updates sync automatically across all {linkedPoCount} linked PO{linkedPoCount === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close style vault"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">
            {/* Linked POs Banner */}
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/60 flex items-start gap-2.5 text-xs">
              <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold text-indigo-950 dark:text-indigo-200">
                  Single Source of Truth — Zero Duplicate Uploads
                </div>
                <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/80 mt-0.5">
                  Upload or update the Style Photo, Tech Pack, Measurement Sheet, or Lab Specs once here. All{' '}
                  <strong>{linkedPoCount}</strong> PO{linkedPoCount === 1 ? '' : 's'} ({linkedPoNumbers.slice(0, 5).join(', ')}
                  {linkedPoNumbers.length > 5 ? ` +${linkedPoNumbers.length - 5} more` : ''}) immediately inherit the latest version.
                </p>
              </div>
            </div>

            {/* Style Photo + Basic Shared Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Shared Style Photo
                </label>
                <div className="w-full h-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden flex items-center justify-center relative">
                  {productImage ? (
                    <>
                      <img
                        src={productImage}
                        alt={styleMaster.styleNumber}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setProductImage('')}
                        className="absolute top-2 right-2 p-1 rounded-lg bg-slate-900/70 text-white hover:bg-rose-600 cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="text-center text-slate-400 p-3">
                      <ImageIcon className="w-7 h-7 mx-auto mb-1" />
                      <span className="text-[11px]">No style photo</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Upload Photo</span>
                  </button>
                </div>
                <input
                  type="url"
                  value={productImage.startsWith('data:') ? '' : productImage}
                  onChange={(e) => setProductImage(e.target.value)}
                  placeholder="Or paste image URL..."
                  className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Style Description
                  </label>
                  <input
                    type="text"
                    value={styleDescription}
                    onChange={(e) => setStyleDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    placeholder="e.g., Men's 180 GSM Organic Cotton Crewneck Tee"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Season / Collection
                    </label>
                    <input
                      type="text"
                      value={season}
                      onChange={(e) => setSeason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      placeholder="Spring/Summer 2027"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Quality Standard (AQL)
                    </label>
                    <input
                      type="text"
                      value={qualityStandard}
                      onChange={(e) => setQualityStandard(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      placeholder="AQL 2.5"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Shared Tech Pack, Measurement Sheet & Lab Spec Uploader */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Paperclip className="w-4 h-4 text-indigo-600" />
                <span>Shared Technical Pack, Measurement Sheet &amp; Spec Files ({attachments.length})</span>
              </div>
              <OrderAttachmentsUploader
                attachments={attachments}
                onChange={setAttachments}
                orderNumber={`STYLE-${styleMaster.styleNumber}`}
                styleNumber={styleMaster.styleNumber}
                showToast={showToast}
              />
            </div>
          </div>

          {/* Pinned Footer */}
          <div className="shrink-0 px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save &amp; Sync to All {linkedPoCount} PO{linkedPoCount === 1 ? '' : 's'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
