import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import {
  DesignButton,
  EmptyBox,
  FilterChip,
  Notice,
  RecordCard,
  SectionHero,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { usePurchaseReturns } from '@/features/finance/hooks';
import { useFinanceMoney } from '@/features/finance/money';
import { useFinanceCaps } from '@/features/finance/useFinanceCaps';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useReturns } from '../hooks';
import { useSalesMoney } from '../money';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]/returns` — "المرتجعات" (`returnsPage25`):
 * the sale-return history, and — for whoever may see purchases — the
 * purchase returns to suppliers. A return is recorded from its original
 * receipt / purchase, so the page links there; neither is ever deleted.
 */
export default function ReturnsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const fin = useFinanceCaps(orgId);
  const { t: tf } = useTranslation('finance');
  const finMoney = useFinanceMoney();
  const [raw, setRaw] = useState('');
  const [kind, setKind] = useState<'sales' | 'purchases'>('sales');
  const search = useDebouncedValue(raw, 300);
  const showSales = caps.canViewSales && (kind === 'sales' || !fin.canViewPurchases);
  const list = useReturns(orgId, search, showSales);
  const purchaseList = usePurchaseReturns(orgId, search, fin.canViewPurchases && !showSales);

  if (caps.ready && fin.ready && !caps.canViewSales && !fin.canViewPurchases) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('returns.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  const header = (
    <View style={{ rowGap: 12, marginBottom: 3 }}>
      <SectionHero
        tone="pink"
        icon="return-down-back-outline"
        title={t('returns.title')}
        subtitle={t('returns.subtitle')}
      />
      {caps.canViewSales && fin.canViewPurchases ? (
        <Row gap="sm">
          <FilterChip
            tone="pink"
            label={tf('returnsTabs.sales')}
            selected={showSales}
            onPress={() => setKind('sales')}
            testID="returns-kind-sales"
          />
          <FilterChip
            tone="pink"
            label={tf('returnsTabs.purchases')}
            selected={!showSales}
            onPress={() => setKind('purchases')}
            testID="returns-kind-purchases"
          />
        </Row>
      ) : null}
      {showSales && caps.canReturn ? (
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
      {!showSales && fin.canReturnPurchase ? (
        <Row>
          <DesignButton
            tone="pink"
            icon="cart-outline"
            label={tf('tiles.purchases')}
            onPress={() => router.push(Routes.orgPurchases(orgId) as never)}
            testID="returns-open-purchases"
          />
        </Row>
      ) : null}
      <SearchInput value={raw} onChangeText={setRaw} placeholder={t('returns.search')} />
    </View>
  );
  const listStyle = {
    padding: theme.screenPadding,
    rowGap: 10,
    paddingBottom: theme.spacing.huge,
  };

  if (!showSales) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('returns.title')} showBack />
        <FlatList
          data={purchaseList.items}
          keyExtractor={(r) => r.id}
          contentContainerStyle={listStyle}
          refreshControl={
            <RefreshControl
              refreshing={purchaseList.isRefetching}
              onRefresh={() => void purchaseList.refetch()}
            />
          }
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <RecordCard
              testID={`purchase-return-${item.returnNo}`}
              tone="pink"
              icon="return-down-back-outline"
              title={`${tf('returnsTabs.purchaseLine', {
                no: item.purchaseNo,
                date: formatDate(item.returnDate),
              })} · ${item.supplierName}`}
              caption={`${item.lines.map((l) => `${l.name} × ${l.quantity}`).join('، ')}\n${tf(
                'returnForm.credit',
                { credit: finMoney(item.debtCredit), refund: finMoney(item.refundAmount) },
              )}`}
              amount={finMoney(item.total)}
              amountColor="danger"
              onPress={() => router.push(Routes.orgPurchase(orgId, item.purchaseId) as never)}
            />
          )}
          ListEmptyComponent={
            purchaseList.isLoading ? (
              <Loading />
            ) : purchaseList.error ? (
              <ErrorState error={purchaseList.error} onRetry={() => void purchaseList.refetch()} />
            ) : (
              <EmptyBox icon="return-down-back-outline" text={tf('returnsTabs.purchaseEmpty')} />
            )
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (purchaseList.hasNextPage && !purchaseList.isFetchingNextPage) {
              void purchaseList.fetchNextPage();
            }
          }}
        />
      </SafeAreaScreen>
    );
  }

  return (
    <SafeAreaScreen>
      <AppHeader title={t('returns.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(r) => r.id}
        contentContainerStyle={listStyle}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        ListHeaderComponent={header}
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
          list.isLoading || !caps.ready || !fin.ready ? (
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
