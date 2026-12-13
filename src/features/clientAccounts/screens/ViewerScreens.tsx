import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView } from 'react-native';

import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { useAuth } from '@/features/auth';
import { useMyClinicRelation } from '@/features/clinicClients/hooks';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import {
  BalanceCard,
  StatCard,
  StatementBody,
  StatementPeriodPicker,
  entryCaption,
  useMoney,
  type StatementPeriod,
} from '../components';
import { EmptyBox, Notice, RecordCard, SectionHero, SectionTitle } from '../design';
import { useMarkMyAccountRead, useMyAccount, useMyPayments, useMyStatement } from '../hooks';
import { isZero } from '../money';
import type { ViewerEntry } from '../types';

function NotShared({ title }: { title: string }) {
  const { t } = useTranslation('clientAccounts');
  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      <EmptyState icon="lock-closed-outline" title={t('viewer.notShared')} />
    </SafeAreaScreen>
  );
}

/** A later payment / discount, as the client sees it (V17 `payments`). */
function ViewerCredit({ p }: { p: ViewerEntry }) {
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const adjustment = p.type === 'ADJUSTMENT';
  return (
    <RecordCard
      testID={`v-credit-${p.id}`}
      tone={adjustment ? 'blue' : 'teal'}
      icon={adjustment ? 'pricetag-outline' : 'cash-outline'}
      title={p.description ?? t(`types.${p.type}`)}
      caption={entryCaption(p.entryDate)}
      amount={money(p.amount)}
      amountColor="brand"
      tag={adjustment ? { label: t('records.adjustTag'), tone: 'blue' } : null}
      struck={p.reversed}
    />
  );
}

/**
 * Route `/my-accounts/[relationId]` — the client's "الديون" for one clinic /
 * office (V17 debt screen; same for V18 / V12): purchases / paid, the debt
 * due, the unpaid debts with "موعد التسديد", later payments. Read-only; no
 * staff notes or names.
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
  const overdue = a.openCharges.filter((c) => c.overdue);
  return (
    <SafeAreaScreen>
      <AppHeader title={t('account.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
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
        <SectionHero
          tone="orange"
          icon="wallet-outline"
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
        <BalanceCard
          label={t('account.balance')}
          value={money(a.balance)}
          sub={
            isZero(a.totalAdjusted) ? null : `${t('records.adjusted')}: ${money(a.totalAdjusted)}`
          }
          testID="v-balance"
        />
        {overdue.length > 0 ? (
          <Notice
            icon="alarm-outline"
            text={t('due.overdueAmount', {
              amount: money(overdue.reduce((sum, c) => sum + BigInt(c.remaining), 0n).toString()),
            })}
          />
        ) : null}
        {!isZero(a.openingBalance) ? (
          <Notice text={t('viewer.carried', { amount: money(a.openingBalance) })} />
        ) : null}

        <SectionTitle>{t('account.openCharges')}</SectionTitle>
        {a.openCharges.length === 0 ? (
          <EmptyBox text={t('account.noOpenCharges')} />
        ) : (
          a.openCharges.map((c) => (
            <RecordCard
              key={c.entryId}
              testID={`v-open-${c.entryId}`}
              tone={c.overdue ? 'pink' : 'orange'}
              icon="wallet-outline"
              title={c.description ?? t('types.CHARGE')}
              caption={
                c.dueDate
                  ? `${
                      c.overdue
                        ? t('due.overdueSince', { date: formatDate(c.dueDate) })
                        : t('due.on', { date: formatDate(c.dueDate) })
                    }`
                  : entryCaption(c.entryDate)
              }
              amount={money(c.remaining)}
              amountColor="brand"
              tag={c.overdue ? { label: t('due.overdue'), tone: 'red' } : null}
            />
          ))
        )}
        <SectionTitle>{t('account.laterPayments')}</SectionTitle>
        {a.recentPayments.length === 0 ? (
          <EmptyBox text={t('account.noPayments')} icon="cash-outline" />
        ) : (
          a.recentPayments.map((p) => <ViewerCredit key={p.id} p={p} />)
        )}
      </ScrollView>
    </SafeAreaScreen>
  );
}

/** Route `/my-accounts/[relationId]/payments` — "التسديدات" (shared `owner_payments`). */
export function ViewerPaymentsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rid = relationId ?? '';
  const relation = useMyClinicRelation(rid);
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
          rowGap: 10,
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
        ListHeaderComponent={
          <SectionHero
            tone="teal"
            icon="cash-outline"
            title={t('viewer.paymentsTitle')}
            subtitle={relation.data?.clinic.name}
            description={t('viewer.paymentsDescription')}
          />
        }
        ListHeaderComponentStyle={{ marginBottom: 3 }}
        renderItem={({ item: p }) => <ViewerCredit p={p} />}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <EmptyBox icon="cash-outline" text={t('account.noPayments')} />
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

/** Route `/my-accounts/[relationId]/statement` — the client's "كشف الحساب" (V17 `statement8`). */
export function ViewerStatementScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { user } = useAuth();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rid = relationId ?? '';
  const relation = useMyClinicRelation(rid);
  const [period, setPeriod] = useState<StatementPeriod>({});
  const q = useMyStatement(rid, period);
  if (q.error instanceof ApiError && q.error.status === 404)
    return <NotShared title={t('statement.title')} />;
  const org = relation.data?.clinic.name ?? '';
  const me = user ? `${user.firstName} ${user.lastName}`.trim() : '';
  return (
    <SafeAreaScreen>
      <AppHeader title={t('statement.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <SectionHero
          tone="teal"
          icon="document-text-outline"
          title={t('statement.title')}
          subtitle={org}
          description={t('statement.description')}
        />
        <StatementPeriodPicker value={period} onApply={setPeriod} tone="green" />
        <StatementBody
          query={q}
          variant="viewer"
          tone="green"
          heading={me ? `${org} — ${me}` : org}
        />
      </ScrollView>
    </SafeAreaScreen>
  );
}
