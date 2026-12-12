import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import { Alert, EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { useMyClinicRelation } from '@/features/clinicClients/hooks';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import {
  AccountHero,
  DueCard,
  LedgerRow,
  StatCard,
  StatementBody,
  StatementPeriodPicker,
  entryCaption,
  useMoney,
  type StatementPeriod,
} from '../components';
import { useMarkMyAccountRead, useMyAccount, useMyPayments, useMyStatement } from '../hooks';
import { isZero } from '../money';

function NotShared({ title }: { title: string }) {
  const { t } = useTranslation('clientAccounts');
  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      <EmptyState icon="lock-closed-outline" title={t('viewer.notShared')} />
    </SafeAreaScreen>
  );
}

/**
 * Route `/my-accounts/[relationId]` — the client's "الديون" for one clinic /
 * office (V17 debt screen; same for V18 / V12): totals, the due amount, the
 * unpaid charges and later payments. Read-only; no staff notes or names.
 */
export function ViewerDebtScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rid = relationId ?? '';
  const relation = useMyClinicRelation(rid);
  const q = useMyAccount(rid);
  const markRead = useMarkMyAccountRead(rid);
  const marked = useRef(false);
  useEffect(() => {
    if (!marked.current && q.data && q.data.unread > 0) {
      marked.current = true;
      markRead.mutate();
    }
  }, [q.data, markRead]);

  if (q.error instanceof ApiError && q.error.status === 404)
    return <NotShared title={t('account.title')} />;
  const a = q.data;
  if (!a) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('account.title')} showBack />
        {q.isLoading ? (
          <Loading fill />
        ) : (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        )}
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('account.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.md,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        <AccountHero
          title={t('account.title')}
          subtitle={relation.data?.clinic.name}
          description={t('viewer.description')}
        />
        <Row gap="sm">
          <StatCard
            label={t('account.totalCharged')}
            value={money(a.totalCharged)}
            testID="v-charged"
          />
          <StatCard label={t('account.totalPaid')} value={money(a.totalPaid)} testID="v-paid" />
        </Row>
        <DueCard label={t('account.balance')} value={money(a.balance)} testID="v-balance" />
        {!isZero(a.openingBalance) ? (
          <Alert tone="info" message={t('viewer.carried', { amount: money(a.openingBalance) })} />
        ) : null}

        <Text variant="bodyStrong">{t('account.openCharges')}</Text>
        {a.openCharges.length === 0 ? (
          <Caption>{t('account.noOpenCharges')}</Caption>
        ) : (
          a.openCharges.map((c) => (
            <LedgerRow
              key={c.entryId}
              icon="wallet-outline"
              title={c.description ?? t('types.CHARGE')}
              caption={entryCaption(c.entryDate)}
              amount={money(c.remaining)}
            />
          ))
        )}
        <Text variant="bodyStrong">{t('account.laterPayments')}</Text>
        {a.recentPayments.length === 0 ? (
          <Caption>{t('account.noPayments')}</Caption>
        ) : (
          a.recentPayments.map((p) => (
            <LedgerRow
              key={p.id}
              icon="cash-outline"
              tone="mint"
              title={p.description ?? t('types.PAYMENT')}
              caption={entryCaption(p.entryDate)}
              amount={money(p.amount)}
              amountTone="success"
              struck={p.reversed}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaScreen>
  );
}

/** Route `/my-accounts/[relationId]/payments` — "المدفوعات" (shared `owner_payments`). */
export function ViewerPaymentsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rid = relationId ?? '';
  const q = useMyPayments(rid);
  if (q.error instanceof ApiError && q.error.status === 404)
    return <NotShared title={t('viewer.paymentsTitle')} />;
  return (
    <SafeAreaScreen>
      <AppHeader title={t('viewer.paymentsTitle')} showBack />
      <FlatList
        data={q.payments}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.sm,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        renderItem={({ item: p }) => (
          <LedgerRow
            icon="cash-outline"
            tone="mint"
            title={p.description ?? t('types.PAYMENT')}
            caption={entryCaption(p.entryDate)}
            amount={money(p.amount)}
            amountTone="success"
            struck={p.reversed}
          />
        )}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <EmptyState icon="cash-outline" title={t('account.noPayments')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
      />
    </SafeAreaScreen>
  );
}

/** Route `/my-accounts/[relationId]/statement` — the client's "كشف الحساب". */
export function ViewerStatementScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rid = relationId ?? '';
  const relation = useMyClinicRelation(rid);
  const [period, setPeriod] = useState<StatementPeriod>({});
  const q = useMyStatement(rid, period);
  if (q.error instanceof ApiError && q.error.status === 404)
    return <NotShared title={t('statement.title')} />;
  const org = relation.data?.clinic.name ?? '';
  return (
    <SafeAreaScreen>
      <AppHeader title={t('statement.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.md,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <AccountHero
          icon="list-outline"
          title={t('statement.title')}
          subtitle={org}
          description={t('statement.description')}
        />
        <View>
          <StatementPeriodPicker value={period} onApply={setPeriod} />
        </View>
        <StatementBody query={q} title={`${t('statement.title')} — ${org}`} />
      </ScrollView>
    </SafeAreaScreen>
  );
}
