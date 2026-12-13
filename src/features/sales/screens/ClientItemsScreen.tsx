import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl } from 'react-native';

import { EmptyBox, RecordCard } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useClientItems } from '../hooks';
import { useSalesMoney } from '../money';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]/client-items?clientId=` — a client's
 * "المواد المباعة" section: every receipt line sold to them, newest first.
 */
export default function ClientItemsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const { organizationId, clientId } = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
  }>();
  const orgId = organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const list = useClientItems(orgId, clientId ?? '', caps.canViewSales);

  if (caps.ready && !caps.canViewSales) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('clientItems.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('clientItems.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(l) => l.lineId}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        renderItem={({ item }) => (
          <RecordCard
            tone="blue"
            icon="cube-outline"
            title={item.name}
            caption={[
              t('clientItems.line', { no: item.receiptNo, date: formatDate(item.saleDate) }),
              t('clientItems.qty', { count: item.quantity, price: money(item.unitPrice) }),
              item.returnedQuantity > 0
                ? t('clientItems.returned', { count: item.returnedQuantity })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            amount={money(item.lineTotal)}
            amountColor="ink"
            onPress={() => router.push(Routes.orgReceipt(orgId, item.receiptId) as never)}
          />
        )}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="cube-outline" text={t('clientItems.empty')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
    </SafeAreaScreen>
  );
}
