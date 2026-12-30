import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import {
  DesignButton,
  EmptyBox,
  FilterChip,
  RecordCard,
  SectionHero,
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

import { useReceipts } from '../hooks';
import { isZero, useSalesMoneyIn } from '../money';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]` — "الوصولات" (clinic) / "المبيعات"
 * (office): new receipt, search by client or receipt number, an
 * all / with-debt filter, one record per receipt (newest first).
 */
export default function ReceiptsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoneyIn();
  const tone = useTone('purple');
  const params = useLocalSearchParams<{ organizationId: string; clientId?: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const [raw, setRaw] = useState('');
  const [withDebt, setWithDebt] = useState(false);
  const search = useDebouncedValue(raw, 300);
  const list = useReceipts(
    orgId,
    { search, withDebt, clientId: params.clientId },
    caps.canViewSales,
  );
  const title = caps.isClinic ? t('receipts.title') : t('receipts.officeTitle');

  if (caps.ready && !caps.canViewSales) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(r) => r.id}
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
              tone="purple"
              icon="receipt-outline"
              title={title}
              subtitle={t('receipts.subtitle')}
            />
            {caps.canSell ? (
              <Row>
                <DesignButton
                  tone="purple"
                  icon="add"
                  label={t('receipts.newReceipt')}
                  onPress={() =>
                    router.push(Routes.orgNewSale(orgId, { clientId: params.clientId }) as never)
                  }
                  testID="receipts-new"
                />
              </Row>
            ) : null}
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('receipts.search')} />
            <Row gap="sm">
              <FilterChip
                tone="purple"
                label={t('receipts.all')}
                selected={!withDebt}
                onPress={() => setWithDebt(false)}
              />
              <FilterChip
                tone="purple"
                label={t('receipts.withDebt')}
                selected={withDebt}
                onPress={() => setWithDebt(true)}
                testID="receipts-with-debt"
              />
            </Row>
          </View>
        }
        renderItem={({ item }) => {
          const owes = !isZero(item.remaining);
          const voided = Boolean(item.voided);
          const cur = item.currency;
          return (
            <RecordCard
              testID={`receipt-${item.receiptNo}`}
              tone="purple"
              icon="receipt-outline"
              title={`${t('receipts.receiptNo', { no: item.receiptNo })} · ${item.customerName ?? t('receipts.cashSale')}`}
              caption={[
                formatDate(item.saleDate),
                owes ? t('receipts.remaining', { amount: money(item.remaining, cur) }) : null,
                !isZero(item.returnedTotal)
                  ? t('receipts.returned', { amount: money(item.returnedTotal, cur) })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              amount={money(item.total, cur)}
              amountColor="ink"
              struck={voided}
              tag={
                voided
                  ? { label: t('receipts.voided'), tone: 'red' }
                  : owes
                    ? { label: t('sale.credit'), tone: 'red' }
                    : { label: t('receipts.paidFull'), tone: 'green' }
              }
              onPress={() => router.push(Routes.orgReceipt(orgId, item.id) as never)}
            />
          );
        }}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="receipt-outline" text={t('receipts.empty')} />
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
