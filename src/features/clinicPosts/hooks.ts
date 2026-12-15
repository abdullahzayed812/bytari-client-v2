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
import type { ClinicPost, PostFilter, PostInput, PostPage } from './types';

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
