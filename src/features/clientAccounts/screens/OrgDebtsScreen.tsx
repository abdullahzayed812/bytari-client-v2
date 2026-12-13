import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { PaymentSheet, useMoney } from '../components';
import {
  AmountBanner,
  DesignButton,
  EmptyBox,
  FilterChip,
  RecordCard,
  SectionHero,
  useTone,
} from '../design';
import { useDebtSummary, useDebtors } from '../hooks';
import { isZero } from '../money';
import { useAccountCaps } from '../useAccountCaps';

/**
 * Route `/org-accounts/[organizationId]` — "الديون" (V36 / V47 `debtPage`):
 * the section head, "تسجيل تسديد", the orange "إجمالي الديون المستحقة"
 * banner, search (name / phone / ID), an overdue filter and one record per
 * client who still owes.
 */
export default function OrgDebtsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const orange = useTone('orange');
  const { organizationId, pay } = useLocalSearchParams<{ organizationId: string; pay?: string }>();
  const orgId = organizationId ?? '';
  const caps = useAccountCaps(orgId);
  const [raw, setRaw] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const search = useDebouncedValue(raw, 300);
  const summary = useDebtSummary(orgId, caps.canView);
  const list = useDebtors(orgId, search, caps.canView, overdueOnly);
  const [paying, setPaying] = useState(pay === '1');

  if (caps.ready && !caps.canView) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('debts.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const s = summary.data;
  const hasOverdue = s != null && s.overdueCount > 0;
  return (
    <SafeAreaScreen>
      <AppHeader title={t('debts.title')} showBack />
      <FlatList
        data={list.debtors}
        keyExtractor={(d) => d.clientId}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => {
              void list.refetch();
              void summary.refetch();
            }}
            tintColor={orange.b}
            colors={[orange.b]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 13, marginBottom: 3 }}>
            <SectionHero
              tone="orange"
              icon="wallet-outline"
              title={t('debts.title')}
              subtitle={t('debts.subtitle')}
            />
            {caps.canPay ? (
              <Row>
                <DesignButton
                  tone="orange"
                  icon="add"
                  label={t('payment.cta')}
                  onPress={() => setPaying(true)}
                  testID="debts-pay"
                />
              </Row>
            ) : null}
            <AmountBanner
              tone="orange"
              label={t('debts.total')}
              amount={money(s?.totalOutstanding)}
              sub={
                hasOverdue
                  ? t('due.summary', { amount: money(s.overdueTotal), count: s.overdueCount })
                  : null
              }
              testID="debts-total"
            />
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('debts.search')} />
            {hasOverdue || overdueOnly ? (
              <Row gap="sm">
                <FilterChip
                  tone="orange"
                  label={t('filters.all')}
                  selected={!overdueOnly}
                  onPress={() => setOverdueOnly(false)}
                  testID="debts-filter-all"
                />
                <FilterChip
                  tone="orange"
                  label={t('filters.overdue')}
                  selected={overdueOnly}
                  onPress={() => setOverdueOnly(true)}
                  testID="debts-filter-overdue"
                />
              </Row>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const overdue = !isZero(item.overdueAmount);
          const caption = overdue
            ? t('due.overdueAmount', { amount: money(item.overdueAmount) })
            : item.nextDueDate
              ? t('due.nextDue', { date: formatDate(item.nextDueDate) })
              : t('debts.due');
          return (
            <RecordCard
              testID={`debtor-${item.clientId}`}
              tone="pink"
              icon="wallet-outline"
              title={item.displayName}
              caption={item.archived ? `${caption} • ${t('archived')}` : caption}
              amount={money(item.balance)}
              amountColor="danger"
              tag={overdue ? { label: t('due.overdue'), tone: 'red' } : null}
              onPress={() => router.push(Routes.orgClientAccount(orgId, item.clientId) as never)}
            />
          );
        }}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox
              icon="wallet-outline"
              text={overdueOnly ? t('filters.empty') : t('debts.empty')}
            />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
      <PaymentSheet visible={paying} onClose={() => setPaying(false)} organizationId={orgId} />
    </SafeAreaScreen>
  );
}
