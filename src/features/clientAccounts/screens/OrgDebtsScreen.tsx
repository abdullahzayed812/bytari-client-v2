import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { Button } from '@/components/actions';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { AccountHero, DueCard, LedgerRow, PaymentSheet, useMoney } from '../components';
import { useDebtSummary, useDebtors } from '../hooks';
import { useAccountCaps } from '../useAccountCaps';

/**
 * Route `/org-accounts/[organizationId]` — "الديون" (V47 `debtPage`, also the
 * clinic's): the outstanding total, "تسجيل تسديد", search and one row per
 * client who still owes.
 */
export default function OrgDebtsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const { organizationId, pay } = useLocalSearchParams<{ organizationId: string; pay?: string }>();
  const orgId = organizationId ?? '';
  const caps = useAccountCaps(orgId);
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const summary = useDebtSummary(orgId, caps.canView);
  const list = useDebtors(orgId, search, caps.canView);
  const [paying, setPaying] = useState(pay === '1');

  if (caps.ready && !caps.canView) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('debts.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  return (
    <SafeAreaScreen>
      <AppHeader title={t('debts.title')} showBack />
      <FlatList
        data={list.debtors}
        keyExtractor={(d) => d.clientId}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.sm,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => {
              void list.refetch();
              void summary.refetch();
            }}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: theme.spacing.md, marginBottom: theme.spacing.sm }}>
            <AccountHero title={t('debts.title')} subtitle={t('debts.subtitle')} />
            {caps.canPay ? (
              <Button
                label={t('payment.cta')}
                leftIcon="add"
                onPress={() => setPaying(true)}
                testID="debts-pay"
              />
            ) : null}
            <DueCard
              solid
              label={t('debts.total')}
              value={money(summary.data?.totalOutstanding)}
              testID="debts-total"
            />
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('debts.search')} />
          </View>
        }
        renderItem={({ item }) => (
          <LedgerRow
            testID={`debtor-${item.clientId}`}
            icon="wallet-outline"
            tone="rose"
            title={item.displayName}
            caption={item.archived ? `${t('debts.due')} • ${t('archived')}` : t('debts.due')}
            amount={money(item.balance)}
            amountTone="danger"
            onPress={() => router.push(Routes.orgClientAccount(orgId, item.clientId) as never)}
          />
        )}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyState icon="wallet-outline" title={t('debts.empty')} />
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
