import { apiClient } from '@/services/api';
import type { PresignedUpload } from '@/services/files/types';

import type {
  ClinicPost,
  CommentScope,
  PostComment,
  PostCommentPage,
  PostEngagement,
  PostFilter,
  PostInput,
  PostMediaKind,
  PostPage,
  PostStats,
} from './types';

const manage = (orgId: string) => `/organizations/${orgId}/posts`;
const pub = (orgId: string) => `/organizations/${orgId}/public-posts`;

async function page(
  url: string,
  params: Record<string, string | number | undefined>,
): Promise<PostPage> {
  const env = await apiClient.requestEnvelope<ClinicPost[]>({ method: 'GET', url, params });
  const meta = (env.meta ?? {}) as {
    page?: number;
    total?: number;
    totalPages?: number;
    stats?: PostStats;
  };
  return {
    items: env.data,
    page: meta.page ?? Number(params.page ?? 1),
    total: meta.total ?? env.data.length,
    totalPages: meta.totalPages ?? 1,
    stats: meta.stats,
  };
}

/**
 * Clinic posts — management (`organization.post.manage`, CLINIC only) and the
 * public clinic-profile feed (published posts of an active clinic). Every rule
 * is enforced server-side; this module only calls it.
 */
export const clinicPostsApi = {
  list: (
    orgId: string,
    p: { filter: PostFilter; search?: string; page: number; pageSize: number },
  ) =>
    page(manage(orgId), {
      filter: p.filter,
      search: p.search || undefined,
      page: p.page,
      pageSize: p.pageSize,
    }),
  get: (orgId: string, postId: string) => apiClient.get<ClinicPost>(`${manage(orgId)}/${postId}`),
  create: (orgId: string, input: PostInput) => apiClient.post<ClinicPost>(manage(orgId), input),
  update: (orgId: string, postId: string, input: PostInput) =>
    apiClient.patch<ClinicPost>(`${manage(orgId)}/${postId}`, input),
  pin: (orgId: string, postId: string, pinned: boolean) =>
    apiClient.post<ClinicPost>(`${manage(orgId)}/${postId}/pin`, { pinned }),
  remove: (orgId: string, postId: string) =>
    apiClient.delete<{ id: string; deleted: boolean }>(`${manage(orgId)}/${postId}`),
  presign: (
    orgId: string,
    input: { kind: PostMediaKind; filename: string; mimeType: string; size: number },
  ) => apiClient.post<PresignedUpload>(`${manage(orgId)}/media-upload-url`, input),
  publicList: (orgId: string, p: { page: number; pageSize: number }) =>
    page(pub(orgId), { page: p.page, pageSize: p.pageSize }),
  publicGet: (orgId: string, postId: string) =>
    apiClient.get<ClinicPost>(`${pub(orgId)}/${postId}`),

  // --- likes & comments ---
  like: (orgId: string, postId: string) =>
    apiClient.post<PostEngagement>(`${pub(orgId)}/${postId}/like`),
  unlike: (orgId: string, postId: string) =>
    apiClient.delete<PostEngagement>(`${pub(orgId)}/${postId}/like`),
  comments: async (
    orgId: string,
    postId: string,
    scope: CommentScope,
    p: { page: number; pageSize: number },
  ): Promise<PostCommentPage> => {
    const url = `${scope === 'manage' ? manage(orgId) : pub(orgId)}/${postId}/comments`;
    const env = await apiClient.requestEnvelope<PostComment[]>({ method: 'GET', url, params: p });
    const meta = (env.meta ?? {}) as { page?: number; total?: number; totalPages?: number };
    return {
      items: env.data,
      page: meta.page ?? p.page,
      total: meta.total ?? env.data.length,
      totalPages: meta.totalPages ?? 1,
    };
  },
  addComment: (orgId: string, postId: string, body: string) =>
    apiClient.post<PostComment>(`${pub(orgId)}/${postId}/comments`, { body }),
  /** "رد" — the clinic answers a comment under its own name (`organization.post.manage`). */
  replyAsClinic: (orgId: string, postId: string, commentId: string, body: string) =>
    apiClient.post<PostComment>(`${manage(orgId)}/${postId}/comments/${commentId}/replies`, {
      body,
    }),
  /** `public` = the caller's own comment; `manage` = any comment (clinic moderation). */
  deleteComment: (orgId: string, postId: string, commentId: string, scope: CommentScope) =>
    apiClient.delete<{ id: string; deleted: boolean }>(
      `${scope === 'manage' ? manage(orgId) : pub(orgId)}/${postId}/comments/${commentId}`,
    ),
};

export const clinicPostKeys = {
  all: ['clinic-posts'] as const,
  org: (orgId: string) => [...clinicPostKeys.all, orgId] as const,
  manage: (orgId: string, filter: PostFilter, search: string) =>
    [...clinicPostKeys.org(orgId), 'manage', filter, search] as const,
  detail: (orgId: string, postId: string) =>
    [...clinicPostKeys.org(orgId), 'detail', postId] as const,
  publicList: (orgId: string) => [...clinicPostKeys.org(orgId), 'public'] as const,
  publicDetail: (orgId: string, postId: string) =>
    [...clinicPostKeys.org(orgId), 'public', postId] as const,
  comments: (orgId: string, postId: string, scope: CommentScope) =>
    [...clinicPostKeys.org(orgId), 'comments', postId, scope] as const,
};
