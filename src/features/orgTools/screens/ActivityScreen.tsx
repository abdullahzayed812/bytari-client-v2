import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import {
  EmptyBox,
  FilterChip,
  RecordCard,
  SectionHero,
  SectionTitle,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { groupDigits } from '@/features/clientAccounts/money';
import { useTheme } from '@/theme';
import { formatDateTime } from '@/utils/format';

import { useActivity } from '../hooks';
import type { Activity } from '../types';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

/** `SOME_ACTION_NAME` → "Some action name" (an action without a label yet). */
const humanize = (action: string): string => {
  const s = action.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const MONEY_KEYS = new Set(['amount', 'total']);

/**
 * Route `/org-tools/[organizationId]/activity` — "سجل النشاط": what the
 * owner, staff and supervisors did in this organization, newest first,
 * filterable by person. Owner-only unless `org.activity.read` is granted;
 * the server limits rows to this organization and its own people.
 */
export default function ActivityScreen() {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useOrgToolsCaps(orgId);
  const [actor, setActor] = useState('');
  const list = useActivity(orgId, actor, caps.canViewActivity);

  if (caps.ready && !caps.canViewActivity) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('activity.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const caption = (a: Activity) => {
    const details = Object.entries(a.details)
      .filter(([k]) =>
        ['receiptNo', 'returnNo', 'purchaseNo', 'amount', 'total', 'quantity'].includes(k),
      )
      .map(([k, v]) =>
        t(`activity.details.${k}` as never, {
          value: MONEY_KEYS.has(k) ? groupDigits(String(v)) : String(v),
        }),
      );
    return [
      `${a.actorName} · ${a.actorIsOwner ? t('activity.owner') : t('activity.staff')}`,
      a.subject ?? (typeof a.details.title === 'string' ? a.details.title : null),
      ...details,
      formatDateTime(a.createdAt),
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return (
    <SafeAreaScreen>
      <AppHeader title={t('activity.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 10 }}>
            <SectionHero
              tone="indigo"
              icon="pulse-outline"
              title={t('activity.hero')}
              subtitle={t('activity.heroSub')}
            />
            {list.actors.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', columnGap: 6, paddingVertical: 2 }}>
                  <FilterChip
                    tone="indigo"
                    label={t('activity.all')}
                    selected={actor === ''}
                    onPress={() => setActor('')}
                    testID="activity-actor-all"
                  />
                  {list.actors.map((p) => (
                    <FilterChip
                      key={p.userId}
                      tone="indigo"
                      label={p.isOwner ? `${p.name} · ${t('activity.owner')}` : p.name}
                      selected={actor === p.userId}
                      onPress={() => setActor(p.userId)}
                      testID={`activity-actor-${p.userId}`}
                    />
                  ))}
                </View>
              </ScrollView>
            ) : null}
            <SectionTitle>{t('activity.count', { count: list.total })}</SectionTitle>
            {!caps.ready || list.isLoading ? <Loading /> : null}
            {list.error ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !list.isLoading && !list.error && caps.ready ? (
            <EmptyBox icon="pulse-outline" text={t('activity.empty')} />
          ) : null
        }
        renderItem={({ item }) => (
          <RecordCard
            testID={`activity-${item.id}`}
            tone={item.actorIsOwner ? 'indigo' : 'teal'}
            icon={item.actorIsOwner ? 'shield-checkmark-outline' : 'person-outline'}
            title={t(`activity.actions.${item.action}` as never, {
              defaultValue: humanize(item.action),
            })}
            caption={caption(item)}
          />
        )}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
    </SafeAreaScreen>
  );
}
