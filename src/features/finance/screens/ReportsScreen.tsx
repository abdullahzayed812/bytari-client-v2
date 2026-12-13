import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import {
  AmountBanner,
  DashStat,
  DesignButton,
  EmptyBox,
  FilterChip,
  Notice,
  RecordCard,
  SectionTitle,
  TotalsBox,
  useFieldStyle,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { DateFieldInput } from '@/features/farmShared';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { normalizeIsoDate } from '@/utils/localDate';

import { useFinanceReport } from '../hooks';
import { useFinanceMoney } from '../money';
import { PERIODS, periodRange, type PeriodKey } from '../period';
import { useFinanceCaps } from '../useFinanceCaps';

/**
 * Route `/org-finance/[organizationId]/reports` — "التقارير" (`reportsPage`).
 * Every figure comes from one server computation: net sales (receipts −
 * returns), their cost, expenses and "صافي الربح التقديري"; current client
 * and supplier debts are all-period; "المواد الأكثر مبيعاً (صافي الكميات)".
 */
export default function ReportsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const field = useFieldStyle('indigo');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const [tab, setTab] = useState<PeriodKey | 'custom'>('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [custom, setCustom] = useState<{ from?: string; to?: string }>({});
  const [badPeriod, setBadPeriod] = useState(false);
  const period = tab === 'custom' ? custom : periodRange(tab, businessToday());
  const q = useFinanceReport(orgId, period, caps.canViewReports);

  if (caps.ready && !caps.canViewReports) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('reports.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const apply = () => {
    const f = from.trim() ? normalizeIsoDate(from.trim()) : undefined;
    const tt = to.trim() ? normalizeIsoDate(to.trim()) : undefined;
    if (f === null || tt === null || (f && tt && f > tt)) {
      setBadPeriod(true);
      return;
    }
    setBadPeriod(false);
    setCustom({ from: f, to: tt });
    setTab('custom');
  };

  const r = q.data;
  const salesWord = caps.isClinic ? 'Clinic' : 'Office';
  return (
    <SafeAreaScreen>
      <AppHeader title={t('reports.title')} showBack />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />
        }
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Row gap="sm">
            {PERIODS.map((p) => (
              <FilterChip
                key={p}
                tone="indigo"
                label={t(`reports.periods.${p}`)}
                selected={tab === p}
                onPress={() => setTab(p)}
                testID={`report-period-${p}`}
              />
            ))}
          </Row>
        </ScrollView>
        <Row gap="sm">
          <View style={{ flex: 1 }}>
            <DateFieldInput
              label={t('reports.from')}
              value={from}
              onChangeText={setFrom}
              fieldStyle={field.fieldStyle}
              labelColor={field.labelColor}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DateFieldInput
              label={t('reports.to')}
              value={to}
              onChangeText={setTo}
              fieldStyle={field.fieldStyle}
              labelColor={field.labelColor}
            />
          </View>
        </Row>
        <Row>
          <DesignButton
            tone="indigo"
            variant={tab === 'custom' ? 'solid' : 'soft'}
            icon="calendar-outline"
            label={t('reports.apply')}
            onPress={apply}
            testID="report-apply"
          />
        </Row>
        {badPeriod ? <Notice text={t('reports.badPeriod')} /> : null}

        {!caps.ready || q.isLoading ? (
          <Loading />
        ) : q.error || !r ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <AmountBanner
              tone={r.netProfit.startsWith('-') ? 'red' : 'green'}
              label={t('reports.profit')}
              amount={money(r.netProfit)}
              sub={t(`reports.profitSub${salesWord}`)}
              testID="report-profit"
            />
            <Row gap="sm">
              <DashStat
                tone="purple"
                icon="receipt-outline"
                value={money(r.netSales)}
                label={t(`reports.netSales${salesWord}`)}
                testID="report-net-sales"
              />
              <DashStat
                tone="teal"
                icon="pricetags-outline"
                value={money(r.costOfSales)}
                label={t(`reports.cost${salesWord}`)}
                testID="report-cost"
              />
            </Row>
            <Row gap="sm">
              <DashStat
                tone="orange"
                icon="wallet-outline"
                value={money(r.expenses)}
                label={t('reports.expenses')}
                testID="report-expenses"
              />
              <DashStat
                tone="red"
                icon="alert-circle-outline"
                value={money(r.customerDebt)}
                label={t('reports.customerDebt')}
                testID="report-customer-debt"
              />
            </Row>
            {r.uncostedLines > 0 ? (
              <Notice text={t('reports.uncosted', { count: r.uncostedLines })} />
            ) : null}
            <TotalsBox
              tone="indigo"
              rows={[
                {
                  label: t('reports.salesTotal', { count: r.receiptsCount }),
                  value: money(r.salesTotal),
                },
                { label: t('reports.salesReturns'), value: money(r.salesReturns), color: 'danger' },
                { label: t('reports.purchases'), value: money(r.purchasesTotal) },
                { label: t('reports.purchaseReturns'), value: money(r.purchaseReturns) },
                {
                  label: t('reports.supplierDebt'),
                  value: money(r.supplierDebt),
                  color: r.supplierDebt === '0' ? 'ink' : 'danger',
                },
              ]}
            />

            <SectionTitle>{t('reports.topItems')}</SectionTitle>
            {r.topItems.length === 0 ? (
              <EmptyBox icon="bar-chart-outline" text={t('reports.topEmpty')} />
            ) : (
              r.topItems.map((x, i) => (
                <RecordCard
                  key={`${x.name}-${i}`}
                  testID={`report-top-${i}`}
                  tone="indigo"
                  icon="trending-up-outline"
                  title={`${i + 1}. ${x.name}`}
                  caption={t('reports.topQty', { count: x.quantity })}
                  amount={money(x.amount)}
                  amountColor="ink"
                />
              ))
            )}

            {r.expensesByCategory.length > 0 ? (
              <>
                <SectionTitle>{t('reports.byCategory')}</SectionTitle>
                <TotalsBox
                  tone="orange"
                  rows={r.expensesByCategory.map((c) => ({
                    label: t(`categories.${c.category}`),
                    value: money(c.amount),
                  }))}
                />
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaScreen>
  );
}
