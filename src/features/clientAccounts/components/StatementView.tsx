import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { Alert, EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Row } from '@/components/layout';
import { Caption, Text } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { shareText } from '@/lib';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import type { Statement, StatementRow } from '../types';

import { DueCard, StatCard, useMoney } from './AccountCards';

export interface StatementPeriod {
  from?: string;
  to?: string;
}

/** The from / to filter + "عرض الفترة" (design `statement25`). Applies only on press. */
export function StatementPeriodPicker({
  value,
  onApply,
}: {
  value: StatementPeriod;
  onApply: (p: StatementPeriod) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const [from, setFrom] = useState(value.from ?? '');
  const [to, setTo] = useState(value.to ?? '');
  const bad = (v: string) => v.trim() !== '' && !isValidIsoDate(v.trim());
  return (
    <View style={{ rowGap: theme.spacing.sm }}>
      <Row gap="sm">
        <View style={{ flex: 1 }}>
          <DateFieldInput label={t('statement.from')} value={from} onChangeText={setFrom} />
        </View>
        <View style={{ flex: 1 }}>
          <DateFieldInput label={t('statement.to')} value={to} onChangeText={setTo} />
        </View>
      </Row>
      <Button
        label={t('statement.apply')}
        variant="outline"
        leftIcon="filter-outline"
        disabled={bad(from) || bad(to)}
        onPress={() => onApply({ from: from.trim() || undefined, to: to.trim() || undefined })}
      />
    </View>
  );
}

function rowLabel(r: StatementRow, t: (k: string) => string): string {
  if (r.description) return r.description;
  return t(`types.${r.type}`);
}

/**
 * The statement: opening debt, every movement with its running balance, the
 * closing debt for the period and the debt due now. Share sends a plain-text
 * copy (no file is generated on the device).
 */
export function StatementBody({
  query,
  title,
}: {
  query: { data?: Statement; isLoading: boolean; error: unknown; refetch: () => unknown };
  title: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const tt = t as unknown as (k: string) => string;
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const money = useMoney();
  const s = query.data;
  if (query.isLoading) return <Loading />;
  if (!s) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const share = () => {
    const period =
      s.from || s.to
        ? t('statement.periodLine', {
            from: s.from ? formatDate(s.from) : '—',
            to: s.to ? formatDate(s.to) : '—',
          })
        : t('statement.allTime');
    const lines = [
      title,
      period,
      `${t('statement.opening')}: ${money(s.openingBalance)}`,
      ...s.rows.map(
        (r) =>
          `${formatDate(r.entryDate)} | ${rowLabel(r, tt)} | ${
            r.debit !== '0' ? `+${money(r.debit)}` : `-${money(r.credit)}`
          } | ${money(r.balance)}`,
      ),
      `${t('statement.closing')}: ${money(s.closingBalance)}`,
      `${t('statement.current')}: ${money(s.currentBalance)}`,
    ];
    // Web without a share sheet → clipboard; never throws (see `shareText`).
    void shareText(lines.join('\n')).then((outcome) => {
      if (outcome === 'copied') toast.show({ tone: 'success', message: tc('share.copied') });
      else if (outcome === 'unavailable')
        toast.show({ tone: 'info', message: tc('share.unavailable') });
    });
  };

  return (
    <View style={{ rowGap: theme.spacing.md }}>
      <Row gap="sm">
        <StatCard
          label={t('statement.opening')}
          value={money(s.openingBalance)}
          testID="st-opening"
        />
        <StatCard
          label={t('statement.closing')}
          value={money(s.closingBalance)}
          testID="st-closing"
        />
      </Row>
      {s.truncated ? <Alert tone="warning" message={t('statement.truncated')} /> : null}
      {s.rows.length === 0 ? (
        <EmptyState icon="list-outline" title={t('statement.empty')} />
      ) : (
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.xl,
            borderWidth: 1,
            borderColor: theme.colors.border,
            overflow: 'hidden',
          }}
        >
          <Row
            gap="sm"
            style={{ padding: theme.spacing.sm, backgroundColor: theme.colors.surfaceMuted }}
          >
            <Caption style={{ flex: 1.2 }}>{t('statement.cols.date')}</Caption>
            <Caption style={{ flex: 2 }}>{t('statement.cols.item')}</Caption>
            <Caption style={{ flex: 1.3 }}>{t('statement.cols.amount')}</Caption>
            <Caption style={{ flex: 1.3 }}>{t('statement.cols.balance')}</Caption>
          </Row>
          {s.rows.map((r) => {
            const debit = r.debit !== '0';
            return (
              <Row
                key={r.entryId}
                gap="sm"
                style={{
                  padding: theme.spacing.sm,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.border,
                }}
              >
                <Caption style={{ flex: 1.2 }}>{formatDate(r.entryDate)}</Caption>
                <Text variant="caption" style={{ flex: 2 }} numberOfLines={2}>
                  {rowLabel(r, tt)}
                </Text>
                <Text
                  variant="caption"
                  weight="bold"
                  style={{ flex: 1.3, color: debit ? theme.colors.danger : theme.colors.success }}
                >
                  {debit ? `+${money(r.debit)}` : `-${money(r.credit)}`}
                </Text>
                <Text variant="caption" weight="bold" style={{ flex: 1.3 }}>
                  {money(r.balance)}
                </Text>
              </Row>
            );
          })}
        </View>
      )}
      <DueCard label={t('statement.current')} value={money(s.currentBalance)} testID="st-current" />
      <Button
        label={t('statement.share')}
        variant="outline"
        leftIcon="share-outline"
        onPress={share}
      />
    </View>
  );
}
