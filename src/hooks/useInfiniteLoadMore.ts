import type { FetchNextPageOptions } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

/** The slice of a TanStack `useInfiniteQuery` result the guard needs. */
export interface InfiniteLoadMoreSource {
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: (options?: FetchNextPageOptions) => Promise<unknown>;
}

export interface InfiniteLoadMore {
  /** Pass to `FlatList.onEndReached`. Safe to call repeatedly. */
  onEndReached: () => void;
  /** Footer "retry" after a failed next page (auto-loading pauses until then). */
  retry: () => void;
}

/**
 * Request de-duplication for `FlatList.onEndReached` over an infinite query.
 *
 * `onEndReached` fires several times in quick succession (fast scroll,
 * content-size changes, the momentum tail), and `isFetchingNextPage` only
 * flips on the NEXT render — so the "already loading?" check alone lets a
 * second call through. TanStack's default `cancelRefetch: true` then cancels
 * and re-issues the same page request. This adds a synchronous in-flight ref
 * and `cancelRefetch: false`, and skips while:
 *  - there is no next page (last page reached),
 *  - a refresh / initial load is running (page 1 is being replaced),
 *  - the previous next-page request failed (no retry loop; the footer's
 *    `retry` resumes it).
 */
export function useInfiniteLoadMore(q: InfiniteLoadMoreSource): InfiniteLoadMore {
  const inFlight = useRef(false);
  const { hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = q;

  const request = useCallback(() => {
    inFlight.current = true;
    void fetchNextPage({ cancelRefetch: false }).finally(() => {
      inFlight.current = false;
    });
  }, [fetchNextPage]);

  const onEndReached = useCallback(() => {
    if (inFlight.current || !hasNextPage || isFetchNextPageError) return;
    if (isFetching || isFetchingNextPage) return;
    request();
  }, [hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, request]);

  const retry = useCallback(() => {
    if (inFlight.current || !hasNextPage) return;
    request();
  }, [hasNextPage, request]);

  return { onEndReached, retry };
}

/**
 * Flatten infinite-query pages keeping the first occurrence of each `id`.
 * Offset pagination shifts when an item is published mid-scroll, so the
 * next page can repeat the previous page's last row — it must not render
 * twice (and duplicate `keyExtractor` keys break FlatList).
 */
export function flattenUniqueById<T extends { id: string }>(
  pages: readonly { items: readonly T[] }[] | undefined,
): T[] {
  if (!pages) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const page of pages) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}
