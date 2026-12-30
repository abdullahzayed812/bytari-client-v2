import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import {
  DesignButton,
  EmptyBox,
  INK,
  Notice,
  RecordCard,
  SectionHero,
  SectionTitle,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useFinanceAlerts, useMarkAlertsRead } from '../hooks';
import { useFinanceMoney } from '../money';
import type { FinanceAlert } from '../types';
import { useFinanceCaps } from '../useFinanceCaps';

/**
 * Route `/org-finance/[organizationId]/alerts` — "التنبيهات"
 * (`notificationsPage28`): stock and expiry, client payment dates (due within
 * 7 days or overdue) and what is due to suppliers — each group only when the
 * caller holds its permission. Computed on opening; not scheduled pushes.
 * Each member marks alerts read ("تحديد كمقروء" / "تحديد الكل كمقروء", or by
 * opening one); the dashboard badge counts the unread ones. An alert whose
 * condition changes (low → out, a new due date) is unread again.
 */
export default function AlertsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const q = useFinanceAlerts(orgId, caps.canViewAlerts);
  const mark = useMarkAlertsRead(orgId);
  const toast = useToast();
  const markRead = (keys?: string[]) =>
    mark.mutate(keys, {
      onError: () => toast.show({ tone: 'danger', message: t('alertsCenter.markFailed') }),
    });
  /** Opening an alert marks it read, then goes to it. */
  const open = (a: FinanceAlert, go: () => void) => {
    if (a.key && a.read === false) markRead([a.key]);
    go();
  };
  /** The unread chip + "تحديد كمقروء" under an unread alert. */
  const readFooter = (a: FinanceAlert) =>
    a.key && a.read === false ? (
      <Row gap="sm" style={{ alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <Row gap="xs" style={{ alignItems: 'center' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#d9822b' }} />
          <Text weight="bold" style={{ color: '#b0661d', fontSize: 11 }}>
            {t('alertsCenter.unread')}
          </Text>
        </Row>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('alertsCenter.markRead')} — ${a.title}`}
          onPress={() => markRead([a.key as string])}
          hitSlop={8}
          testID={`alert-read-${a.key}`}
        >
          <Text weight="bold" style={{ color: '#087861', fontSize: 12 }}>
            {t('alertsCenter.markRead')}
          </Text>
        </Pressable>
      </Row>
    ) : null;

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
            {data.total > 0 && data.unread != null ? (
              <Row gap="sm" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Text
                  testID="alerts-unread"
                  weight="bold"
                  style={{ color: data.unread > 0 ? '#b0661d' : INK.muted, fontSize: 12, flex: 1 }}
                >
                  {data.unread > 0
                    ? t('alertsCenter.unreadCount', { count: data.unread })
                    : t('alertsCenter.allRead')}
                </Text>
                <DesignButton
                  tone="teal"
                  variant="soft"
                  icon="checkmark-done-outline"
                  label={t('alertsCenter.markAllRead')}
                  onPress={() => markRead(undefined)}
                  disabled={data.unread === 0 || mark.isPending}
                  testID="alerts-read-all"
                />
              </Row>
            ) : null}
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
                onPress={() => open(a, () => router.push(Routes.orgItem(orgId, a.id) as never))}
                footer={readFooter(a)}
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
                  open(a, () =>
                    router.push(
                      (a.receiptNo != null && caps.canViewSales
                        ? Routes.orgReceipt(orgId, a.id)
                        : Routes.orgClientLedger(orgId, a.clientId ?? '')) as never,
                    ),
                  )
                }
                footer={readFooter(a)}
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
                onPress={() => open(a, () => router.push(Routes.orgSupplier(orgId, a.id) as never))}
                footer={readFooter(a)}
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
                  open(a, () => {
                    if (a.clientId)
                      router.push(Routes.orgCustomerEntries(orgId, a.clientId, 'DATE') as never);
                  })
                }
                footer={readFooter(a)}
              />
            ))}
            <Notice icon="information-circle-outline" text={t('alertsCenter.footer')} />
          </>
        )}
      </ScrollView>
    </SafeAreaScreen>
  );
}
