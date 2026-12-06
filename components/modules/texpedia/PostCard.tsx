'use client';

import React from 'react';
import {
  ThumbsUp,
  MessageSquare,
  Bookmark,
  ShieldCheck,
  ArrowRight,
  Eye,
  Pin,
  Edit3,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { TexpediaPost } from '@/lib/types/modules';
import { TEXPEDIA_CATEGORY_CONFIG } from './texpedia-data';

interface PostCardProps {
  post: TexpediaPost;
  currentUserId?: string;
  currentUserEmail?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  onOpenDetails: (post: TexpediaPost) => void;
  onToggleUpvote: (postId: string) => void;
  onToggleBookmark: (postId: string) => void;
  onEdit?: (post: TexpediaPost) => void;
  onDelete?: (post: TexpediaPost) => void;
}

export function PostCard({
  post,
  currentUserId = '',
  currentUserEmail = '',
  canEdit = false,
  canDelete = false,
  onOpenDetails,
  onToggleUpvote,
  onToggleBookmark,
  onEdit,
  onDelete,
}: PostCardProps) {
  const categoryCfg =
    TEXPEDIA_CATEGORY_CONFIG[post.category] || TEXPEDIA_CATEGORY_CONFIG.SEWING_MACHINERY;
  const imageCount = post.images?.length || 0;
  const firstImage = post.images?.[0];
  const secondImage = post.images?.[1];

  const hasUpvoted = Boolean(
    currentUserId && Array.isArray(post.upvotedByUserIds) && post.upvotedByUserIds.includes(currentUserId)
  );
  const isBookmarked = Boolean(
    currentUserId && Array.isArray(post.bookmarkedByUserIds) && post.bookmarkedByUserIds.includes(currentUserId)
  );
  const isAuthor = Boolean(
    (currentUserId && post.author?.userId && post.author.userId === currentUserId) ||
    (currentUserEmail && post.author?.email && post.author.email.toLowerCase() === currentUserEmail.toLowerCase())
  );
  const allowEdit = Boolean(isAuthor && onEdit);
  const allowDelete = Boolean(isAuthor && onDelete);
  const uniqueViewers = Array.isArray(post.viewedByUsers) ? post.viewedByUsers.length : 0;
  const acceptedAnswersCount = (post.comments || []).filter((c) => c.isAcceptedAnswer).length;

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col group ${
        post.isPinned
          ? 'border-blue-300 dark:border-blue-800 ring-1 ring-blue-100 dark:ring-blue-950/60'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Card Header: Category & Real Logged-In Author */}
      <div className="p-4 sm:p-5 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {post.author?.avatarUrl ? (
            <img
              src={post.author.avatarUrl}
              alt={post.author.name}
              className="w-9 h-9 rounded-full object-cover border border-blue-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-800 text-xs">
              {(post.author?.name || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5 flex-wrap">
              <span className="truncate">{post.author?.name || 'ERP Contributor'}</span>
              {isAuthor && (
                <span className="px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[9px] font-bold">
                  You
                </span>
              )}
              {post.isVerifiedSolution && (
                <span title={post.verifiedBy ? `Verified QA Solution by ${post.verifiedBy}` : 'Verified Solution'}>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </span>
              )}
              {post.isPinned && (
                <span title="Pinned Knowledge Guide" className="text-blue-600">
                  <Pin className="w-3 h-3 fill-current shrink-0" />
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
              {post.author?.designation || post.author?.role || 'Staff'} • {post.author?.department || 'Operations'} • {post.createdAt}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${categoryCfg.bg} ${categoryCfg.text} ${categoryCfg.border}`}
          >
            {categoryCfg.label}
          </span>

          {allowEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit?.(post);
              }}
              className="p-1.5 rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
              title="Edit post"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}

          {allowDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.(post);
              }}
              className="p-1.5 rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Delete post"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(post.id);
            }}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/50 dark:border-amber-800'
                : 'text-slate-400 hover:text-slate-600 border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title={isBookmarked ? 'Remove from My Bookmarks' : 'Save to My Bookmarks'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Title & Summary */}
      <div className="px-4 sm:px-5 pb-3">
        <h2
          onClick={() => onOpenDetails(post)}
          className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors cursor-pointer leading-snug line-clamp-2"
        >
          {post.title}
        </h2>
        {post.summary && (
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
            {post.summary}
          </p>
        )}
      </div>

      {/* MULTIPLE PICTURES PREVIEW WITH CAPTIONS */}
      {imageCount > 0 && (
        <div onClick={() => onOpenDetails(post)} className="px-4 sm:px-5 pb-3 cursor-pointer">
          {imageCount === 1 ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 relative group/img">
              <div className="aspect-16/9 overflow-hidden bg-slate-900 flex items-center justify-center">
                <img
                  src={firstImage.url}
                  alt={firstImage.caption || post.title}
                  className="w-full h-full object-cover group-hover/img:scale-102 transition-transform duration-300"
                />
              </div>
              {firstImage.caption && (
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-1.5 leading-snug">
                  {firstImage.highlightDefect && (
                    <span className="font-bold text-rose-600 shrink-0">Defect:</span>
                  )}
                  <span className="line-clamp-2">{firstImage.caption}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 space-y-1.5">
              <div className="grid grid-cols-2 gap-1 relative aspect-16/9 bg-slate-900">
                <div className="relative overflow-hidden h-full">
                  <img src={firstImage.url} alt={firstImage.caption} className="w-full h-full object-cover" />
                  {firstImage.highlightDefect && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[9px] font-bold">
                      Defect
                    </span>
                  )}
                </div>
                <div className="relative overflow-hidden h-full">
                  <img
                    src={secondImage?.url || firstImage.url}
                    alt={secondImage?.caption}
                    className="w-full h-full object-cover"
                  />
                  {imageCount > 2 && (
                    <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white font-bold text-sm backdrop-blur-2xs">
                      +{imageCount - 2} More Photos
                    </div>
                  )}
                </div>
              </div>
              {firstImage.caption && (
                <div className="px-2.5 pb-2 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-1.5 leading-tight">
                  <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Photo 1:</span>
                  <span className="truncate">{firstImage.caption}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tags & Accepted Fix Pill */}
      <div className="px-4 sm:px-5 pb-3 flex flex-wrap items-center gap-1.5 mt-auto">
        {acceptedAnswersCount > 0 && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            {acceptedAnswersCount} Accepted Fix{acceptedAnswersCount > 1 ? 'es' : ''}
          </span>
        )}
        {(post.tags || []).slice(0, 3).map((tag, idx) => (
          <span
            key={idx}
            className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
          >
            #{tag}
          </span>
        ))}
        {(post.tags?.length || 0) > 3 && (
          <span className="text-[10px] text-slate-400 font-mono">+{post.tags.length - 3}</span>
        )}
      </div>

      {/* Footer Bar: Real Per-User Upvote, Comments, Real Views, Read Details */}
      <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleUpvote(post.id);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
              hasUpvoted
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 font-bold'
                : 'text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={hasUpvoted ? 'Remove your upvote' : 'Mark as helpful / Upvote'}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${hasUpvoted ? 'fill-current' : ''}`} />
            <span className="font-mono">{post.upvotesCount || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDetails(post)}
            className="flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            title="View discussion thread"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="font-mono">{post.comments?.length || 0}</span>
          </button>

          <span
            className="flex items-center gap-1 text-slate-400"
            title={uniqueViewers > 0 ? `${uniqueViewers} unique team member(s) viewed this guide` : `${post.viewsCount || 0} views`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="font-mono">{post.viewsCount || 0}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetails(post)}
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
        >
          <span>Read Solution</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
