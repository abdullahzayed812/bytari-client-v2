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
}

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
export const POST_MEDIA_LIMITS: Record<PostMediaKind, number> = {
  IMAGE: 10 * 1024 * 1024,
  VIDEO: 50 * 1024 * 1024,
  FILE: 20 * 1024 * 1024,
};
