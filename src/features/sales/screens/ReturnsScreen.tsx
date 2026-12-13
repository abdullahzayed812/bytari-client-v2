import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { DesignButton, EmptyBox, Notice, RecordCard, SectionHero } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useReturns } from '../hooks';
import { useSalesMoney } from '../money';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]/returns` — "المرتجعات" (`returnsPage25`):
 * the sale-return history. A return is recorded from its original receipt
 * ("اختر الوصل الأصلي"), so the page links there; the receipt is never deleted.
 */
export default function ReturnsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const list = useReturns(orgId, search, caps.canViewSales);

  if (caps.ready && !caps.canViewSales) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('returns.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('returns.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 12, marginBottom: 3 }}>
            <SectionHero
              tone="pink"
              icon="return-down-back-outline"
              title={t('returns.title')}
              subtitle={t('returns.subtitle')}
            />
            {caps.canReturn ? (
              <>
                <Notice text={t('returns.intro')} />
                <Row>
                  <DesignButton
                    tone="pink"
                    icon="receipt-outline"
                    label={t('returns.openReceipts')}
                    onPress={() => router.push(Routes.orgReceipts(orgId) as never)}
                    testID="returns-open-receipts"
                  />
                </Row>
              </>
            ) : null}
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('returns.search')} />
          </View>
        }
        renderItem={({ item }) => (
          <RecordCard
            testID={`return-${item.returnNo}`}
            tone="pink"
            icon="return-down-back-outline"
            title={`${t('returns.line', { no: item.receiptNo, date: formatDate(item.returnDate) })}${
              item.customerName ? ` · ${item.customerName}` : ''
            }`}
            caption={`${item.lines.map((l) => `${l.name} × ${l.quantity}`).join('، ')}\n${t(
              'returns.credit',
              {
                credit: money(item.debtCredit),
                refund: money(item.refundAmount),
              },
            )}`}
            amount={money(item.total)}
            amountColor="danger"
            onPress={() => router.push(Routes.orgReceipt(orgId, item.receiptId) as never)}
          />
        )}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="return-down-back-outline" text={t('returns.empty')} />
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
