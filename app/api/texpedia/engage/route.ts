import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAuth, hasModulePermissionForUser } from '@/lib/auth/server-auth';
import { isAdminRole } from '@/lib/auth/jwt';
import { TexpediaComment, TexpediaPost } from '@/lib/types/modules';
import { UserStorageManager } from '@/lib/auth/user-storage';

export const dynamic = 'force-dynamic';

const MODULE_KEY = 'texpedia_posts';

function formatNow(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 16);
}

/**
 * Authoritative multi-user Texpedia Knowledge Base engagement & moderation API.
 * All user attribution (authorId, name, role, department, avatar) is stamped server-side
 * from the verified JWT session — preventing identity spoofing while allowing every
 * authenticated user (including Viewers) to record real views, likes, bookmarks, and comments.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    await erpStore.waitForReady();

    const sessionUser = auth.user;
    const storedProfile = UserStorageManager.findById(sessionUser.id);
    const actorId = sessionUser.id;
    const actorName = storedProfile?.name || sessionUser.name || 'ERP User';
    const actorRole = storedProfile?.designation || storedProfile?.role || sessionUser.role || 'Staff';
    const actorDept = storedProfile?.department || sessionUser.department || 'Operations';
    const actorAvatar = storedProfile?.avatarUrl || sessionUser.avatarUrl;
    const actorEmail = storedProfile?.email || sessionUser.email;
    const isAdmin = Boolean(sessionUser.isSuperAdmin || isAdminRole(sessionUser.role));

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '').trim();
    const postId = String(body.postId || '').trim();

    const currentPosts = erpStore.getModuleData<TexpediaPost[]>(MODULE_KEY, []);
    const posts: TexpediaPost[] = Array.isArray(currentPosts) ? [...currentPosts] : [];

    // CREATE POST (author strictly stamped from logged-in user)
    if (action === 'create_post') {
      if (!isAdmin && !hasModulePermissionForUser(sessionUser, 'texpedia', 'create')) {
        return NextResponse.json(
          { success: false, error: 'RBAC Forbidden: You do not have permission to publish Texpedia posts.' },
          { status: 403 }
        );
      }

      const incoming = body.post || {};
      const title = String(incoming.title || '').trim();
      const content = String(incoming.content || '').trim();
      if (!title || !content) {
        return NextResponse.json(
          { success: false, error: 'Post title and technical content are required.' },
          { status: 400 }
        );
      }

      const nowStr = formatNow();
      const nowIso = new Date().toISOString();
      const newPost: TexpediaPost = {
        id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        category: incoming.category || 'SEWING_MACHINERY',
        tags: Array.isArray(incoming.tags) && incoming.tags.length > 0 ? incoming.tags : ['Knowledge Base'],
        summary:
          String(incoming.summary || '').trim() ||
          (content.length > 150 ? `${content.slice(0, 150)}...` : content),
        content,
        author: {
          userId: actorId,
          name: actorName,
          email: actorEmail,
          role: actorRole,
          designation: storedProfile?.designation || undefined,
          department: actorDept,
          avatarUrl: actorAvatar || undefined,
          badges: isAdmin ? ['Verified Admin'] : ['Contributor'],
        },
        images: Array.isArray(incoming.images) ? incoming.images : [],
        upvotesCount: 0,
        upvotedByUserIds: [],
        bookmarkedByUserIds: [],
        isVerifiedSolution: false,
        isPinned: false,
        viewsCount: 1,
        viewedByUsers: [
          {
            userId: actorId,
            name: actorName,
            role: actorRole,
            department: actorDept,
            viewedAt: nowIso,
          },
        ],
        createdAt: nowStr,
        updatedAt: nowStr,
        comments: [],
      };

      const nextPosts = [newPost, ...posts];
      erpStore.saveModuleData(MODULE_KEY, nextPosts, sessionUser);
      return NextResponse.json({ success: true, post: newPost, posts: nextPosts }, { status: 201 });
    }

    // All remaining actions target an existing post
    const idx = posts.findIndex((p) => p.id === postId);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'Texpedia post not found.' }, { status: 404 });
    }

    const post = { ...posts[idx] };
    const isPostAuthor = Boolean(
      (post.author?.userId && post.author.userId === actorId) ||
      (post.author?.email && actorEmail && post.author.email.toLowerCase() === actorEmail.toLowerCase())
    );

    if (action === 'update_post') {
      if (!isPostAuthor) {
        return NextResponse.json(
          { success: false, error: 'Only the user who created this post can edit it.' },
          { status: 403 }
        );
      }

      const incoming = body.post || {};
      const title = String(incoming.title || post.title).trim();
      const content = String(incoming.content || post.content).trim();
      if (!title || !content) {
        return NextResponse.json({ success: false, error: 'Title and content cannot be empty.' }, { status: 400 });
      }

      post.title = title;
      post.category = incoming.category || post.category;
      post.tags = Array.isArray(incoming.tags) ? incoming.tags : post.tags;
      post.summary =
        String(incoming.summary ?? '').trim() ||
        (content.length > 150 ? `${content.slice(0, 150)}...` : content);
      post.content = content;
      post.images = Array.isArray(incoming.images) ? incoming.images : post.images;
      post.updatedAt = formatNow();
      post.editedBy = actorName;

      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    if (action === 'delete_post') {
      if (!isPostAuthor) {
        return NextResponse.json(
          { success: false, error: 'Only the user who created this post can delete it.' },
          { status: 403 }
        );
      }

      const nextPosts = posts.filter((p) => p.id !== postId);
      erpStore.saveModuleData(MODULE_KEY, nextPosts, sessionUser);
      return NextResponse.json({ success: true, deletedId: postId, posts: nextPosts });
    }

    if (action === 'view') {
      const existingViewers = Array.isArray(post.viewedByUsers) ? [...post.viewedByUsers] : [];
      const existingIdx = existingViewers.findIndex((v) => v.userId === actorId);
      const nowIso = new Date().toISOString();

      if (existingIdx >= 0) {
        existingViewers[existingIdx] = {
          ...existingViewers[existingIdx],
          name: actorName,
          role: actorRole,
          department: actorDept,
          viewedAt: nowIso,
        };
      } else {
        existingViewers.unshift({
          userId: actorId,
          name: actorName,
          role: actorRole,
          department: actorDept,
          viewedAt: nowIso,
        });
        post.viewsCount = Math.max(Number(post.viewsCount || 0) + 1, existingViewers.length);
      }

      post.viewedByUsers = existingViewers.slice(0, 200);
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    if (action === 'toggle_upvote') {
      const voters = Array.isArray(post.upvotedByUserIds) ? [...post.upvotedByUserIds] : [];
      const alreadyVoted = voters.includes(actorId);
      const nextVoters = alreadyVoted ? voters.filter((id) => id !== actorId) : [...voters, actorId];
      // Preserve any legacy pre-existing baseline votes while tracking real per-user delta accurately
      const baseline = Math.max(0, Number(post.upvotesCount || 0) - voters.length);
      post.upvotedByUserIds = nextVoters;
      post.upvotesCount = Math.max(0, baseline + nextVoters.length);
      delete post.hasUpvoted;

      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, voted: !alreadyVoted, post, posts });
    }

    if (action === 'toggle_bookmark') {
      const bookmarkers = Array.isArray(post.bookmarkedByUserIds) ? [...post.bookmarkedByUserIds] : [];
      const alreadySaved = bookmarkers.includes(actorId);
      post.bookmarkedByUserIds = alreadySaved
        ? bookmarkers.filter((id) => id !== actorId)
        : [...bookmarkers, actorId];
      delete post.isBookmarked;

      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, bookmarked: !alreadySaved, post, posts });
    }

    if (action === 'add_comment') {
      const text = String(body.content || '').trim();
      if (!text) {
        return NextResponse.json({ success: false, error: 'Comment text is required.' }, { status: 400 });
      }
      const parentId = typeof body.parentId === 'string' && body.parentId.trim() ? body.parentId.trim() : undefined;

      const newComment: TexpediaComment = {
        id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: actorId,
        authorName: actorName,
        authorRole: actorRole,
        authorEmail: actorEmail,
        authorAvatar: actorAvatar || undefined,
        department: actorDept,
        timestamp: formatNow(),
        content: text,
        parentId,
        likesCount: 0,
        likedByUserIds: [],
        isAcceptedAnswer: false,
      };

      post.comments = [...(Array.isArray(post.comments) ? post.comments : []), newComment];
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, comment: newComment, post, posts }, { status: 201 });
    }

    if (action === 'delete_comment') {
      const commentId = String(body.commentId || '').trim();
      const comments = Array.isArray(post.comments) ? post.comments : [];
      const target = comments.find((c) => c.id === commentId);
      if (!target) {
        return NextResponse.json({ success: false, error: 'Comment not found.' }, { status: 404 });
      }
      const isCommentAuthor = Boolean(target.authorId && target.authorId === actorId);
      if (
        !isAdmin &&
        !isCommentAuthor &&
        !isPostAuthor &&
        !hasModulePermissionForUser(sessionUser, 'texpedia', 'delete')
      ) {
        return NextResponse.json(
          { success: false, error: 'You can only delete your own comments unless you are an Admin.' },
          { status: 403 }
        );
      }

      // Remove the comment and any direct replies to it
      post.comments = comments.filter((c) => c.id !== commentId && c.parentId !== commentId);
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    if (action === 'toggle_comment_like') {
      const commentId = String(body.commentId || '').trim();
      const comments = Array.isArray(post.comments) ? [...post.comments] : [];
      const cIdx = comments.findIndex((c) => c.id === commentId);
      if (cIdx === -1) {
        return NextResponse.json({ success: false, error: 'Comment not found.' }, { status: 404 });
      }
      const cmt = { ...comments[cIdx] };
      const likers = Array.isArray(cmt.likedByUserIds) ? [...cmt.likedByUserIds] : [];
      const alreadyLiked = likers.includes(actorId);
      const nextLikers = alreadyLiked ? likers.filter((id) => id !== actorId) : [...likers, actorId];
      const baseline = Math.max(0, Number(cmt.likesCount || 0) - likers.length);
      cmt.likedByUserIds = nextLikers;
      cmt.likesCount = Math.max(0, baseline + nextLikers.length);

      comments[cIdx] = cmt;
      post.comments = comments;
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    if (action === 'toggle_accepted_answer') {
      if (
        !isAdmin &&
        !isPostAuthor &&
        !hasModulePermissionForUser(sessionUser, 'texpedia', ['approve', 'review', 'edit'])
      ) {
        return NextResponse.json(
          { success: false, error: 'Only the post author, QA Reviewer, or Admin can mark an accepted answer.' },
          { status: 403 }
        );
      }
      const commentId = String(body.commentId || '').trim();
      const comments = Array.isArray(post.comments) ? post.comments : [];
      post.comments = comments.map((c) =>
        c.id === commentId ? { ...c, isAcceptedAnswer: !c.isAcceptedAnswer } : c
      );
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    if (action === 'toggle_verify') {
      if (!isAdmin && !hasModulePermissionForUser(sessionUser, 'texpedia', ['approve', 'review', 'edit'])) {
        return NextResponse.json(
          { success: false, error: 'Only QA Reviewers or Administrators can verify a Texpedia solution.' },
          { status: 403 }
        );
      }
      post.isVerifiedSolution = !post.isVerifiedSolution;
      post.verifiedBy = post.isVerifiedSolution ? actorName : undefined;
      post.verifiedAt = post.isVerifiedSolution ? formatNow() : undefined;
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    if (action === 'toggle_pin') {
      if (!isAdmin && !hasModulePermissionForUser(sessionUser, 'texpedia', ['edit', 'approve'])) {
        return NextResponse.json(
          { success: false, error: 'Only authorized editors or Administrators can pin posts.' },
          { status: 403 }
        );
      }
      post.isPinned = !post.isPinned;
      posts[idx] = post;
      erpStore.saveModuleData(MODULE_KEY, posts, sessionUser);
      return NextResponse.json({ success: true, post, posts });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to process Texpedia action.' },
      { status: 500 }
    );
  }
}
