import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { orgCapabilities, useOrganization } from '@/features/organizations';
import { useCapabilities, useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { PostCard } from '../components/PostCard';
import { PostCommentsSheet } from '../components/PostCommentsSheet';
import { PostEditorSheet } from '../components/PostEditorSheet';
import { clinicPostErrorMessage } from '../errors';
import { useClinicPostMutations, useClinicPosts } from '../hooks';
import type { ClinicPost, PostFilter } from '../types';

const FILTERS: PostFilter[] = ['ALL', 'PUBLISHED', 'DRAFT', 'PINNED'];

/**
 * Route `/clinic-dashboard/[organizationId]/posts` — V36 "إدارة المنشورات":
 * hero with published / drafts / pinned counts, "إنشاء منشور جديد", search,
 * the four tabs, and post cards with edit / pin / publish / delete. Owner or
 * an explicit `organization.post.manage` grant (checked again server-side).
 */
export default function ClinicPostsManageScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const { isAdmin } = useCapabilities();
  const org = useOrganization(orgId);
  const caps = orgCapabilities(org.data?.myRole, isAdmin, org.data?.myPermissions);
  const canManage = caps.canManagePosts;
  const [filter, setFilter] = useState<PostFilter>('ALL');
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const q = useClinicPosts(orgId, { filter, search, enabled: Boolean(org.data) && canManage });
  const m = useClinicPostMutations(orgId);
  const [editing, setEditing] = useState<ClinicPost | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<ClinicPost | null>(null);
  // "إدارة التعليقات" — read and delete comments on a published post.
  const [commentsFor, setCommentsFor] = useState<string | null>(null);

  const fail = (e: unknown) => toast.show({ tone: 'danger', message: clinicPostErrorMessage(e) });
  const stats = q.stats ?? { published: 0, drafts: 0, pinned: 0 };

  if (org.data && !canManage) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('posts.manageTitle')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('posts.noAccess')} />
      </SafeAreaScreen>
    );
  }

  const header = (
    <View style={{ rowGap: 12, marginBottom: 12 }}>
      <LinearGradient
        colors={['#075e49', '#159875']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 19, padding: 16 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 13,
              backgroundColor: '#ffffff24',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="chatbubbles-outline" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text weight="bold" style={{ color: '#fff', fontSize: 19 }}>
              {t('posts.heroTitle')}
            </Text>
            <Text style={{ color: '#d2f4e8', fontSize: 11 }}>{t('posts.heroSub')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', columnGap: 8, marginTop: 15 }}>
          {[
            [stats.published, t('posts.tabs.PUBLISHED')],
            [stats.drafts, t('posts.tabs.DRAFT')],
            [stats.pinned, t('posts.tabs.PINNED')],
          ].map(([n, label]) => (
            <View
              key={String(label)}
              style={{
                flex: 1,
                backgroundColor: '#ffffff18',
                borderWidth: 1,
                borderColor: '#ffffff20',
                borderRadius: 11,
                alignItems: 'center',
                paddingVertical: 9,
              }}
            >
              <Text weight="bold" style={{ color: '#fff', fontSize: 20 }}>
                {String(n)}
              </Text>
              <Text style={{ color: '#fff', fontSize: 11 }}>{String(label)}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
      <Pressable
        accessibilityRole="button"
        onPress={() => setEditing(null)}
        testID="posts-new"
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          columnGap: 8,
          backgroundColor: '#087b58',
          borderRadius: 13,
          padding: 13,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Ionicons name="add" size={20} color="#fff" />
        <Text weight="bold" style={{ color: '#fff' }}>
          {t('posts.newCta')}
        </Text>
      </Pressable>
      <SearchInput
        value={raw}
        onChangeText={setRaw}
        onClear={() => setRaw('')}
        placeholder={t('posts.searchPh')}
        accessibilityLabel={t('posts.searchPh')}
      />
      <View style={{ flexDirection: 'row', columnGap: 6 }}>
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === f }}
            onPress={() => setFilter(f)}
            testID={`posts-tab-${f}`}
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: filter === f ? '#b6dec9' : '#e0e8e4',
              backgroundColor: filter === f ? '#e0f3e9' : '#fff',
              paddingVertical: 9,
              borderRadius: 10,
              alignItems: 'center',
            }}
          >
            <Text
              weight={filter === f ? 'bold' : 'regular'}
              style={{ fontSize: 12, color: filter === f ? '#087b58' : theme.colors.textPrimary }}
            >
              {t(`posts.tabs.${f}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader title={t('posts.manageTitle')} showBack />
      <FlatList
        data={q.posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        ListHeaderComponent={header}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching && !q.isFetchingNextPage}
            onRefresh={() => void q.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        renderItem={({ item: p }) => (
          <PostCard
            post={p}
            manage
            testID={`post-card-${p.id}`}
            actions={[
              {
                key: 'edit',
                icon: 'create-outline',
                label: t('posts.actions.edit'),
                onPress: () => setEditing(p),
              },
              p.status === 'PUBLISHED'
                ? {
                    key: 'pin',
                    icon: 'star-outline',
                    label: p.pinned ? t('posts.actions.unpin') : t('posts.actions.pin'),
                    busy: m.pin.isPending && m.pin.variables?.postId === p.id,
                    onPress: () =>
                      m.pin.mutate(
                        { postId: p.id, pinned: !p.pinned },
                        {
                          onSuccess: () =>
                            toast.show({
                              tone: 'success',
                              message: p.pinned ? t('posts.unpinned') : t('posts.pinned'),
                            }),
                          onError: fail,
                        },
                      ),
                  }
                : {
                    key: 'publish',
                    icon: 'send-outline',
                    label: t('posts.actions.publish'),
                    busy: m.update.isPending && m.update.variables?.postId === p.id,
                    onPress: () =>
                      m.update.mutate(
                        { postId: p.id, input: { status: 'PUBLISHED' } },
                        {
                          onSuccess: () =>
                            toast.show({ tone: 'success', message: t('posts.published') }),
                          onError: fail,
                        },
                      ),
                  },
              ...(p.status === 'PUBLISHED' || (p.commentCount ?? 0) > 0
                ? [
                    {
                      key: 'comments',
                      icon: 'chatbubble-outline' as const,
                      label: t('posts.actions.comments'),
                      onPress: () => setCommentsFor(p.id),
                    },
                  ]
                : []),
              {
                key: 'delete',
                icon: 'trash-outline',
                label: t('posts.actions.delete'),
                danger: true,
                onPress: () => setDeleting(p),
              },
            ]}
          />
        )}
        ListEmptyComponent={
          q.isLoading || org.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <EmptyState
              icon="chatbubbles-outline"
              title={search ? t('posts.emptySearch') : t('posts.empty')}
              message={search ? undefined : t('posts.emptyHint')}
            />
          )
        }
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : null}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
      />
      <PostCommentsSheet
        orgId={orgId}
        postId={commentsFor}
        scope="manage"
        clinicName={org.data?.name}
        onClose={() => setCommentsFor(null)}
      />
      <PostEditorSheet
        visible={editing !== undefined}
        onClose={() => setEditing(undefined)}
        organizationId={orgId}
        clinicName={org.data?.name ?? ''}
        clinicLogoUrl={org.data?.details.logoUrl ?? null}
        post={editing ?? null}
      />
      <ConfirmationDialog
        visible={deleting !== null}
        title={t('posts.deleteTitle')}
        message={t('posts.deleteBody')}
        confirmLabel={t('posts.actions.delete')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          m.remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              toast.show({ tone: 'success', message: t('posts.deleted') });
            },
            onError: (e) => {
              setDeleting(null);
              fail(e);
            },
          })
        }
      />
    </SafeAreaScreen>
  );
}
