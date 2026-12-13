import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, Loading, useToast } from '@/components/feedback';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { shareText } from '@/lib';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { DesignButton, EmptyBox, INK, Notice, useFieldStyle, useTone, type Tone } from '../design';
import { printStatementHtml, statementHtml } from '../statementPrint';
import type { Statement, StatementRow } from '../types';

import { useMoney } from './AccountCards';

export interface StatementPeriod {
  from?: string;
  to?: string;
}

/**
 * The من / إلى filter + "عرض الفترة" (V36 `statement25`, V17 `dates8`).
 * Applies only on press; an invalid date disables it.
 */
export function StatementPeriodPicker({
  value,
  onApply,
  tone = 'teal',
}: {
  value: StatementPeriod;
  onApply: (p: StatementPeriod) => void;
  tone?: Tone;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const field = useFieldStyle(tone);
  const [from, setFrom] = useState(value.from ?? '');
  const [to, setTo] = useState(value.to ?? '');
  const bad = (v: string) => v.trim() !== '' && !isValidIsoDate(v.trim());
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.scheme === 'dark' ? theme.colors.border : '#dce5e9',
        borderRadius: 15,
        padding: 13,
        rowGap: theme.spacing.sm,
      }}
    >
      <Row gap="sm" style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <DateFieldInput
            label={t('statement.from')}
            value={from}
            onChangeText={setFrom}
            fieldStyle={field.fieldStyle}
            labelColor={field.labelColor}
            testID="st-from"
          />
        </View>
        <View style={{ flex: 1 }}>
          <DateFieldInput
            label={t('statement.to')}
            value={to}
            onChangeText={setTo}
            fieldStyle={field.fieldStyle}
            labelColor={field.labelColor}
            testID="st-to"
          />
        </View>
      </Row>
      <Row>
        <DesignButton
          tone={tone}
          variant={tone === 'teal' ? 'outline' : 'solid'}
          icon="search-outline"
          label={t('statement.apply')}
          disabled={bad(from) || bad(to)}
          onPress={() => onApply({ from: from.trim() || undefined, to: to.trim() || undefined })}
          testID="st-apply"
        />
      </Row>
    </View>
  );
}

function rowLabel(r: StatementRow, t: (k: string) => string): string {
  if (r.description) return r.description;
  return t(`types.${r.type}`);
}

/**
 * The statement panel (V36 `statement25` / V17 `statement8`): "org — client"
 * heading, period, opening debt, the movements table with the running debt,
 * the period's closing debt (tinted box) and the debt due now; then
 * "طباعة / حفظ PDF" and "مشاركة كشف الحساب".
 *
 * `variant="org"` = V36's 3 columns (التاريخ / البيان · الحركة · الدين);
 * `variant="viewer"` = V17's 4 (البيان / التاريخ · مشتريات · مدفوع · الدين).
 */
export function StatementBody({
  query,
  heading,
  variant,
  tone = 'teal',
}: {
  query: { data?: Statement; isLoading: boolean; error: unknown; refetch: () => unknown };
  heading: string;
  variant: 'org' | 'viewer';
  tone?: Tone;
}) {
  const theme = useTheme();
  const { t, i18n } = useTranslation('clientAccounts');
  const tt = t as unknown as (k: string) => string;
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const money = useMoney();
  const tn = useTone(tone);
  const [printing, setPrinting] = useState(false);
  const s = query.data;
  if (query.isLoading) return <Loading />;
  if (!s) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const period = `${s.from ? formatDate(s.from) : t('print.fromStart')} — ${
    s.to ? formatDate(s.to) : t('print.untilNow')
  }`;
  const columns =
    variant === 'org'
      ? [t('print.dateItem'), t('print.movement'), t('print.debt')]
      : [t('print.dateItem'), t('print.purchases'), t('print.paid'), t('print.debt')];
  const headerBg =
    theme.scheme === 'dark' ? theme.colors.surfaceMuted : variant === 'org' ? '#e4f4ed' : '#e1f6f7';
  const lineColor = theme.scheme === 'dark' ? theme.colors.border : '#dbe5e6';

  const share = () => {
    const lines = [
      heading,
      period,
      t('print.openingLine', { amount: money(s.openingBalance) }),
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

  const print = async () => {
    setPrinting(true);
    const ok = await printStatementHtml(
      statementHtml(s, {
        heading,
        period,
        openingLine: t('print.openingLine', { amount: money(s.openingBalance) }),
        columns,
        closing: t('statement.closing'),
        current: t('statement.current'),
        generated: t('print.generated', { date: formatDate(businessToday()) }),
        rowLabel: (r) => rowLabel(r, tt),
        money,
        variant,
        // The printed page follows the language (ar / ku → RTL).
        dir: i18n.dir() === 'rtl' ? 'rtl' : 'ltr',
      }),
    );
    setPrinting(false);
    if (!ok) toast.show({ tone: 'danger', message: t('print.failed') });
  };

  const cell = { fontSize: 11, color: theme.colors.textPrimary } as const;
  return (
    <View style={{ rowGap: theme.spacing.md }}>
      {s.truncated ? <Notice text={t('statement.truncated')} /> : null}
      <View
        testID="statement-panel"
        style={{
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: lineColor,
          borderRadius: 15,
          padding: 12,
          rowGap: 10,
        }}
      >
        <Text weight="bold" style={{ fontSize: 16, color: tn.text }}>
          {heading}
        </Text>
        <Text style={{ fontSize: 11, color: INK.muted }}>{period}</Text>
        <Text testID="st-opening" style={{ fontSize: 13, color: theme.colors.textPrimary }}>
          {t('print.openingLine', { amount: money(s.openingBalance) })}
        </Text>

        {s.rows.length === 0 ? (
          <EmptyBox text={t('statement.empty')} icon="list-outline" />
        ) : (
          <View>
            <Row style={{ backgroundColor: headerBg, paddingVertical: 9, paddingHorizontal: 4 }}>
              {columns.map((c, i) => (
                <Text
                  key={c}
                  weight="bold"
                  style={{ ...cell, flex: i === 0 ? 1.6 : 1, color: tn.text }}
                  numberOfLines={1}
                >
                  {c}
                </Text>
              ))}
            </Row>
            {s.rows.map((r) => {
              const credit = r.debit === '0';
              return (
                <View key={r.entryId} testID={`st-row-${r.entryId}`}>
                  <Row
                    style={{
                      paddingVertical: 9,
                      paddingHorizontal: 4,
                      borderBottomWidth: 1,
                      borderBottomColor: lineColor,
                      alignItems: 'flex-start',
                    }}
                  >
                    <View style={{ flex: 1.6, rowGap: 2 }}>
                      <Text style={cell}>{formatDate(r.entryDate)}</Text>
                      <Text
                        weight={credit ? 'regular' : 'bold'}
                        style={{ ...cell, color: credit ? theme.colors.textPrimary : INK.green }}
                        numberOfLines={2}
                      >
                        {rowLabel(r, tt)}
                      </Text>
                    </View>
                    {variant === 'viewer' ? (
                      <>
                        <Text style={{ ...cell, flex: 1 }}>{money(r.debit)}</Text>
                        <Text style={{ ...cell, flex: 1 }}>{money(r.credit)}</Text>
                      </>
                    ) : (
                      <Text style={{ ...cell, flex: 1 }}>
                        {credit ? `-${money(r.credit)}` : money(r.debit)}
                      </Text>
                    )}
                    <Text style={{ ...cell, flex: 1 }}>{money(r.balance)}</Text>
                  </Row>
                </View>
              );
            })}
          </View>
        )}

        {variant === 'org' ? (
          <>
            <View style={{ backgroundColor: tn.soft, borderRadius: 12, padding: 12, rowGap: 4 }}>
              <Text style={{ fontSize: 13, color: theme.colors.textPrimary }}>
                {t('statement.closing')}:
              </Text>
              <Text
                testID="st-closing"
                weight="bold"
                style={{ fontSize: 15, color: theme.colors.textPrimary }}
              >
                {money(s.closingBalance)}
              </Text>
            </View>
            <Text testID="st-current" style={{ fontSize: 13, color: theme.colors.textPrimary }}>
              {t('statement.current')}: {money(s.currentBalance)}
            </Text>
          </>
        ) : (
          // V17 `.line` rows.
          <View>
            {[
              { k: 'st-closing', label: t('statement.closing'), v: s.closingBalance },
              { k: 'st-current', label: t('statement.current'), v: s.currentBalance },
            ].map((line, i) => (
              <Row
                key={line.k}
                style={{
                  justifyContent: 'space-between',
                  paddingVertical: 8,
                  borderBottomWidth: i === 0 ? 1 : 0,
                  borderBottomColor: theme.scheme === 'dark' ? theme.colors.border : '#e9eeec',
                }}
              >
                <Text style={{ fontSize: 13, color: theme.colors.textPrimary }}>{line.label}</Text>
                <Text
                  testID={line.k}
                  weight="bold"
                  style={{ fontSize: 13, color: theme.colors.textPrimary }}
                >
                  {money(line.v)}
                </Text>
              </Row>
            ))}
          </View>
        )}
      </View>

      <Row>
        <DesignButton
          tone={tone}
          icon="print-outline"
          label={t('print.cta')}
          loading={printing}
          onPress={() => void print()}
          testID="st-print"
        />
      </Row>
      <Row>
        <DesignButton
          tone={tone}
          variant="outline"
          icon="paper-plane-outline"
          label={t('print.share')}
          onPress={share}
          testID="st-share"
        />
      </Row>
    </View>
  );
}
