'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Lightbulb,
  Plus,
  Search,
  ThumbsUp,
  CheckCircle2,
  BookOpen,
  Image as ImageIcon,
  ShieldCheck,
  Eye,
  AlertCircle,
} from 'lucide-react';
import { ModuleHeader } from '@/components/ui/ModuleHeader';
import { StatCard } from '@/components/ui/StatCard';
import { TexpediaPost } from '@/lib/types/modules';
import {
  INITIAL_TEXPEDIA_POSTS,
  TEXPEDIA_CATEGORY_CONFIG,
} from '../modules/texpedia/texpedia-data';
import { PostCard } from '../modules/texpedia/PostCard';
import { CreatePostModal, TexpediaPostDraft } from '../modules/texpedia/CreatePostModal';
import { PostDetailsModal } from '../modules/texpedia/PostDetailsModal';
import { useLiveModuleData } from '@/hooks/use-live-module-data';
import { useModulePermission } from '@/hooks/use-module-permission';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import {
  trackEntityCreate,
  trackEntityUpdate,
  trackEntityDelete,
} from '@/lib/services/audit-trail-service';

const STORAGE_KEY = 'erp_texpedia_posts_v1';

export function TexpediaView() {
  const { user } = useErpAuth();
  const { canCreate, canEdit, canDelete, isSuperAdmin } = useModulePermission('texpedia');

  const [activeTab, setActiveTab] = useState<'feed' | 'verified' | 'bookmarks' | 'mine'>('feed');
  const [posts, setPosts] = useLiveModuleData<TexpediaPost[]>(
    'texpedia_posts',
    INITIAL_TEXPEDIA_POSTS,
    STORAGE_KEY
  );

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<TexpediaPost | null>(null);
  const [selectedPost, setSelectedPost] = useState<TexpediaPost | null>(null);
  const [deleteConfirmPost, setDeleteConfirmPost] = useState<TexpediaPost | null>(null);
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'latest' | 'helpful' | 'discussed' | 'viewed'>('latest');

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const currentUserId = user?.id || '';
  const currentUserEmail = user?.email || '';

  // Keep selected post details synced with live updates
  useEffect(() => {
    if (selectedPost) {
      const fresh = posts.find((p) => p.id === selectedPost.id);
      if (!fresh) {
        setSelectedPost(null);
      } else if (fresh !== selectedPost) {
        setSelectedPost(fresh);
      }
    }
  }, [posts, selectedPost]);

  // Unified authoritative backend engagement helper (avoids localStorage desync & works for all roles)
  const callTexpediaApi = useCallback(
    async (payload: Record<string, any>): Promise<{ ok: boolean; data?: any; error?: string }> => {
      try {
        const res = await fetch('/api/texpedia/engage', {
          method: 'POST',
          headers: getClientAuthHeaders(true),
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          return {
            ok: false,
            error: json.error || `Request failed (HTTP ${res.status}).`,
          };
        }
        if (Array.isArray(json.posts)) {
          // Sync React state & local cache via live module event (avoids redundant /api/modules POST for Viewer roles)
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(json.posts));
            localStorage.setItem('erp_module_texpedia_posts', JSON.stringify(json.posts));
          } catch {
            // ignore quota errors
          }
          window.dispatchEvent(
            new CustomEvent('erp_module_texpedia_posts_updated', { detail: json.posts })
          );
          if ('BroadcastChannel' in window) {
            try {
              const bc = new BroadcastChannel('garments_erp_sync');
              bc.postMessage({ type: 'MODULE_DATA_UPDATED', moduleKey: 'texpedia_posts', data: json.posts });
              bc.close();
            } catch {
              // ignore broadcast error
            }
          }
        }
        return { ok: true, data: json };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Network error while syncing Texpedia.' };
      }
    },
    []
  );

  // Create OR Update Post (Server stamps real logged-in user)
  const handleSavePost = async (draft: TexpediaPostDraft, editingPostId?: string) => {
    setIsSubmittingPost(true);
    try {
      if (editingPostId) {
        const prevPost = posts.find((p) => p.id === editingPostId);
        const res = await callTexpediaApi({
          action: 'update_post',
          postId: editingPostId,
          post: draft,
        });
        if (!res.ok) {
          showToast(res.error || 'Could not update post.', 'error');
          return;
        }
        if (prevPost && res.data?.post) {
          trackEntityUpdate('TexpediaKnowledgeBase', prevPost.id, draft.title, prevPost, res.data.post, {
            userName: user?.name || 'ERP User',
            userRole: user?.role || 'USER',
            moduleName: 'Texpedia Knowledge Base',
            summary: `Updated Texpedia post "${draft.title}"`,
          });
        }
        showToast(`Updated "${draft.title}" successfully!`);
      } else {
        const res = await callTexpediaApi({
          action: 'create_post',
          post: draft,
        });
        if (!res.ok) {
          showToast(res.error || 'Could not publish post.', 'error');
          return;
        }
        if (res.data?.post) {
          trackEntityCreate('TexpediaKnowledgeBase', res.data.post.id, draft.title, res.data.post, {
            userName: user?.name || 'ERP User',
            userRole: user?.role || 'USER',
            moduleName: 'Texpedia Knowledge Base',
            summary: `Published Texpedia post "${draft.title}"`,
          });
        }
        showToast(`Published "${draft.title}" under ${user?.name || 'your account'}!`);
      }
      setIsCreateOpen(false);
      setEditingPost(null);
    } finally {
      setIsSubmittingPost(false);
    }
  };

  // Delete Post
  const handleConfirmDeletePost = async () => {
    if (!deleteConfirmPost) return;
    const target = deleteConfirmPost;
    setDeleteConfirmPost(null);
    const res = await callTexpediaApi({ action: 'delete_post', postId: target.id });
    if (!res.ok) {
      showToast(res.error || 'Could not delete post.', 'error');
      return;
    }
    trackEntityDelete('TexpediaKnowledgeBase', target.id, target.title, target, {
      userName: user?.name || 'ERP User',
      userRole: user?.role || 'USER',
      moduleName: 'Texpedia Knowledge Base',
      summary: `Deleted Texpedia post "${target.title}"`,
    });
    if (selectedPost?.id === target.id) setSelectedPost(null);
    showToast(`Deleted "${target.title}".`);
  };

  // Record Real Unique User View
  const handleRecordView = useCallback(
    async (postId: string) => {
      await callTexpediaApi({ action: 'view', postId });
    },
    [callTexpediaApi]
  );

  // Per-User Upvote
  const handleToggleUpvote = async (postId: string) => {
    const res = await callTexpediaApi({ action: 'toggle_upvote', postId });
    if (!res.ok) showToast(res.error || 'Could not update vote.', 'error');
  };

  // Per-User Bookmark
  const handleToggleBookmark = async (postId: string) => {
    const res = await callTexpediaApi({ action: 'toggle_bookmark', postId });
    if (!res.ok) {
      showToast(res.error || 'Could not update bookmark.', 'error');
      return;
    }
    showToast(res.data?.bookmarked ? 'Saved to My Bookmarks' : 'Removed from My Bookmarks');
  };

  // Real Logged-In Comment / Reply
  const handleAddComment = async (postId: string, content: string, parentId?: string) => {
    const res = await callTexpediaApi({ action: 'add_comment', postId, content, parentId });
    if (!res.ok) {
      showToast(res.error || 'Could not post comment.', 'error');
      return;
    }
    showToast(parentId ? 'Reply posted!' : 'Comment posted!');
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const res = await callTexpediaApi({ action: 'delete_comment', postId, commentId });
    if (!res.ok) {
      showToast(res.error || 'Could not delete comment.', 'error');
      return;
    }
    showToast('Comment removed.');
  };

  const handleToggleCommentLike = async (postId: string, commentId: string) => {
    const res = await callTexpediaApi({ action: 'toggle_comment_like', postId, commentId });
    if (!res.ok) showToast(res.error || 'Could not update comment like.', 'error');
  };

  const handleToggleAcceptedAnswer = async (postId: string, commentId: string) => {
    const res = await callTexpediaApi({ action: 'toggle_accepted_answer', postId, commentId });
    if (!res.ok) {
      showToast(res.error || 'Could not mark accepted fix.', 'error');
      return;
    }
    showToast('Updated Accepted Floor Fix status.');
  };

  const handleToggleVerify = async (postId: string) => {
    const res = await callTexpediaApi({ action: 'toggle_verify', postId });
    if (!res.ok) {
      showToast(res.error || 'Could not update verification status.', 'error');
      return;
    }
    showToast(
      res.data?.post?.isVerifiedSolution
        ? 'Marked as Verified QA Solution!'
        : 'Removed Verified QA Solution badge.'
    );
  };

  const handleTogglePin = async (postId: string) => {
    const res = await callTexpediaApi({ action: 'toggle_pin', postId });
    if (!res.ok) {
      showToast(res.error || 'Could not update pin status.', 'error');
      return;
    }
    showToast(res.data?.post?.isPinned ? 'Pinned to top of feed.' : 'Unpinned post.');
  };

  // Per-User Counts & KPIs
  const verifiedCount = posts.filter((p) => p.isVerifiedSolution).length;
  const myBookmarksCount = posts.filter(
    (p) => currentUserId && Array.isArray(p.bookmarkedByUserIds) && p.bookmarkedByUserIds.includes(currentUserId)
  ).length;
  const myPostsCount = posts.filter(
    (p) =>
      (currentUserId && p.author?.userId === currentUserId) ||
      (currentUserEmail && p.author?.email?.toLowerCase() === currentUserEmail.toLowerCase())
  ).length;
  const totalPhotosCount = posts.reduce((acc, p) => acc + (p.images?.length || 0), 0);
  const totalUpvotes = posts.reduce((acc, p) => acc + (p.upvotesCount || 0), 0);
  const totalViews = posts.reduce((acc, p) => acc + (p.viewsCount || 0), 0);

  // Filtered & Sorted Posts (Pinned always first)
  const filteredPosts = posts
    .filter((p) => {
      if (activeTab === 'verified' && !p.isVerifiedSolution) return false;
      if (activeTab === 'bookmarks') {
        if (!currentUserId || !Array.isArray(p.bookmarkedByUserIds) || !p.bookmarkedByUserIds.includes(currentUserId)) {
          return false;
        }
      }
      if (activeTab === 'mine') {
        const isMine =
          (currentUserId && p.author?.userId === currentUserId) ||
          (currentUserEmail && p.author?.email?.toLowerCase() === currentUserEmail.toLowerCase());
        if (!isMine) return false;
      }

      const matchesCategory = selectedCategory === 'ALL' || p.category === selectedCategory;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q === '' ||
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        (p.author?.name || '').toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (p.images || []).some((img) => (img.caption || '').toLowerCase().includes(q));

      return matchesCategory && matchesSearch;
    })
    .sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      if (sortBy === 'helpful') return (b.upvotesCount || 0) - (a.upvotesCount || 0);
      if (sortBy === 'viewed') return (b.viewsCount || 0) - (a.viewsCount || 0);
      if (sortBy === 'discussed') return (b.comments?.length || 0) - (a.comments?.length || 0);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-16 sm:top-5 inset-x-3 sm:inset-x-auto sm:right-5 z-60 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <ModuleHeader
        title="Texpedia Knowledge Base"
        activeView={activeTab === 'feed' ? 'list' : activeTab}
        onViewChange={(mode) => setActiveTab(mode as 'feed' | 'verified' | 'bookmarks' | 'mine')}
        customTabs={[
          { id: 'feed', label: 'Knowledge Feed', count: posts.length },
          { id: 'verified', label: 'Verified Solutions', count: verifiedCount },
          { id: 'bookmarks', label: 'My Bookmarks', count: myBookmarksCount },
          { id: 'mine', label: 'My Posts', count: myPostsCount },
        ]}
      />

      {/* TOP HERO KPI STATS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Knowledge Guides"
          value={posts.length}
          subtitle={`${verifiedCount} Verified QA Solutions`}
          icon={<BookOpen className="w-5 h-5" />}
          tone="blue"
        />
        <StatCard
          title="Total Views"
          value={totalViews.toLocaleString()}
          subtitle="Real Unique User Reads"
          icon={<Eye className="w-5 h-5" />}
          tone="emerald"
        />
        <StatCard
          title="Captioned Photos"
          value={totalPhotosCount}
          subtitle="Visual Defect References"
          icon={<ImageIcon className="w-5 h-5" />}
          tone="indigo"
        />
        <StatCard
          title="Helpful Peer Votes"
          value={totalUpvotes}
          subtitle="Verified Multi-User Upvotes"
          icon={<ThumbsUp className="w-5 h-5" />}
          tone="rose"
        />
      </div>

      {/* Knowledge Sharing Callout Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
              Factory Knowledge Hub
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 font-semibold">
              Signed in as {user?.name || 'ERP User'} ({user?.role || 'Staff'})
            </span>
          </div>
          <h2 className="text-lg font-bold text-white">
            Have you solved a tough fabric, wash, or sewing defect?
          </h2>
          <p className="text-xs text-blue-200 max-w-2xl leading-relaxed">
            Publish guides under your verified ERP profile with compressed before/after photos, live peer comments, threaded replies, accepted floor fixes, and real reader tracking.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setEditingPost(null);
              setIsCreateOpen(true);
            }}
            className="px-5 py-2.5 bg-blue-500 hover:bg-blue-400 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Share Knowledge / Create Post</span>
          </button>
        )}
      </div>

      {/* SEARCH, CATEGORY PILLS & SORT CONTROLS */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search problem, needle size, fabric type, photo caption, or author..."
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 shrink-0 font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white cursor-pointer"
            >
              <option value="latest">Latest Published</option>
              <option value="helpful">Most Helpful (Upvotes)</option>
              <option value="viewed">Most Viewed</option>
              <option value="discussed">Most Discussion</option>
            </select>
          </div>
        </div>

        {/* Category Pills Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 text-xs">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-colors shrink-0 cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-blue-600 text-white font-semibold shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            All Topics ({posts.length})
          </button>
          {Object.entries(TEXPEDIA_CATEGORY_CONFIG).map(([key, cfg]) => {
            const count = posts.filter((p) => p.category === key).length;
            const isSelected = selectedCategory === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedCategory(key)}
                className={`px-3 py-1.5 rounded-xl font-medium transition-colors shrink-0 cursor-pointer border ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 font-semibold shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{cfg.label}</span>
                <span className="ml-1.5 text-[10px] opacity-75 font-mono">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* POSTS GRID */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
          <Lightbulb className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 dark:text-white text-sm">
            {activeTab === 'bookmarks'
              ? 'You have no bookmarked guides yet'
              : activeTab === 'mine'
              ? 'You have not published any Texpedia posts yet'
              : 'No knowledge guides match your criteria'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {activeTab === 'bookmarks'
              ? 'Click the bookmark icon on any post to save it to your personal reading list.'
              : 'Adjust your filters or publish a new visual solution under your account.'}
          </p>
          {canCreate && activeTab !== 'bookmarks' && (
            <button
              type="button"
              onClick={() => {
                setEditingPost(null);
                setIsCreateOpen(true);
              }}
              className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-xl hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Knowledge Post</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-in fade-in duration-200">
          {filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              currentUserEmail={currentUserEmail}
              onOpenDetails={(p) => setSelectedPost(p)}
              onToggleUpvote={handleToggleUpvote}
              onToggleBookmark={handleToggleBookmark}
              onEdit={(p) => {
                setEditingPost(p);
                setIsCreateOpen(true);
              }}
              onDelete={(p) => setDeleteConfirmPost(p)}
            />
          ))}
        </div>
      )}

      {/* CREATE / EDIT POST MODAL */}
      <CreatePostModal
        isOpen={isCreateOpen}
        editingPost={editingPost}
        isSubmitting={isSubmittingPost}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingPost(null);
        }}
        onSubmit={handleSavePost}
        showToast={(m) => showToast(m)}
      />

      {/* POST DETAILS & REAL MULTI-USER ENGAGEMENT MODAL */}
      <PostDetailsModal
        post={selectedPost}
        isOpen={!!selectedPost}
        onClose={() => setSelectedPost(null)}
        onRecordView={handleRecordView}
        onToggleUpvote={handleToggleUpvote}
        onToggleBookmark={handleToggleBookmark}
        onAddComment={handleAddComment}
        onDeleteComment={handleDeleteComment}
        onToggleCommentLike={handleToggleCommentLike}
        onToggleAcceptedAnswer={handleToggleAcceptedAnswer}
        onToggleVerify={handleToggleVerify}
        onTogglePin={handleTogglePin}
        onEditPost={(p) => {
          setEditingPost(p);
          setIsCreateOpen(true);
        }}
        onDeletePost={(p) => setDeleteConfirmPost(p)}
        showToast={(m) => showToast(m)}
      />

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmPost && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Delete Texpedia Post?
                </h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    &ldquo;{deleteConfirmPost.title}&rdquo;
                  </span>
                  ? All comments and photos on this post will also be removed.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmPost(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePost}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete Post
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
