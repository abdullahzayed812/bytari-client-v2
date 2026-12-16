import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { useTheme } from '@/theme';

import { PostCard } from '../components/PostCard';
import { usePostEngagementUI } from '../components/usePostEngagementUI';
import { usePublicClinicPost } from '../hooks';

/** Route `/clinic-posts/[organizationId]/[postId]` — one published post in full (counts a view). */
export default function ClinicPostDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const { organizationId, postId } = useLocalSearchParams<{
    organizationId: string;
    postId: string;
  }>();
  const q = usePublicClinicPost(organizationId ?? '', postId);
  const engage = usePostEngagementUI(organizationId ?? '');
  return (
    <SafeAreaScreen>
      <AppHeader title={q.data?.author.name ?? t('posts.postTitle')} showBack />
      {q.isLoading ? (
        <Loading fill />
      ) : q.error || !q.data ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: theme.screenPadding,
            paddingBottom: theme.spacing.huge,
          }}
        >
          <PostCard post={q.data} testID="post-detail" {...engage.cardProps(q.data)} />
        </ScrollView>
      )}
      {engage.sheet}
    </SafeAreaScreen>
  );
}
