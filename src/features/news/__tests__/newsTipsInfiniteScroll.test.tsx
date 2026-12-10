import { FlatList } from 'react-native';

import { contentApi } from '@/features/content/api';
import { tipsApi } from '@/features/tips/api';
import TipsListScreen from '@/features/tips/screens/TipsListScreen';
import type { TipListItem } from '@/features/tips/types';
import { act, cleanup, fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock } from '@/test-utils/routerMock';

import { newsApi } from '../api';
import NewsListScreen from '../screens/NewsListScreen';
import type { NewsListItem } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

/**
 * "آخر الأخبار" and "النصائح" — continuous lists (no category tabs) paged
 * from the server: one request per page, appended, de-duplicated, stops at
 * the last page, retry after a failed page, refresh restarts at page 1.
 */

const PAGE_SIZE = 20;

const newsItem = (id: string): NewsListItem => ({
  id,
  title: `خبر ${id}`,
  summary: null,
  source: null,
  isFeatured: false,
  tag: 'NORMAL',
  category: null,
  coverImageUrl: null,
  bookmarkCount: 0,
  isBookmarked: false,
  publishedAt: '2026-11-01T00:00:00.000Z',
});
const tipItem = (id: string): TipListItem => ({
  id,
  title: `نصيحة ${id}`,
  summary: null,
  readMinutes: 3,
  priority: 'NORMAL',
  isTipOfDay: false,
  category: null,
  coverImageUrl: null,
  helpfulCount: 0,
  isBookmarked: false,
  isHelpful: false,
  publishedAt: '2026-11-01T00:00:00.000Z',
});

type Page<T> = {
  items: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};
const page = <T,>(items: T[], pageNo: number, totalPages: number): Page<T> => ({
  items,
  meta: { page: pageNo, pageSize: PAGE_SIZE, total: totalPages * PAGE_SIZE, totalPages },
});
const ids = (prefix: string, from: number, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${from + i}`);

const cases = [
  {
    name: 'News',
    Screen: NewsListScreen,
    list: () => jest.spyOn(newsApi, 'list'),
    featured: () => jest.spyOn(newsApi, 'featured').mockResolvedValue(null),
    make: newsItem,
    title: (id: string) => `خبر ${id}`,
  },
  {
    name: 'Tips',
    Screen: TipsListScreen,
    list: () => jest.spyOn(tipsApi, 'list'),
    featured: () => jest.spyOn(tipsApi, 'tipOfTheDay').mockResolvedValue(null),
    make: tipItem,
    title: (id: string) => `نصيحة ${id}`,
  },
] as const;

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

describe.each(cases)('$name list — infinite scroll', ({ Screen, list, featured, make, title }) => {
  let listSpy: jest.SpyInstance;
  beforeEach(() => {
    resetRouterMock();
    featured();
    listSpy = list();
  });

  const endReached = async () => {
    const flat = screen.UNSAFE_getByType(FlatList);
    await act(async () => {
      flat.props.onEndReached?.({ distanceFromEnd: 0 });
    });
  };
  const pagesRequested = () =>
    listSpy.mock.calls.map(([filter]) => (filter as { page: number }).page);

  it('has no category tabs and never asks for categories', async () => {
    const categories = jest.spyOn(contentApi, 'listCategories');
    listSpy.mockResolvedValue(page(ids('a', 1, 3).map(make as (id: string) => never), 1, 1));
    renderWithProviders(<Screen />);
    expect(await screen.findByText(title('a1'))).toBeTruthy();
    expect(screen.queryByText(/^الكل/)).toBeNull();
    expect(categories).not.toHaveBeenCalled();
    expect(listSpy).toHaveBeenCalledWith(
      expect.not.objectContaining({ categoryId: expect.anything() }),
    );
  });

  it('appends the next page once, even when onEndReached fires repeatedly, and stops at the last page', async () => {
    let releasePage2: () => void = () => {};
    listSpy.mockImplementation(({ page: p }: { page: number }) => {
      if (p === 1)
        return Promise.resolve(
          page(ids('a', 1, PAGE_SIZE).map(make as (id: string) => never), 1, 2),
        );
      // Page 2 repeats page 1's last row (offset shift) — must not render twice.
      return new Promise((resolve) => {
        releasePage2 = () =>
          resolve(page(['a20', ...ids('b', 1, 4)].map(make as (id: string) => never), 2, 2));
      });
    });
    renderWithProviders(<Screen />);
    expect(await screen.findByText(title('a1'))).toBeTruthy();

    // Fast scroll: several end-reached callbacks before the request settles.
    await endReached();
    await endReached();
    await endReached();
    expect(pagesRequested()).toEqual([1, 2]);

    await act(async () => releasePage2());
    expect(await screen.findByText(title('b4'))).toBeTruthy();
    expect(screen.getByText(title('a1'))).toBeTruthy(); // earlier items stay
    const data = screen.UNSAFE_getByType(FlatList).props.data as { id: string }[];
    expect(data).toHaveLength(PAGE_SIZE + 4);
    expect(new Set(data.map((d) => d.id)).size).toBe(data.length);

    // Last page reached — no further requests.
    await endReached();
    await endReached();
    expect(pagesRequested()).toEqual([1, 2]);
  });

  it('keeps loaded items on a failed next page, does not loop, and retries from the footer', async () => {
    let failPage2 = true;
    listSpy.mockImplementation(({ page: p }: { page: number }) => {
      if (p === 1)
        return Promise.resolve(
          page(ids('a', 1, PAGE_SIZE).map(make as (id: string) => never), 1, 2),
        );
      if (failPage2) return Promise.reject(new Error('network down'));
      return Promise.resolve(page(ids('b', 1, 2).map(make as (id: string) => never), 2, 2));
    });
    renderWithProviders(<Screen />);
    expect(await screen.findByText(title('a1'))).toBeTruthy();

    await endReached();
    expect(await screen.findByText('تعذّر تحميل المزيد.')).toBeTruthy();
    expect(screen.getByText(title('a1'))).toBeTruthy();

    // While the footer shows the error, scrolling does not re-request.
    await endReached();
    expect(pagesRequested()).toEqual([1, 2]);

    failPage2 = false;
    fireEvent.press(screen.getByText('إعادة المحاولة'));
    expect(await screen.findByText(title('b2'))).toBeTruthy();
    expect(pagesRequested()).toEqual([1, 2, 2]);
  });

  it('pull-to-refresh restarts at page 1 instead of refetching every loaded page', async () => {
    listSpy.mockImplementation(({ page: p }: { page: number }) =>
      Promise.resolve(
        page(
          (p === 1 ? ids('a', 1, PAGE_SIZE) : ids('b', 1, 2)).map(make as (id: string) => never),
          p,
          2,
        ),
      ),
    );
    renderWithProviders(<Screen />);
    expect(await screen.findByText(title('a1'))).toBeTruthy();
    await endReached();
    expect(await screen.findByText(title('b2'))).toBeTruthy();
    listSpy.mockClear();

    const flat = screen.UNSAFE_getByType(FlatList);
    await act(async () => {
      flat.props.refreshControl.props.onRefresh();
    });
    await waitFor(() => expect(pagesRequested()).toEqual([1]));
    await waitFor(() =>
      expect((screen.UNSAFE_getByType(FlatList).props.data as unknown[]).length).toBe(PAGE_SIZE),
    );
  });

  it('shows the empty state when there are no results', async () => {
    listSpy.mockResolvedValue(page([], 1, 0));
    renderWithProviders(<Screen />);
    expect(await screen.findByText(/^لا توجد (أخبار|نصائح) بعد$/)).toBeTruthy();
    await endReached();
    expect(pagesRequested()).toEqual([1]);
  });
});
