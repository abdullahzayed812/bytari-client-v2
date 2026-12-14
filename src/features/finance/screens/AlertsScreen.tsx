import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView } from 'react-native';

import { EmptyBox, Notice, RecordCard, SectionHero, SectionTitle } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useFinanceAlerts } from '../hooks';
import { useFinanceMoney } from '../money';
import type { FinanceAlert } from '../types';
import { useFinanceCaps } from '../useFinanceCaps';

/**
 * Route `/org-finance/[organizationId]/alerts` — "التنبيهات"
 * (`notificationsPage28`): stock and expiry, client payment dates (due within
 * 7 days or overdue) and what is due to suppliers — each group only when the
 * caller holds its permission. Computed on opening; not scheduled pushes.
 */
export default function AlertsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const q = useFinanceAlerts(orgId, caps.canViewAlerts);

  if (caps.ready && !caps.canViewAlerts) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('alertsCenter.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const stockCaption = (a: FinanceAlert) =>
    a.flags
      .map((f) =>
        f === 'OUT'
          ? t('alertsCenter.OUT')
          : f === 'LOW'
            ? t('alertsCenter.LOW', { count: a.quantity ?? 0 })
            : f === 'EXPIRED'
              ? t('alertsCenter.EXPIRED', { date: a.date ? formatDate(a.date) : '' })
              : t('alertsCenter.EXPIRING', { date: a.date ? formatDate(a.date) : '' }),
      )
      .join(' · ');
  const dueCaption = (a: FinanceAlert, no: string) =>
    [
      a.overdue
        ? t('alertsCenter.overdue', { date: formatDate(a.date ?? '') })
        : t('alertsCenter.dueOn', { date: formatDate(a.date ?? '') }),
      a.receiptNo != null ? no : null,
    ]
      .filter(Boolean)
      .join(' · ');

  const data = q.data;
  return (
    <SafeAreaScreen>
      <AppHeader title={t('alertsCenter.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />
        }
      >
        <SectionHero
          tone="gold"
          icon="notifications-outline"
          title={t('alertsCenter.hero')}
          subtitle={t('alertsCenter.heroSub')}
        />
        {!caps.ready || q.isLoading ? (
          <Loading />
        ) : q.error || !data ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <SectionTitle>{t('alertsCenter.all', { count: data.total })}</SectionTitle>
            {data.total === 0 ? (
              <EmptyBox icon="checkmark-circle-outline" text={t('alertsCenter.empty')} />
            ) : null}
            {data.stock.length > 0 ? <SectionTitle>{t('alertsCenter.stock')}</SectionTitle> : null}
            {data.stock.map((a) => (
              <RecordCard
                key={`s-${a.id}`}
                testID={`alert-stock-${a.id}`}
                tone={a.flags.includes('OUT') || a.flags.includes('EXPIRED') ? 'red' : 'gold'}
                icon="cube-outline"
                title={a.title}
                caption={stockCaption(a)}
                tag={{
                  label:
                    a.flags.includes('OUT') || a.flags.includes('EXPIRED')
                      ? t('alertsCenter.urgent')
                      : t('alertsCenter.watch'),
                  tone: a.flags.includes('OUT') || a.flags.includes('EXPIRED') ? 'red' : 'orange',
                }}
                onPress={() => router.push(Routes.orgItem(orgId, a.id) as never)}
              />
            ))}
            {data.clientDues.length > 0 ? (
              <SectionTitle>{t('alertsCenter.clientDues')}</SectionTitle>
            ) : null}
            {data.clientDues.map((a) => (
              <RecordCard
                key={`c-${a.id}`}
                testID={`alert-client-${a.id}`}
                tone={a.overdue ? 'red' : 'blue'}
                icon="time-outline"
                title={t('alertsCenter.clientDue', { name: a.title })}
                caption={dueCaption(a, t('alertsCenter.receiptNo', { no: a.receiptNo }))}
                amount={money(a.amount)}
                amountColor="danger"
                tag={a.overdue ? { label: t('alertsCenter.late'), tone: 'red' } : null}
                onPress={() =>
                  router.push(
                    (a.receiptNo != null && caps.canViewSales
                      ? Routes.orgReceipt(orgId, a.id)
                      : Routes.orgClientLedger(orgId, a.clientId ?? '')) as never,
                  )
                }
              />
            ))}
            {data.supplierDues.length > 0 ? (
              <SectionTitle>{t('alertsCenter.supplierDues')}</SectionTitle>
            ) : null}
            {data.supplierDues.map((a, i) => (
              <RecordCard
                key={`p-${a.id}-${i}`}
                testID={`alert-supplier-${a.id}`}
                tone={a.overdue ? 'red' : 'teal'}
                icon="business-outline"
                title={t('alertsCenter.supplierDue', { name: a.title })}
                caption={dueCaption(a, t('alertsCenter.purchaseNo', { no: a.receiptNo }))}
                amount={money(a.amount)}
                amountColor="danger"
                tag={a.overdue ? { label: t('alertsCenter.late'), tone: 'red' } : null}
                onPress={() => router.push(Routes.orgSupplier(orgId, a.id) as never)}
              />
            ))}
            {(data.dates ?? []).length > 0 ? (
              <SectionTitle>{t('alertsCenter.dates')}</SectionTitle>
            ) : null}
            {(data.dates ?? []).map((a, i) => (
              <RecordCard
                key={`d-${a.id}-${i}`}
                testID={`alert-date-${a.id}`}
                tone={a.flags.includes('TODAY') ? 'red' : 'indigo'}
                icon="calendar-outline"
                title={
                  a.clientName
                    ? `${t('alertsCenter.dateTitle', { name: a.clientName })} — ${a.title}`
                    : a.title
                }
                caption={[a.date ? formatDate(a.date) : null, a.time].filter(Boolean).join(' ')}
                tag={{
                  label: t(
                    `alertsCenter.${a.flags[0] === 'TODAY' || a.flags[0] === 'REMINDER_DUE' ? a.flags[0] : 'UPCOMING'}`,
                  ),
                  tone: a.flags.includes('TODAY')
                    ? 'red'
                    : a.flags.includes('REMINDER_DUE')
                      ? 'orange'
                      : 'blue',
                }}
                onPress={() =>
                  a.clientId
                    ? router.push(Routes.orgCustomerEntries(orgId, a.clientId, 'DATE') as never)
                    : undefined
                }
              />
            ))}
            <Notice icon="information-circle-outline" text={t('alertsCenter.footer')} />
          </>
        )}
      </ScrollView>
    </SafeAreaScreen>
  );
}
