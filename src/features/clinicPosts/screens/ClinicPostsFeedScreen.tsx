import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl } from 'react-native';

import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';

import { PostCard } from '../components/PostCard';
import { usePostEngagementUI } from '../components/usePostEngagementUI';
import { usePublicClinicPosts } from '../hooks';

/**
 * Route `/clinic-posts/[organizationId]` — the clinic's full post feed (opened
 * from "عرض الكل" on the clinic profile): published posts, pinned first then
 * newest, paged; each opens on its own page.
 */
export default function ClinicPostsFeedScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const q = usePublicClinicPosts(orgId);
  const name = q.posts[0]?.author.name;
  const engage = usePostEngagementUI(orgId);
  return (
    <SafeAreaScreen>
      <AppHeader title={name ? t('posts.feedTitleOf', { name }) : t('posts.feedTitle')} showBack />
      <FlatList
        data={q.posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching && !q.isFetchingNextPage}
            onRefresh={() => void q.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            bodyLines={6}
            maxImages={4}
            testID={`feed-post-${item.id}`}
            onOpen={() => router.push(Routes.clinicPost(orgId, item.id) as never)}
            {...engage.cardProps(item)}
          />
        )}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <EmptyState icon="chatbubbles-outline" title={t('posts.feedEmpty')} />
          )
        }
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : null}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
      />
      {engage.sheet}
    </SafeAreaScreen>
  );
}
