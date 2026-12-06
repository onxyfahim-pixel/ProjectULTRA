'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  Image as ImageIcon,
  Trash2,
  Sparkles,
  Link as LinkIcon,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Loader2,
  Save,
} from 'lucide-react';
import {
  TexpediaPost,
  TexpediaCategory,
  TexpediaImage,
} from '@/lib/types/modules';
import { TEXPEDIA_CATEGORY_CONFIG } from './texpedia-data';
import { useErpAuth } from '@/hooks/use-erp-auth';

export interface TexpediaPostDraft {
  title: string;
  category: TexpediaCategory;
  tags: string[];
  summary: string;
  content: string;
  images: TexpediaImage[];
}

interface CreatePostModalProps {
  isOpen: boolean;
  editingPost?: TexpediaPost | null;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (draft: TexpediaPostDraft, editingPostId?: string) => Promise<void> | void;
  showToast: (msg: string) => void;
}

async function compressImageFile(file: File, maxDim = 1200, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function CreatePostModal({
  isOpen,
  editingPost = null,
  isSubmitting = false,
  onClose,
  onSubmit,
  showToast,
}: CreatePostModalProps) {
  const { user } = useErpAuth();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TexpediaCategory>('SEWING_MACHINERY');
  const [tagInput, setTagInput] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');

  // Multi-image list with captions
  const [images, setImages] = useState<TexpediaImage[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [urlCaption, setUrlCaption] = useState('');
  const [showUrlAdd, setShowUrlAdd] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingPost) {
      setTitle(editingPost.title || '');
      setCategory(editingPost.category || 'SEWING_MACHINERY');
      setTagInput((editingPost.tags || []).join(', '));
      setSummary(editingPost.summary || '');
      setContent(editingPost.content || '');
      setImages(Array.isArray(editingPost.images) ? editingPost.images : []);
    } else {
      setTitle('');
      setCategory('SEWING_MACHINERY');
      setTagInput('');
      setSummary('');
      setContent('');
      setImages([]);
    }
    setUrlInput('');
    setUrlCaption('');
    setShowUrlAdd(false);
  }, [isOpen, editingPost]);

  if (!isOpen) return null;

  const isEditMode = Boolean(editingPost);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const loaded: TexpediaImage[] = [];
    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      try {
        const compressedUrl = await compressImageFile(file);
        loaded.push({
          id: `img-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
          url: compressedUrl,
          caption: file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
          highlightDefect: false,
        });
      } catch {
        // skip unreadable file
      }
    }

    if (loaded.length > 0) {
      setImages((prev) => [...prev, ...loaded]);
      showToast(`Uploaded ${loaded.length} optimized photo(s). Customize captions below.`);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAddImageUrl = () => {
    if (!urlInput.trim()) return;
    const trimmedUrl = urlInput.trim();
    if (!/^https?:\/\/|^data:image\//i.test(trimmedUrl)) {
      showToast('Please enter a valid http:// or https:// image URL.');
      return;
    }

    const newImg: TexpediaImage = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: trimmedUrl,
      caption: urlCaption.trim() || `Figure ${images.length + 1}`,
      highlightDefect: false,
    };

    setImages((prev) => [...prev, newImg]);
    setUrlInput('');
    setUrlCaption('');
    setShowUrlAdd(false);
    showToast('Photo added from URL.');
  };

  const handleUpdateCaption = (id: string, newCaption: string) => {
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, caption: newCaption } : img))
    );
  };

  const handleToggleHighlight = (id: string) => {
    setImages((prev) =>
      prev.map((img) =>
        img.id === id ? { ...img, highlightDefect: !img.highlightDefect } : img
      )
    );
  };

  const handleRemoveImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleMoveImage = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Please enter a descriptive post title.');
      return;
    }
    if (!content.trim()) {
      showToast('Please provide detailed technical guidance or root cause steps.');
      return;
    }

    const tags = tagInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    await onSubmit(
      {
        title: title.trim(),
        category,
        tags: tags.length > 0 ? tags : ['Knowledge Base'],
        summary:
          summary.trim() ||
          (content.trim().length > 150 ? `${content.trim().slice(0, 150)}...` : content.trim()),
        content: content.trim(),
        images,
      },
      editingPost?.id
    );
  };

  const authorDisplayName = user?.name || 'Authenticated User';
  const authorDisplayRole = user?.designation || user?.role || 'Staff';
  const authorDisplayDept = user?.department || 'Operations';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-50/70 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/40 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600 text-white rounded-xl shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white text-base">
                {isEditMode ? 'Edit Texpedia Knowledge Post' : 'Share Knowledge on Texpedia'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditMode
                  ? 'Update technical guide, photos, captions, or tags'
                  : 'Published directly under your verified ERP account with real-time peer sync'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Verified Logged-In Author Attribution Banner (No Fake Inputs) */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={authorDisplayName}
                  className="w-10 h-10 rounded-full object-cover border border-blue-200 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-sm">
                  {authorDisplayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {isEditMode ? 'Editing As Verified User' : 'Publishing As Logged-In User'}
                </div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {authorDisplayName}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {authorDisplayRole} • {authorDisplayDept}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              Server Verified
            </span>
          </div>

          {/* Post Title & Category */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Post Title / Knowledge Topic *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Solving Seam Puckering on 100% Polyester Microfiber"
                className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Topic Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TexpediaCategory)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                >
                  {Object.entries(TEXPEDIA_CATEGORY_CONFIG).map(([key, cfg]) => (
                    <option key={key} value={key}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tags (Comma separated)
                </label>
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="e.g. Needle Heat, Tension, Denim, AQL"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* SECTION: MULTIPLE PHOTOS UPLOAD WITH CAPTIONS */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                  <span>Knowledge Photos with Captions ({images.length})</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Upload before/after defect photos, machine adjustments, or QC references.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  multiple
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Photos</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUrlAdd(!showUrlAdd)}
                  className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <LinkIcon className="w-3.5 h-3.5 text-slate-500" />
                  <span>From URL</span>
                </button>
              </div>
            </div>

            {showUrlAdd && (
              <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2 animate-in fade-in duration-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Paste image URL (https://...)"
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={urlCaption}
                    onChange={(e) => setUrlCaption(e.target.value)}
                    placeholder="Caption for this picture..."
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUrlAdd(false)}
                    className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    Add Image
                  </button>
                </div>
              </div>
            )}

            {images.length === 0 ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 bg-white dark:bg-slate-900 rounded-xl p-5 text-center cursor-pointer transition-colors"
              >
                <ImageIcon className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Click to select photos (auto-compressed for fast sync)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Supports PNG, JPG, WebP with individual defect tags &amp; captions.
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex flex-col sm:flex-row items-start sm:items-center gap-3 shadow-2xs"
                  >
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                      <img src={img.url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-mono">
                        #{idx + 1}
                      </span>
                    </div>

                    <div className="flex-1 space-y-1.5 w-full">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          Photo {idx + 1} Caption:
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!img.highlightDefect}
                            onChange={() => handleToggleHighlight(img.id)}
                            className="w-3.5 h-3.5 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                          />
                          <span className={img.highlightDefect ? 'text-rose-600 font-bold' : ''}>
                            Tag as Defect Sample
                          </span>
                        </label>
                      </div>

                      <input
                        type="text"
                        value={img.caption}
                        onChange={(e) => handleUpdateCaption(img.id, e.target.value)}
                        placeholder="Describe what to observe in this picture..."
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="flex sm:flex-col items-center gap-1 shrink-0 self-end sm:self-center">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveImage(idx, 'up')}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => handleMoveImage(idx, 'down')}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(img.id)}
                        className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Short Summary */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Quick Summary (Optional — auto-generated if left blank)
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One-line takeaway for the feed card..."
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          {/* Detailed Technical Solution */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Detailed Technical Guide, Root Cause &amp; Step-by-Step Solution *
            </label>
            <textarea
              required
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="1. Problem Symptoms:&#10;2. Root Cause Found on Floor:&#10;3. Corrective Settings / Action Taken:&#10;4. Verified Result:"
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white leading-relaxed"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isEditMode ? (
                <Save className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isEditMode ? 'Save Changes' : 'Publish to Texpedia'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
