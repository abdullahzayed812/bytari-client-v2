import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import type { AnimalSection } from '@/constants/animalSections';
import { AppConfig } from '@/constants/config';
import { flattenUniqueById } from '@/hooks/useInfiniteLoadMore';
import { ApiError } from '@/services/api';

import { newsApi, newsKeys } from '../api';
import type { News, NewsListItem, NewsListPage, NewsTag } from '../types';

export interface UseNewsParams {
  search?: string;
  categoryId?: string;
  tag?: NewsTag;
  sections?: AnimalSection[];
  bookmarked?: boolean;
  pageSize?: number;
  enabled?: boolean;
}

/** Paginated "أحدث الأخبار" list. PUBLISHED news only (backend-enforced). */
export function useNews(params: UseNewsParams = {}) {
  const pageSize = params.pageSize ?? AppConfig.defaultPageSize;
  const search = params.search?.trim() || undefined;

  const queryKey = newsKeys.list({
    page: 0,
    pageSize,
    search,
    categoryId: params.categoryId,
    tag: params.tag,
    sections: params.sections,
    bookmarked: params.bookmarked,
  });
  const queryClient = useQueryClient();

  const query = useInfiniteQuery<
    NewsListPage,
    unknown,
    InfiniteData<NewsListPage>,
    ReturnType<typeof newsKeys.list>,
    number
  >({
    queryKey,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      newsApi.list({
        page: pageParam,
        pageSize,
        search,
        categoryId: params.categoryId,
        tag: params.tag,
        sections: params.sections,
        bookmarked: params.bookmarked,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: params.enabled ?? true,
    staleTime: 15_000,
  });

  const news = useMemo<NewsListItem[]>(
    // De-duplicated: offset pages can overlap when an item is published mid-scroll.
    () => flattenUniqueById(query.data?.pages),
    [query.data],
  );
  const total = query.data?.pages[0]?.meta.total ?? 0;

  /**
   * Pull-to-refresh: restart from page 1. A plain `refetch()` on an infinite
   * query re-requests EVERY loaded page in sequence; trimming the cache to the
   * first page first means one request, and scrolling then pages again.
   */
  const refresh = () => {
    queryClient.setQueryData<InfiniteData<NewsListPage, number>>(queryKey, (data) =>
      data ? { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) } : data,
    );
    return query.refetch();
  };

  return { ...query, refresh, news, total };
}

/** The featured "خبر مميز" hero (or `null`). */
export function useFeaturedNews(options: { enabled?: boolean } = {}) {
  return useQuery<News | null>({
    queryKey: newsKeys.featured(),
    queryFn: newsApi.featured,
    enabled: options.enabled ?? true,
    staleTime: 60_000,
  });
}

/** One news item's full detail. `404` for a non-published / missing item. */
export function useNewsItem(newsId: string | undefined, options: { enabled?: boolean } = {}) {
  return useQuery<News, ApiError>({
    queryKey: newsKeys.detail(newsId ?? 'unknown'),
    queryFn: () => newsApi.get(newsId as string),
    enabled: Boolean(newsId) && (options.enabled ?? true),
    retry: (count, error) =>
      !(error instanceof ApiError && (error.status === 404 || error.status === 403)) && count < 2,
  });
}
