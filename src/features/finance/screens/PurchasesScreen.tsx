import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import {
  AmountBanner,
  DesignButton,
  EmptyBox,
  RecordCard,
  SectionHero,
  SectionTitle,
  useTone,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { usePurchases } from '../hooks';
import { useFinanceMoney } from '../money';
import { useFinanceCaps } from '../useFinanceCaps';

/**
 * Route `/org-finance/[organizationId]/purchases` — "المشتريات"
 * (`purchasesPage`): "شراء جديد", the registered total, and one record per
 * purchase (supplier, date, total; paid or on credit).
 */
export default function PurchasesScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const tone = useTone('teal');
  const params = useLocalSearchParams<{ organizationId: string; supplierId?: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const list = usePurchases(
    orgId,
    { search, supplierId: params.supplierId },
    caps.canViewPurchases,
  );

  if (caps.ready && !caps.canViewPurchases) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('purchases.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('purchases.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={tone.b}
            colors={[tone.b]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 12, marginBottom: 3 }}>
            <SectionHero
              tone="teal"
              icon="cart-outline"
              title={t('purchases.title')}
              subtitle={t('purchases.subtitle')}
            />
            {caps.canCreatePurchase ? (
              <Row>
                <DesignButton
                  tone="teal"
                  icon="add"
                  label={t('purchases.newPurchase')}
                  onPress={() =>
                    router.push(Routes.orgNewPurchase(orgId, params.supplierId) as never)
                  }
                  testID="purchases-new"
                />
              </Row>
            ) : null}
            <AmountBanner
              tone="teal"
              label={t('purchases.totalLabel')}
              amount={money(list.sum)}
              sub={t('purchases.count', { count: list.total })}
              testID="purchases-total"
            />
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('purchases.search')} />
            <SectionTitle>{t('purchases.section')}</SectionTitle>
          </View>
        }
        renderItem={({ item }) => {
          const credit = item.debtAmount !== '0';
          return (
            <RecordCard
              testID={`purchase-${item.purchaseNo}`}
              tone="teal"
              icon="cart-outline"
              title={`${t('purchases.purchaseNo', { no: item.purchaseNo })} · ${item.supplierName}`}
              caption={[
                formatDate(item.purchaseDate),
                credit ? t('purchases.debt', { amount: money(item.debtAmount) }) : null,
                item.returnedTotal !== '0'
                  ? t('purchases.returned', { amount: money(item.returnedTotal) })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              amount={money(item.total)}
              amountColor="ink"
              tag={
                credit
                  ? { label: t('purchases.credit'), tone: 'orange' }
                  : { label: t('purchases.paidFull'), tone: 'green' }
              }
              onPress={() => router.push(Routes.orgPurchase(orgId, item.id) as never)}
            />
          );
        }}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="cart-outline" text={t('purchases.empty')} />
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
