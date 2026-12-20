import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import type { ApiError } from '@/services/api';

import { clinicPostKeys, clinicPostsApi } from './api';
import type {
  ClinicPost,
  CommentScope,
  PostComment,
  PostCommentPage,
  PostEngagement,
  PostFilter,
  PostInput,
  PostPage,
} from './types';

const PAGE_SIZE = 10;

function flatten(data: InfiniteData<PostPage> | undefined): ClinicPost[] {
  return data?.pages.flatMap((p) => p.items) ?? [];
}

/** The clinic's own posts (management) with the hero stats. */
export function useClinicPosts(
  orgId: string,
  p: { filter: PostFilter; search?: string; enabled?: boolean },
) {
  const search = p.search?.trim() ?? '';
  const q = useInfiniteQuery<
    PostPage,
    ApiError,
    InfiniteData<PostPage>,
    ReturnType<typeof clinicPostKeys.manage>,
    number
  >({
    queryKey: clinicPostKeys.manage(orgId, p.filter, search),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      clinicPostsApi.list(orgId, {
        filter: p.filter,
        search,
        page: pageParam,
        pageSize: PAGE_SIZE,
      }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: Boolean(orgId) && (p.enabled ?? true),
  });
  const posts = useMemo(() => flatten(q.data), [q.data]);
  const stats = q.data?.pages[0]?.stats ?? null;
  return { ...q, posts, stats };
}

/** The public feed of a clinic profile (published only; pinned first, newest next). */
export function usePublicClinicPosts(orgId: string, enabled = true, pageSize = PAGE_SIZE) {
  const q = useInfiniteQuery<
    PostPage,
    ApiError,
    InfiniteData<PostPage>,
    readonly unknown[],
    number
  >({
    queryKey: [...clinicPostKeys.publicList(orgId), pageSize],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => clinicPostsApi.publicList(orgId, { page: pageParam, pageSize }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: Boolean(orgId) && enabled,
    staleTime: 30_000,
  });
  const posts = useMemo(() => flatten(q.data), [q.data]);
  const total = q.data?.pages[0]?.total ?? 0;
  return { ...q, posts, total };
}

export function usePublicClinicPost(orgId: string, postId: string | undefined) {
  return useQuery<ClinicPost, ApiError>({
    queryKey: clinicPostKeys.publicDetail(orgId, postId ?? 'none'),
    queryFn: () => clinicPostsApi.publicGet(orgId, postId as string),
    enabled: Boolean(orgId && postId),
  });
}

export function useClinicPost(orgId: string, postId: string | undefined) {
  return useQuery<ClinicPost, ApiError>({
    queryKey: clinicPostKeys.detail(orgId, postId ?? 'none'),
    queryFn: () => clinicPostsApi.get(orgId, postId as string),
    enabled: Boolean(orgId && postId),
  });
}

export function useClinicPostMutations(orgId: string) {
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: clinicPostKeys.org(orgId) });
  const create = useMutation<ClinicPost, ApiError, PostInput>({
    mutationFn: (input) => clinicPostsApi.create(orgId, input),
    onSuccess: done,
  });
  const update = useMutation<ClinicPost, ApiError, { postId: string; input: PostInput }>({
    mutationFn: ({ postId, input }) => clinicPostsApi.update(orgId, postId, input),
    onSuccess: done,
  });
  const pin = useMutation<ClinicPost, ApiError, { postId: string; pinned: boolean }>({
    mutationFn: ({ postId, pinned }) => clinicPostsApi.pin(orgId, postId, pinned),
    onSuccess: done,
  });
  const remove = useMutation<{ id: string; deleted: boolean }, ApiError, string>({
    mutationFn: (postId) => clinicPostsApi.remove(orgId, postId),
    onSuccess: done,
  });
  return { create, update, pin, remove };
}

/**
 * Patch every cached copy of one post (management + public lists and details;
 * never the comment caches that share the organization prefix).
 */
function patchPostEverywhere(
  qc: ReturnType<typeof useQueryClient>,
  orgId: string,
  postId: string,
  patch: (p: ClinicPost) => Partial<ClinicPost>,
) {
  const apply = (p: ClinicPost) => (p.id === postId ? { ...p, ...patch(p) } : p);
  qc.setQueriesData<InfiniteData<PostPage> | ClinicPost>(
    {
      queryKey: clinicPostKeys.org(orgId),
      predicate: (query) => query.queryKey[2] !== 'comments',
    },
    (old) => {
      if (!old) return old;
      if ('pages' in old) {
        return { ...old, pages: old.pages.map((pg) => ({ ...pg, items: pg.items.map(apply) })) };
      }
      return apply(old);
    },
  );
}

/** "إعجاب" toggle — optimistic, rolled back by a refetch on failure. */
export function useTogglePostLike(orgId: string) {
  const qc = useQueryClient();
  return useMutation<
    PostEngagement,
    ApiError,
    { postId: string; liked: boolean; base: PostEngagement }
  >({
    mutationFn: ({ postId, liked }) =>
      liked ? clinicPostsApi.like(orgId, postId) : clinicPostsApi.unlike(orgId, postId),
    onMutate: ({ postId, liked, base }) => {
      patchPostEverywhere(qc, orgId, postId, () => ({
        likedByMe: liked,
        likeCount: Math.max(0, base.likeCount + (liked === base.likedByMe ? 0 : liked ? 1 : -1)),
      }));
    },
    onSuccess: (e, { postId }) => patchPostEverywhere(qc, orgId, postId, () => e),
    onError: () => void qc.invalidateQueries({ queryKey: clinicPostKeys.org(orgId) }),
  });
}

const COMMENTS_PAGE = 30;

/** A post's comments (oldest first), public or the clinic's "إدارة التعليقات". */
export function usePostComments(
  orgId: string,
  postId: string | null,
  scope: CommentScope,
  enabled = true,
) {
  const q = useInfiniteQuery<
    PostCommentPage,
    ApiError,
    InfiniteData<PostCommentPage>,
    readonly unknown[],
    number
  >({
    queryKey: clinicPostKeys.comments(orgId, postId ?? 'none', scope),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      clinicPostsApi.comments(orgId, postId as string, scope, {
        page: pageParam,
        pageSize: COMMENTS_PAGE,
      }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: Boolean(orgId && postId) && enabled,
  });
  const comments = useMemo<PostComment[]>(
    () => q.data?.pages.flatMap((p) => p.items) ?? [],
    [q.data],
  );
  const total = q.data?.pages[0]?.total ?? 0;
  return { ...q, comments, total };
}

export function usePostCommentMutations(orgId: string, postId: string | null, scope: CommentScope) {
  const qc = useQueryClient();
  const refresh = (delta: number) => {
    void qc.invalidateQueries({ queryKey: [...clinicPostKeys.org(orgId), 'comments', postId] });
    // keep the card counts in step without refetching the feed
    if (postId) {
      patchPostEverywhere(qc, orgId, postId, (p) => ({
        commentCount: Math.max(0, (p.commentCount ?? 0) + delta),
      }));
    }
  };
  const add = useMutation<PostComment, ApiError, string>({
    mutationFn: (body) => clinicPostsApi.addComment(orgId, postId as string, body),
    onSuccess: () => refresh(1),
  });
  // A deleted comment takes its replies with it (the server cascades).
  const remove = useMutation<{ id: string; deleted: boolean }, ApiError, PostComment>({
    mutationFn: (comment) =>
      clinicPostsApi.deleteComment(orgId, postId as string, comment.id, scope),
    onSuccess: (_r, comment) => refresh(-(1 + (comment.replies?.length ?? 0))),
  });
  /** The clinic's reply (manage scope only; the server checks the permission). */
  const reply = useMutation<PostComment, ApiError, { commentId: string; body: string }>({
    mutationFn: ({ commentId, body }) =>
      clinicPostsApi.replyAsClinic(orgId, postId as string, commentId, body),
    onSuccess: () => refresh(1),
  });
  return { add, remove, reply };
}
