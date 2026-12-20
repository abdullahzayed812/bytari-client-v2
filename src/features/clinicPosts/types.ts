/** Mirrors `server/src/modules/organization-posts/domain/organization-post.types.ts`. */
export type PostStatus = 'DRAFT' | 'PUBLISHED';
export type PostFilter = 'ALL' | 'PUBLISHED' | 'DRAFT' | 'PINNED';
export type PostMediaKind = 'IMAGE' | 'VIDEO' | 'FILE';

export interface PostMedia {
  storageKey: string;
  kind: PostMediaKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** Short-lived signed URL. */
  url: string | null;
}

export interface ClinicPost {
  id: string;
  organizationId: string;
  author: { organizationId: string; name: string; logoUrl: string | null };
  title: string | null;
  body: string;
  status: PostStatus;
  pinned: boolean;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  media: PostMedia[];
  /** V36 counts "الإعجابات / التعليقات" (older servers omit them → 0). */
  likeCount?: number;
  commentCount?: number;
  /** The signed-in viewer liked it (public reads only). */
  likedByMe?: boolean;
}

export interface PostEngagement {
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}

export interface PostComment {
  id: string;
  postId: string;
  /** null on a top-level comment; the comment it answers on a reply. */
  parentId?: string | null;
  /** `ORGANIZATION` = the clinic's own reply (shown under the clinic's name). */
  authorKind?: 'USER' | 'ORGANIZATION';
  author: {
    userId: string | null;
    organizationId?: string | null;
    name: string;
    avatarUrl: string | null;
  };
  body: string;
  createdAt: string;
  /** Written by the caller as themselves (public view offers "delete"); never a clinic reply. */
  mine: boolean;
  /** Top-level comments: their replies, oldest first. */
  replies?: PostComment[];
}

export interface PostCommentPage {
  items: PostComment[];
  total: number;
  page: number;
  totalPages: number;
}

/** `public` = any signed-in user; `manage` = the clinic's "إدارة التعليقات". */
export type CommentScope = 'public' | 'manage';

export interface PostStats {
  published: number;
  drafts: number;
  pinned: number;
}

export interface PostMediaRef {
  kind: PostMediaKind;
  storageKey: string;
  fileName: string;
}

export interface PostInput {
  title?: string | null;
  body?: string;
  status?: PostStatus;
  /** Replaces the whole attachment list (order kept). */
  media?: PostMediaRef[];
}

export interface PostPage {
  items: ClinicPost[];
  total: number;
  page: number;
  totalPages: number;
  stats?: PostStats;
}

/** Same caps as the server (`organization-post.constants.ts`). */
export const POST_MEDIA_MAX = 8;
export const POST_TITLE_MAX = 140;
export const POST_BODY_MAX = 10000;
export const POST_COMMENT_MAX = 1000;
export const POST_MEDIA_LIMITS: Record<PostMediaKind, number> = {
  IMAGE: 10 * 1024 * 1024,
  VIDEO: 50 * 1024 * 1024,
  FILE: 20 * 1024 * 1024,
};
