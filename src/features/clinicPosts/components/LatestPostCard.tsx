import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/content';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';

import { usePublicClinicPosts } from '../hooks';

import { PostCard } from './PostCard';
import { usePostEngagementUI } from './usePostEngagementUI';

/**
 * The clinic profile's posts block (above the products): "المنشورات" with a
 * "عرض الكل" arrow to the full feed, and the latest post (a pinned one first)
 * as a preview that opens the post. Nothing is rendered without posts.
 */
export function LatestPostCard({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation('clinicDashboard');
  const q = usePublicClinicPosts(organizationId, Boolean(organizationId), 1);
  const latest = q.posts[0];
  const engage = usePostEngagementUI(organizationId);
  if (!latest) return null;
  const openAll = () => router.push(Routes.clinicPosts(organizationId) as never);
  return (
    <View style={{ rowGap: 10 }} testID="clinic-latest-post">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text weight="bold" style={{ fontSize: 16 }}>
          {t('posts.profileTitle', { count: q.total })}
        </Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t('posts.viewAll')}
          onPress={openAll}
          hitSlop={8}
          testID="clinic-posts-view-all"
          style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}
        >
          <Text weight="bold" style={{ color: '#087b58', fontSize: 13 }}>
            {t('posts.viewAll')}
          </Text>
          {/* Points forward in the reading direction (left in Arabic). */}
          <Icon name="arrow-forward" directional size="iconSm" color="primary" />
        </Pressable>
      </View>
      <PostCard
        post={latest}
        bodyLines={4}
        maxImages={2}
        onOpen={() => router.push(Routes.clinicPost(organizationId, latest.id) as never)}
        {...engage.cardProps(latest)}
      />
      {engage.sheet}
    </View>
  );
}
