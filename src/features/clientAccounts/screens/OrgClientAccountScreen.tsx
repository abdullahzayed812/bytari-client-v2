import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Alert, EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import {
  AccountHero,
  ChargeSheet,
  DueCard,
  LedgerRow,
  PaymentSheet,
  StatCard,
  entryCaption,
  useMoney,
} from '../components';
import { useOrgAccount } from '../hooks';
import { isZero } from '../money';
import { useAccountCaps } from '../useAccountCaps';

/**
 * Route `/org-accounts/[organizationId]/[clientId]` — one client's "الديون"
 * (V47 `debtInfo`, reached from the client profile tile or the debts page):
 * totals, the due amount, unpaid charges (oldest payments absorbed first),
 * later payments, "تسجيل تسديد" / "دين جديد", the full ledger and statement.
 */
export default function OrgClientAccountScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const params = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
    action?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const clientId = params.clientId ?? '';
  const caps = useAccountCaps(orgId);
  const q = useOrgAccount(orgId, caps.canView ? clientId : undefined);
  const [paying, setPaying] = useState(params.action === 'pay');
  const [charging, setCharging] = useState(params.action === 'charge');

  const a = q.data;
  if ((caps.ready && !caps.canView) || (q.error instanceof ApiError && q.error.status === 404)) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('account.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  if (!a) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('account.title')} showBack />
        {q.isLoading || !caps.ready ? (
          <Loading fill />
        ) : (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        )}
      </SafeAreaScreen>
    );
  }

  const canPayNow = caps.canPay && !isZero(a.balance);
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
          subtitle={a.client.displayName}
          description={t('account.description')}
        />
        {a.client.archived ? <Alert tone="info" message={t('account.archivedHint')} /> : null}
        {!a.acceptsCharges && !a.client.archived ? (
          <Alert tone="info" message={t('account.closedHint')} />
        ) : null}

        <Row gap="sm">
          <StatCard
            label={t('account.totalCharged')}
            value={money(a.totalCharged)}
            testID="acc-charged"
          />
          <StatCard label={t('account.totalPaid')} value={money(a.totalPaid)} testID="acc-paid" />
        </Row>
        <DueCard label={t('account.balance')} value={money(a.balance)} testID="acc-balance" />

        <Row gap="sm">
          {canPayNow ? (
            <View style={{ flex: 1 }}>
              <Button
                label={t('payment.cta')}
                leftIcon="cash-outline"
                onPress={() => setPaying(true)}
                testID="acc-pay"
              />
            </View>
          ) : null}
          {caps.canCharge && a.acceptsCharges ? (
            <View style={{ flex: 1 }}>
              <Button
                label={t('charge.title')}
                variant="outline"
                leftIcon="add"
                onPress={() => setCharging(true)}
                testID="acc-charge"
              />
            </View>
          ) : null}
        </Row>

        <Text variant="bodyStrong">{t('account.openCharges')}</Text>
        {a.openCharges.length === 0 ? (
          <Caption>{t('account.noOpenCharges')}</Caption>
        ) : (
          a.openCharges.map((c) => (
            <LedgerRow
              key={c.entryId}
              icon="wallet-outline"
              title={c.description ?? t('types.CHARGE')}
              caption={
                c.remaining === c.amount
                  ? entryCaption(c.entryDate)
                  : entryCaption(c.entryDate, t('account.ofAmount', { amount: money(c.amount) }))
              }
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
              caption={entryCaption(p.entryDate, p.internalNote)}
              amount={money(p.amount)}
              amountTone="success"
              struck={Boolean(p.reversedByEntryId)}
            />
          ))
        )}

        <Row gap="sm">
          <View style={{ flex: 1 }}>
            <Button
              label={t('account.ledger')}
              variant="outline"
              leftIcon="time-outline"
              onPress={() => router.push(Routes.orgClientLedger(orgId, clientId) as never)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={t('statement.title')}
              variant="outline"
              leftIcon="list-outline"
              onPress={() => router.push(Routes.orgClientStatement(orgId, clientId) as never)}
            />
          </View>
        </Row>
      </ScrollView>

      <PaymentSheet
        visible={paying}
        onClose={() => setPaying(false)}
        organizationId={orgId}
        client={{ id: a.clientId, displayName: a.client.displayName, balance: a.balance }}
      />
      <ChargeSheet
        visible={charging}
        onClose={() => setCharging(false)}
        organizationId={orgId}
        clientId={a.clientId}
        clientName={a.client.displayName}
      />
    </SafeAreaScreen>
  );
}
