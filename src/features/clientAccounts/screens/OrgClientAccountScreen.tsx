import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView } from 'react-native';

import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { AdjustmentSheet, ChargeSheet, PaymentSheet, entryCaption, useMoney } from '../components';
import {
  DesignButton,
  EmptyBox,
  Notice,
  RecordCard,
  SectionHero,
  SectionTitle,
  TotalsBox,
  useTone,
} from '../design';
import { useOrgAccount } from '../hooks';
import { isZero } from '../money';
import type { AccountEntry, OpenCharge } from '../types';
import { useAccountCaps } from '../useAccountCaps';

/**
 * Route `/org-accounts/[organizationId]/[clientId]` — one client's "الديون"
 * section (V36 / V47 `debtSection`): the section head, "تسجيل تسديد" /
 * "دين جديد", "السجلات" totals, the unpaid debts with their due dates (oldest
 * absorbed first), "التسديدات اللاحقة", the full ledger and the statement.
 */
export default function OrgClientAccountScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const orange = useTone('orange');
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
  const [adjusting, setAdjusting] = useState(false);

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

  const owes = !isZero(a.balance);
  const canPayNow = caps.canPay && owes;
  const canChargeNow = caps.canCharge && a.acceptsCharges;
  const client = { id: a.clientId, displayName: a.client.displayName, balance: a.balance };

  return (
    <SafeAreaScreen>
      <AppHeader title={t('account.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={orange.b}
            colors={[orange.b]}
          />
        }
      >
        <SectionHero
          tone="orange"
          icon="wallet-outline"
          title={t('account.title')}
          subtitle={a.client.displayName}
        />
        {a.client.archived ? <Notice text={t('account.archivedHint')} /> : null}
        {!a.acceptsCharges && !a.client.archived ? <Notice text={t('account.closedHint')} /> : null}

        {canPayNow || canChargeNow ? (
          <Row gap="sm">
            {canPayNow ? (
              <DesignButton
                tone="orange"
                icon="add"
                label={t('payment.cta')}
                onPress={() => setPaying(true)}
                testID="acc-pay"
              />
            ) : null}
            {canChargeNow ? (
              <DesignButton
                tone="orange"
                icon="checkmark"
                label={t('charge.title')}
                onPress={() => setCharging(true)}
                testID="acc-charge"
              />
            ) : null}
          </Row>
        ) : null}

        <SectionTitle>{t('records.title')}</SectionTitle>
        <TotalsBox
          tone="orange"
          rows={[
            {
              label: t('account.totalCharged'),
              value: money(a.totalCharged),
              testID: 'acc-charged',
            },
            {
              label: t('records.netPaid'),
              value: money(a.totalPaid),
              color: 'good',
              testID: 'acc-paid',
            },
            ...(isZero(a.totalAdjusted)
              ? []
              : [
                  {
                    label: t('records.adjusted'),
                    value: money(a.totalAdjusted),
                    color: 'good' as const,
                    testID: 'acc-adjusted',
                  },
                ]),
            {
              label: t('account.balance'),
              value: money(a.balance),
              color: 'danger',
              testID: 'acc-balance',
            },
          ]}
        />

        {owes || a.openCharges.length > 0 ? (
          <>
            <SectionTitle>{t('account.openCharges')}</SectionTitle>
            {a.openCharges.length === 0 ? (
              <EmptyBox text={t('account.noOpenCharges')} />
            ) : (
              a.openCharges.map((c) => <OpenChargeCard key={c.entryId} c={c} />)
            )}
          </>
        ) : null}

        <SectionTitle>{t('account.laterPayments')}</SectionTitle>
        {a.recentPayments.length === 0 ? (
          <EmptyBox text={t('account.noPayments')} icon="cash-outline" />
        ) : (
          a.recentPayments.map((p) => <CreditCard key={p.id} p={p} />)
        )}

        {canPayNow ? (
          <Row>
            <DesignButton
              tone="orange"
              icon="wallet-outline"
              label={t('payment.cta')}
              onPress={() => setPaying(true)}
              testID="acc-pay-bottom"
            />
          </Row>
        ) : null}
        {caps.canReverse && owes ? (
          <Row>
            <DesignButton
              tone="orange"
              variant="soft"
              icon="pricetag-outline"
              label={t('adjust.cta')}
              onPress={() => setAdjusting(true)}
              testID="acc-adjust"
            />
          </Row>
        ) : null}
        <Row gap="sm">
          <DesignButton
            tone="orange"
            variant="outline"
            icon="time-outline"
            label={t('account.ledger')}
            onPress={() => router.push(Routes.orgClientLedger(orgId, clientId) as never)}
            testID="acc-ledger"
          />
          <DesignButton
            tone="teal"
            variant="outline"
            icon="document-text-outline"
            label={t('statement.title')}
            onPress={() => router.push(Routes.orgClientStatement(orgId, clientId) as never)}
            testID="acc-statement"
          />
        </Row>
      </ScrollView>

      <PaymentSheet
        visible={paying}
        onClose={() => setPaying(false)}
        organizationId={orgId}
        client={client}
      />
      <ChargeSheet
        visible={charging}
        onClose={() => setCharging(false)}
        organizationId={orgId}
        clientId={a.clientId}
        clientName={a.client.displayName}
      />
      {caps.canReverse ? (
        <AdjustmentSheet
          visible={adjusting}
          onClose={() => setAdjusting(false)}
          organizationId={orgId}
          client={client}
        />
      ) : null}
    </SafeAreaScreen>
  );
}

/** One unpaid debt: what is left of it, its date and "موعد التسديد" / overdue. */
export function OpenChargeCard({ c }: { c: OpenCharge }) {
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const parts = [
    c.remaining === c.amount ? null : t('account.ofAmount', { amount: money(c.amount) }),
    c.dueDate
      ? c.overdue
        ? t('due.overdueSince', { date: formatDate(c.dueDate) })
        : t('due.on', { date: formatDate(c.dueDate) })
      : null,
  ].filter(Boolean);
  return (
    <RecordCard
      testID={`open-${c.entryId}`}
      tone={c.overdue ? 'pink' : 'orange'}
      icon="receipt-outline"
      title={c.description ?? t('types.CHARGE')}
      caption={entryCaption(c.entryDate, parts.join(' • ') || null)}
      amount={money(c.remaining)}
      amountColor="danger"
      tag={c.overdue ? { label: t('due.overdue'), tone: 'red' } : null}
    />
  );
}

/** A later payment (green, "تسديد") or discount (blue, "خصم"); struck when reversed. */
function CreditCard({ p }: { p: AccountEntry }) {
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const adjustment = p.type === 'ADJUSTMENT';
  return (
    <RecordCard
      testID={`credit-${p.id}`}
      tone={adjustment ? 'blue' : 'green'}
      icon={adjustment ? 'pricetag-outline' : 'wallet-outline'}
      title={money(p.amount)}
      caption={entryCaption(p.entryDate, p.description ?? p.internalNote)}
      tag={
        adjustment
          ? { label: t('records.adjustTag'), tone: 'blue' }
          : { label: t('records.paymentTag'), tone: 'green' }
      }
      struck={Boolean(p.reversedByEntryId)}
    />
  );
}
