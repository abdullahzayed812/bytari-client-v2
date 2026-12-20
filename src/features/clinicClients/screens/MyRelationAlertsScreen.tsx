import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { DesignButton, EmptyBox, SectionHero } from '@/components/designKit';
import { ErrorState, Loading, useToast } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import {
  NotificationCard,
  useMarkAllNotificationsRead,
  useNotifications,
  useOpenNotification,
} from '@/features/notifications';
import { useTheme } from '@/theme';

import { useMyClinicRelation } from '../hooks';

/**
 * Route `/my-clinics/alerts?relationId=` — V17 / V18 "الإشعارات": the
 * client's own notifications about ONE clinic / office relationship (receipts,
 * debts and payments, shared records, due reminders), newest first, with
 * "تحديد الكل كمقروء" scoped to that relationship. The server filters by the
 * recipient AND `data.relationId`, so nothing of anyone else's is reachable.
 */
export default function MyRelationAlertsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const toast = useToast();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rel = useMyClinicRelation(relationId);
  const list = useNotifications({ relationId, enabled: Boolean(relationId) });
  const markAll = useMarkAllNotificationsRead(relationId);
  const open = useOpenNotification();
  const org = rel.data?.clinic.name ?? '';
  const unread = list.items.some((n) => !n.read);

  const header = (
    <View style={{ rowGap: theme.spacing.md, marginBottom: theme.spacing.sm }}>
      <SectionHero
        tone="pink"
        icon="notifications-outline"
        title={t('viewer.alertsTitle')}
        subtitle={org}
        description={t('viewer.alertsHint', { org })}
      />
      {unread ? (
        <DesignButton
          tone="green"
          variant="soft"
          icon="checkmark-done-outline"
          label={t('viewer.markAllRead')}
          loading={markAll.isPending}
          onPress={() =>
            markAll.mutate(undefined, {
              onSuccess: () => toast.show({ tone: 'success', message: t('viewer.markedAllRead') }),
            })
          }
          testID="relation-alerts-read-all"
          style={{ alignSelf: 'flex-start' }}
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader title={t('viewer.alertsTitle')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(n) => n.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <NotificationCard notification={item} onPress={() => open(item)} />
        )}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 8,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
        ListEmptyComponent={
          list.isLoading ? (
            <Loading />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="notifications-off-outline" text={t('viewer.alertsEmpty')} />
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <Loading /> : null}
      />
    </SafeAreaScreen>
  );
}
