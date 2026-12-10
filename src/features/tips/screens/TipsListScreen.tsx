import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { ContentHighlightBanner, Icon } from '@/components/content';
import { EmptyState, ErrorState, Loading, Skeleton } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { parseAnimalSections } from '@/constants/animalSections';
import { Routes } from '@/constants/routes';
import { useStoreGrid } from '@/features/storeShared';
import { useDebouncedValue, useInfiniteLoadMore } from '@/hooks';
import { useTheme } from '@/theme';

import { TipGridCard } from '../components';
import { useTipEngagement, useTipOfTheDay, useTips } from '../hooks';

/**
 * Route `/tips` — "النصائح", laid out after the reference: search, the tip of
 * the day banner and a continuous 3-up grid of compact cards (more columns on wide screens) —
 * no category tabs — paged from the server as the user scrolls
 * (`useInfiniteLoadMore`: one request per page, footer spinner, retry on
 * a failed page, stops after the last page; pull-to-refresh restarts at
 * page 1).
 */
export default function TipsListScreen() {
  const theme = useTheme();
  const { t } = useTranslation('tips');
  const [rawSearch, setRawSearch] = useState('');
  const search = useDebouncedValue(rawSearch);
  const grid = useStoreGrid({ padding: 12, gap: 8 });

  // `?section=POULTRY` / `SHEEP,CATTLE` — opened from a section landing: that
  // section's items only (no cross-section featured item).
  const { section } = useLocalSearchParams<{ section?: string }>();
  const sections = parseAnimalSections(section);
  const { t: tc } = useTranslation('common');
  const sectionTitle = sections?.map((s) => tc(`animalSections.${s}`)).join(' / ');

  const q = useTips({ search, sections });
  const featured = useTipOfTheDay({
    enabled: search.trim().length === 0 && !sections,
  });
  const { toggleBookmark } = useTipEngagement();

  const loadMore = useInfiniteLoadMore(q);

  const goToItem = (id: string): void => router.push(Routes.tip(id));
  const featuredItem = featured.data ?? null;
  const showFeatured = Boolean(featuredItem) && search.trim().length === 0;

  const header = (
    <View style={{ rowGap: 12, paddingBottom: 10 }}>
      <View style={{ paddingHorizontal: 16 }}>
        <SearchInput
          value={rawSearch}
          onChangeText={setRawSearch}
          onClear={() => setRawSearch('')}
          placeholder={t('list.searchPlaceholder')}
          accessibilityLabel={t('list.searchPlaceholder')}
        />
      </View>
      {showFeatured && featuredItem ? (
        <View style={{ paddingHorizontal: 16 }}>
          <ContentHighlightBanner
            badgeLabel={t('featured.badge')}
            badgeIcon="bulb"
            title={featuredItem.title}
            summary={featuredItem.summary}
            ctaLabel={t('featured.cta')}
            imageUrl={featuredItem.coverImageUrl}
            onPress={() => goToItem(featuredItem.id)}
            accessibilityLabel={t('card.open', { title: featuredItem.title })}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader
        title={t('list.title')}
        subtitle={sectionTitle}
        showBack
        right={<Icon name="bulb-outline" size="iconMd" color="primary" />}
      />

      <View style={{ flex: 1 }} onLayout={grid.onLayout}>
        {q.isLoading ? (
          <View style={{ paddingTop: theme.spacing.sm }}>
            {header}
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: grid.gap,
                paddingHorizontal: grid.padding,
              }}
            >
              {Array.from({ length: grid.columns * 2 }, (_, i) => (
                <Skeleton key={i} width={grid.cardWidth} height={190} radius={12} />
              ))}
            </View>
          </View>
        ) : q.isError && !q.data ? (
          // Only a failed FIRST page replaces the list; a failed next page keeps
          // every loaded item and shows the footer retry instead.
          <View style={{ paddingTop: theme.spacing.sm }}>
            {header}
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          </View>
        ) : (
          <FlatList
            // numColumns cannot change on a mounted FlatList — remount per column count.
            key={`tips-${grid.columns}`}
            data={q.tips}
            keyExtractor={(item) => item.id}
            numColumns={grid.columns}
            columnWrapperStyle={{ gap: grid.gap, paddingHorizontal: grid.padding }}
            renderItem={({ item }) => (
              <View style={{ flexDirection: 'row' }}>
                <TipGridCard
                  tip={item}
                  width={grid.cardWidth}
                  onPress={() => goToItem(item.id)}
                  onToggleBookmark={(next) => toggleBookmark(item.id, next)}
                />
              </View>
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={
              <EmptyState
                icon="bulb-outline"
                title={search ? t('list.emptySearch') : t('list.empty')}
                message={search ? t('list.emptySearchHint') : t('list.emptyHint')}
              />
            }
            ListFooterComponent={
              q.isFetchingNextPage ? (
                <Loading label={t('list.loadingMore')} />
              ) : q.isFetchNextPageError ? (
                <View style={{ paddingHorizontal: 16 }}>
                  <ErrorState
                    error={q.error}
                    title={tc('pagination.loadMoreFailed')}
                    onRetry={loadMore.retry}
                  />
                </View>
              ) : null
            }
            contentContainerStyle={{
              paddingTop: theme.spacing.sm,
              paddingBottom: theme.spacing.huge,
              rowGap: grid.gap,
              flexGrow: 1,
            }}
            onEndReachedThreshold={0.4}
            onEndReached={loadMore.onEndReached}
            // Four rows per batch; the window keeps a few screens mounted around
            // the viewport so fast scrolling stays smooth on long lists.
            initialNumToRender={grid.columns * 4}
            maxToRenderPerBatch={grid.columns * 4}
            windowSize={7}
            refreshControl={
              <RefreshControl
                refreshing={q.isRefetching && !q.isFetchingNextPage}
                onRefresh={() => {
                  void q.refresh();
                  void featured.refetch();
                }}
                tintColor={theme.colors.primary}
                colors={[theme.colors.primary]}
              />
            }
          />
        )}
      </View>
    </SafeAreaScreen>
  );
}
