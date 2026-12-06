'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  ThumbsUp,
  Bookmark,
  Share2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MessageSquare,
  Send,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Tag,
  ShieldCheck,
  Sparkles,
  Eye,
  Pin,
  Edit3,
  Trash2,
  Reply,
  Printer,
  Users,
  Award,
} from 'lucide-react';
import { TexpediaPost } from '@/lib/types/modules';
import { TEXPEDIA_CATEGORY_CONFIG } from './texpedia-data';
import { RecordAuditHistory } from '@/components/ui/RecordAuditHistory';
import { useModulePermission } from '@/hooks/use-module-permission';
import { useErpAuth } from '@/hooks/use-erp-auth';

interface PostDetailsModalProps {
  post: TexpediaPost | null;
  isOpen: boolean;
  onClose: () => void;
  onRecordView: (postId: string) => void;
  onToggleUpvote: (postId: string) => void;
  onToggleBookmark: (postId: string) => void;
  onAddComment: (postId: string, content: string, parentId?: string) => Promise<void> | void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onToggleCommentLike: (postId: string, commentId: string) => void;
  onToggleAcceptedAnswer: (postId: string, commentId: string) => void;
  onToggleVerify: (postId: string) => void;
  onTogglePin: (postId: string) => void;
  onEditPost: (post: TexpediaPost) => void;
  onDeletePost: (post: TexpediaPost) => void;
  showToast: (msg: string) => void;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function PostDetailsModal({
  post,
  isOpen,
  onClose,
  onRecordView,
  onToggleUpvote,
  onToggleBookmark,
  onAddComment,
  onDeleteComment,
  onToggleCommentLike,
  onToggleAcceptedAnswer,
  onToggleVerify,
  onTogglePin,
  onEditPost,
  onDeletePost,
  showToast,
}: PostDetailsModalProps) {
  const { user } = useErpAuth();
  const { canEdit, canDelete, canExport, canApprove, canReview, isSuperAdmin } =
    useModulePermission('texpedia');

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ id: string; authorName: string } | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [showViewersList, setShowViewersList] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  const recordedPostIdRef = useRef<string | null>(null);

  // Record a real view once each time a post is opened
  useEffect(() => {
    if (isOpen && post?.id && recordedPostIdRef.current !== post.id) {
      recordedPostIdRef.current = post.id;
      setActiveImageIndex(0);
      setReplyingTo(null);
      setShowViewersList(false);
      onRecordView(post.id);
    }
    if (!isOpen) {
      recordedPostIdRef.current = null;
    }
  }, [isOpen, post?.id, onRecordView]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isLightboxOpen) setIsLightboxOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLightboxOpen, onClose]);

  if (!isOpen || !post) return null;

  const currentUserId = user?.id || '';
  const currentUserEmail = user?.email || '';

  const categoryCfg =
    TEXPEDIA_CATEGORY_CONFIG[post.category] || TEXPEDIA_CATEGORY_CONFIG.SEWING_MACHINERY;
  const images = Array.isArray(post.images) ? post.images : [];
  const currentImage = images[activeImageIndex] || images[0];

  const hasUpvoted = Boolean(
    currentUserId && Array.isArray(post.upvotedByUserIds) && post.upvotedByUserIds.includes(currentUserId)
  );
  const isBookmarked = Boolean(
    currentUserId && Array.isArray(post.bookmarkedByUserIds) && post.bookmarkedByUserIds.includes(currentUserId)
  );
  const isPostAuthor = Boolean(
    (currentUserId && post.author?.userId && post.author.userId === currentUserId) ||
    (currentUserEmail && post.author?.email && post.author.email.toLowerCase() === currentUserEmail.toLowerCase())
  );
  const allowEditPost = Boolean(isPostAuthor);
  const allowDeletePost = Boolean(isPostAuthor);
  const allowVerifyPost = Boolean(isSuperAdmin || canApprove || canReview || canEdit);
  const allowPinPost = Boolean(isSuperAdmin || canApprove || canEdit);
  const allowAcceptAnswer = Boolean(isSuperAdmin || isPostAuthor || canApprove || canReview || canEdit);

  const viewers = Array.isArray(post.viewedByUsers) ? post.viewedByUsers : [];
  const comments = Array.isArray(post.comments) ? post.comments : [];
  const topLevelComments = comments.filter((c) => !c.parentId);
  const repliesByParent = comments.reduce<Record<string, typeof comments>>((acc, c) => {
    if (c.parentId) {
      if (!acc[c.parentId]) acc[c.parentId] = [];
      acc[c.parentId].push(c);
    }
    return acc;
  }, {});

  const handlePrevImage = () => {
    setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };

  const handleNextImage = () => {
    setActiveImageIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      await onAddComment(post.id, commentText.trim(), replyingTo?.id);
      setCommentText('');
      setReplyingTo(null);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    showToast('Link to knowledge guide copied to clipboard!');
  };

  const handlePrintGuide = () => {
    const win = window.open('', '_blank', 'width=900,height=720');
    if (!win) {
      showToast('Please allow pop-ups to print this Texpedia guide.');
      return;
    }
    const imgsHtml = images
      .map(
        (img, i) => `
        <div style="margin:12px 0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;page-break-inside:avoid;">
          <img src="${escapeHtml(img.url)}" style="width:100%;max-height:320px;object-fit:contain;background:#0f172a;" />
          <div style="padding:8px 12px;font-size:12px;background:#f8fafc;color:#334155;">
            <b>Photo ${i + 1}:</b> ${escapeHtml(img.caption || '')}
          </div>
        </div>`
      )
      .join('');
    const html = `<!doctype html><html><head><title>${escapeHtml(post.title)}</title>
      <style>body{font-family:Inter,Arial,sans-serif;padding:28px;color:#0f172a;line-height:1.55;}
      .meta{font-size:12px;color:#475569;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #e2e8f0;}
      .badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;}
      .body{white-space:pre-line;font-size:13px;background:#f8fafc;padding:16px;border-radius:8px;border:1px solid #e2e8f0;}</style>
      </head><body>
      <span class="badge">${escapeHtml(categoryCfg.label)}</span>
      ${post.isVerifiedSolution ? ' <span class="badge" style="background:#ecfdf5;color:#047857;border-color:#a7f3d0;">Verified QA Solution</span>' : ''}
      <h1 style="margin:10px 0 6px;font-size:20px;">${escapeHtml(post.title)}</h1>
      <div class="meta">Author: <b>${escapeHtml(post.author?.name || 'ERP Contributor')}</b> (${escapeHtml(post.author?.role || '')} • ${escapeHtml(post.author?.department || '')}) | Published: ${escapeHtml(post.createdAt)} | Views: ${post.viewsCount || 0} | Helpful Votes: ${post.upvotesCount || 0}</div>
      <div class="body">${escapeHtml(post.content)}</div>
      ${imgsHtml}
      <script>window.onload=function(){window.print();}</script>
      </body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-7 xl:p-8 animate-in fade-in duration-150">
      <div className="relative w-full max-w-[1600px] mx-auto bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col min-h-[calc(100vh-4rem)]">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${categoryCfg.bg} ${categoryCfg.text} ${categoryCfg.border}`}
            >
              {categoryCfg.label}
            </span>
            {post.isVerifiedSolution && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified QA Solution{post.verifiedBy ? ` • ${post.verifiedBy}` : ''}
              </span>
            )}
            {post.isPinned && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                <Pin className="w-3 h-3 fill-current" />
                Pinned Guide
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {allowVerifyPost && (
              <button
                type="button"
                onClick={() => onToggleVerify(post.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                  post.isVerifiedSolution
                    ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                    : 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50'
                }`}
                title="Verify or unverify as official factory QA solution"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{post.isVerifiedSolution ? 'Verified' : 'Verify Solution'}</span>
              </button>
            )}

            {allowPinPost && (
              <button
                type="button"
                onClick={() => onTogglePin(post.id)}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  post.isPinned
                    ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/50 dark:border-blue-800'
                    : 'text-slate-400 hover:text-slate-600 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title={post.isPinned ? 'Unpin Guide' : 'Pin Guide to Top'}
              >
                <Pin className={`w-4 h-4 ${post.isPinned ? 'fill-current' : ''}`} />
              </button>
            )}

            {allowEditPost && (
              <button
                type="button"
                onClick={() => onEditPost(post)}
                className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                title="Edit Post"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}

            {allowDeletePost && (
              <button
                type="button"
                onClick={() => onDeletePost(post)}
                className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                title="Delete Post"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            {canExport && (
              <button
                type="button"
                onClick={handlePrintGuide}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                title="Print / Export Technical Guide"
              >
                <Printer className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleBookmark(post.id)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/50 dark:border-amber-800'
                  : 'text-slate-400 hover:text-slate-600 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Post'}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Copy Share Link"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Post Title & Real Author Header */}
          <div className="space-y-3">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              {post.title}
            </h1>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {post.author?.avatarUrl ? (
                  <img
                    src={post.author.avatarUrl}
                    alt={post.author.name}
                    className="w-10 h-10 rounded-full object-cover border border-blue-200 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-800 text-sm">
                    {(post.author?.name || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5 flex-wrap">
                    <span>{post.author?.name || 'ERP Contributor'}</span>
                    {isPostAuthor && (
                      <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        Author
                      </span>
                    )}
                    {post.author?.badges?.map((b, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-medium px-2 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {post.author?.designation || post.author?.role || 'Staff'} • {post.author?.department || 'Operations'}
                    {post.editedBy && post.updatedAt ? ` • Edited by ${post.editedBy} (${post.updatedAt})` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="w-3.5 h-3.5" />
                  {post.createdAt}
                </span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setShowViewersList((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  title="See which logged-in team members viewed this guide"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{post.viewsCount || 0} views</span>
                  {viewers.length > 0 && (
                    <span className="text-[10px] font-mono text-slate-400">({viewers.length} readers)</span>
                  )}
                </button>
              </div>
            </div>

            {/* Real Logged-In Viewers List (Expandable) */}
            {showViewersList && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    Verified Readers ({viewers.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowViewersList(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                {viewers.length === 0 ? (
                  <p className="text-[11px] text-slate-400">Your view has been recorded.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {viewers.slice(0, 20).map((v) => (
                      <div
                        key={v.userId}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                      >
                        <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-[10px]">
                          {v.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{v.name}</span>
                        <span className="text-[10px] text-slate-400">({v.role})</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* MULTI-IMAGE CAROUSEL & CAPTION VIEWER */}
          {images.length > 0 && currentImage && (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-md group aspect-16/9 max-h-[460px] flex items-center justify-center">
                <img
                  src={currentImage.url}
                  alt={currentImage.caption || post.title}
                  className="w-full h-full object-contain cursor-zoom-in"
                  onClick={() => setIsLightboxOpen(true)}
                />
                {currentImage.highlightDefect && (
                  <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-rose-600/90 text-white font-bold text-xs shadow-md flex items-center gap-1.5 backdrop-blur-xs">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Defect Sample</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  className="absolute top-3 right-3 p-2 rounded-xl bg-slate-900/60 hover:bg-slate-900 text-white transition-colors cursor-pointer"
                  title="Expand Fullscreen"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevImage}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextImage}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/70 text-white text-[11px] font-mono">
                      {activeImageIndex + 1} / {images.length}
                    </div>
                  </>
                )}
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                    Photo {activeImageIndex + 1} of {images.length} Caption:
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                    {currentImage.caption || 'Visual inspection reference.'}
                  </p>
                </div>
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
                  {images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                        activeImageIndex === idx
                          ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-xs'
                          : 'border-slate-200 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                      {img.highlightDefect && (
                        <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-rose-500" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {post.tags.map((t, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                >
                  <Tag className="w-3 h-3 text-slate-400" />
                  {t}
                </span>
              ))}
            </div>
          )}

          {/* Post Content / Technical Guide */}
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Technical Guide &amp; Floor Resolution
            </h3>
            <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line font-normal">
              {post.content}
            </div>
          </div>

          {/* Per-User Helpful Vote Section (Available to ALL Logged-In Users) */}
          <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-900/60 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-xs">
                Did this solution or photo guide help your line?
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Each logged-in user can cast one real upvote to promote proven factory fixes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleUpvote(post.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer shrink-0 ${
                hasUpvoted
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${hasUpvoted ? 'fill-current' : ''}`} />
              <span>{hasUpvoted ? 'Upvoted' : 'Helpful'} ({post.upvotesCount || 0})</span>
            </button>
          </div>

          {/* Discussion, Replies & Accepted Floor Fixes */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-600" />
                <span>Discussion &amp; Floor Answers ({comments.length})</span>
              </h3>
              <span className="text-[11px] text-slate-400">Verified Multi-User Thread</span>
            </div>

            <div className="space-y-3">
              {topLevelComments.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-800">
                  No comments yet. Share your floor observation, result, or follow-up question below!
                </div>
              ) : (
                topLevelComments.map((cmt) => {
                  const liked = Boolean(
                    currentUserId && Array.isArray(cmt.likedByUserIds) && cmt.likedByUserIds.includes(currentUserId)
                  );
                  const isOwnComment = Boolean(currentUserId && cmt.authorId === currentUserId);
                  const allowDeleteComment = Boolean(isSuperAdmin || isOwnComment || isPostAuthor || canDelete);
                  const replies = repliesByParent[cmt.id] || [];

                  return (
                    <div
                      key={cmt.id}
                      className={`p-3.5 rounded-xl border space-y-2 text-xs ${
                        cmt.isAcceptedAnswer
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {cmt.authorAvatar ? (
                            <img
                              src={cmt.authorAvatar}
                              alt={cmt.authorName}
                              className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-[11px] shrink-0">
                              {(cmt.authorName || 'U').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span>{cmt.authorName}</span>
                              {isOwnComment && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 font-bold">
                                  You
                                </span>
                              )}
                              {cmt.isAcceptedAnswer && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-600 text-white">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Accepted Floor Fix
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {cmt.authorRole} • {cmt.department} • <span className="font-mono">{cmt.timestamp}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleCommentLike(post.id, cmt.id)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                              liked
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                            }`}
                            title="Like comment"
                          >
                            <ThumbsUp className={`w-3 h-3 ${liked ? 'fill-current' : ''}`} />
                            <span className="font-mono">{cmt.likesCount || 0}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setReplyingTo({ id: cmt.id, authorName: cmt.authorName })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-blue-600 text-[11px] font-semibold cursor-pointer"
                            title="Reply to comment"
                          >
                            <Reply className="w-3 h-3" />
                            <span>Reply</span>
                          </button>

                          {allowAcceptAnswer && (
                            <button
                              type="button"
                              onClick={() => onToggleAcceptedAnswer(post.id, cmt.id)}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                cmt.isAcceptedAnswer
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white dark:bg-slate-900 text-slate-400 hover:text-emerald-600 border-slate-200 dark:border-slate-700'
                              }`}
                              title={cmt.isAcceptedAnswer ? 'Unmark Accepted Fix' : 'Mark as Accepted Floor Fix'}
                            >
                              <Award className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {allowDeleteComment && (
                            <button
                              type="button"
                              onClick={() => onDeleteComment(post.id, cmt.id)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed pl-9 whitespace-pre-line">
                        {cmt.content}
                      </p>

                      {/* Threaded Replies */}
                      {replies.length > 0 && (
                        <div className="pl-9 pt-2 space-y-2 border-l-2 border-blue-200 dark:border-blue-900 ml-3">
                          {replies.map((rep) => {
                            const repLiked = Boolean(
                              currentUserId &&
                                Array.isArray(rep.likedByUserIds) &&
                                rep.likedByUserIds.includes(currentUserId)
                            );
                            const isOwnReply = Boolean(currentUserId && rep.authorId === currentUserId);
                            const canDelRep = Boolean(isSuperAdmin || isOwnReply || isPostAuthor || canDelete);

                            return (
                              <div
                                key={rep.id}
                                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                                    {rep.authorName}{' '}
                                    <span className="font-normal text-slate-400">
                                      ({rep.authorRole} • {rep.timestamp})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onToggleCommentLike(post.id, rep.id)}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                                        repLiked
                                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                                          : 'text-slate-500 border-slate-200 dark:border-slate-700'
                                      }`}
                                    >
                                      <ThumbsUp className={`w-2.5 h-2.5 ${repLiked ? 'fill-current' : ''}`} />
                                      <span>{rep.likesCount || 0}</span>
                                    </button>
                                    {canDelRep && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteComment(post.id, rep.id)}
                                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                        title="Delete reply"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <p className="text-slate-600 dark:text-slate-300 text-xs whitespace-pre-line">
                                  {rep.content}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Real Logged-In Comment Composer (No Fake Identity Inputs) */}
            <form
              onSubmit={handleCommentSubmit}
              className="p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs">
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="w-6 h-6 rounded-full object-cover border border-blue-200"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[10px]">
                      {(user?.name || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="font-bold text-slate-800 dark:text-white">
                    Commenting as {user?.name || 'Logged-in User'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    ({user?.designation || user?.role || 'Staff'} • {user?.department || 'Operations'})
                  </span>
                </div>

                {replyingTo && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                    <Reply className="w-3 h-3" />
                    <span>Replying to {replyingTo.authorName}</span>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="ml-1 hover:text-rose-600 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={
                    replyingTo
                      ? `Write your reply to ${replyingTo.authorName}...`
                      : 'Share how this solution worked on your line, ask a question, or add a technical tip...'
                  }
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white resize-none"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim() || submittingComment}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 self-end disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{replyingTo ? 'Post Reply' : 'Post Comment'}</span>
                </button>
              </div>
            </form>

            {/* Universal Audit Trail */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <RecordAuditHistory
                moduleName="Texpedia Knowledge Base"
                recordId={post.id}
                recordCode={post.title}
                data={post}
                createdBy={post.author?.name || 'ERP Contributor'}
                createdAt={post.createdAt || ''}
                lastUpdatedBy={post.editedBy || post.author?.name || 'ERP Contributor'}
                lastUpdatedAt={post.updatedAt || post.createdAt || ''}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Fullscreen Image Viewer */}
      {isLightboxOpen && currentImage && (
        <div
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-60 bg-black/90 flex flex-col items-center justify-center p-4 animate-in fade-in"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            className="absolute top-5 right-5 text-white p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={currentImage.url}
            alt={currentImage.caption}
            className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
          />
          {currentImage.caption && (
            <div className="mt-4 p-3 bg-slate-900/80 text-white text-xs max-w-xl text-center rounded-xl border border-slate-700 backdrop-blur-md">
              {currentImage.caption}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
