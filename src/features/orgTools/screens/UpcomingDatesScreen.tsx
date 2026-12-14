import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { EmptyBox, RecordCard, SectionHero } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useUpcomingDates } from '../hooks';
import type { OfficeEntry } from '../types';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

/**
 * Route `/org-tools/[organizationId]/dates` — the office's customer
 * appointments for the next 7 days and due reminders (V47 `appointAlerts`
 * "المواعيد القادمة"), soonest first; tapping opens the customer's dates.
 */
export default function UpcomingDatesScreen() {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useOrgToolsCaps(orgId);
  const list = useUpcomingDates(orgId, caps.canViewDates);
  const today = businessToday();

  if (caps.ready && !caps.canViewDates) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('dates.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const tag = (e: OfficeEntry) =>
    e.date === today
      ? { label: t('dates.today'), tone: 'red' as const }
      : e.reminderDue
        ? { label: t('dates.reminderDue'), tone: 'orange' as const }
        : { label: t('dates.upcoming'), tone: 'blue' as const };

  return (
    <SafeAreaScreen>
      <AppHeader title={t('dates.title')} showBack />
      <FlatList
        data={list.data ?? []}
        keyExtractor={(e) => e.id}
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
              icon="calendar-outline"
              title={t('dates.hero')}
              subtitle={t('dates.heroSub')}
            />
            {!caps.ready || list.isLoading ? <Loading /> : null}
            {list.error ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !list.isLoading && !list.error && caps.ready ? (
            <EmptyBox icon="calendar-outline" text={t('dates.empty')} />
          ) : null
        }
        renderItem={({ item }) => (
          <RecordCard
            testID={`date-${item.id}`}
            tone="indigo"
            icon="calendar-outline"
            title={item.clientName ? `${item.clientName} — ${item.title}` : item.title}
            caption={[
              [formatDate(item.date), item.time].filter(Boolean).join(' '),
              item.reminderDate
                ? t('entries.reminderLine', { date: formatDate(item.reminderDate) })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            tag={tag(item)}
            onPress={() =>
              router.push(Routes.orgCustomerEntries(orgId, item.clientId, 'DATE') as never)
            }
          />
        )}
      />
    </SafeAreaScreen>
  );
}
