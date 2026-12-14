import { createContext, useContext, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { groupDigits } from '../money';
import type { ReceiptTheme } from '../types';

/**
 * The design's paper receipt (`.invoice-paper`): a cream sheet with the
 * organization header, the meta row (receipt no. / date / customer), the
 * 4-column table, the total band, balances and the signature line. Used for
 * the new-sale draft and the receipt preview, so both look the same.
 */
export const PAPER = {
  bg: '#fffdf7',
  border: '#d9cfb4',
  ink: '#203a33',
  accent: '#15727f',
  soft: '#e1f6f7',
  muted: '#7b867f',
  rule: '#e6dcc3',
} as const;

export type PaperColors = { [K in keyof typeof PAPER]: string };

/**
 * The colours of one receipt template — the V47 / V36 receipt variables:
 * `--rline` (borders + titles), `--rblue` (text + inner rules), `--rsoft`
 * (head / table-head fill) and `--rbg` (the paper). DEFAULT keeps this app's
 * original look.
 */
export function paperColors(theme?: ReceiptTheme | null): PaperColors {
  if (!theme || theme.template === 'DEFAULT') return { ...PAPER };
  return {
    bg: theme.bgColor,
    border: theme.lineColor,
    ink: theme.secondaryColor,
    accent: theme.lineColor,
    soft: theme.softColor,
    muted: theme.secondaryColor,
    rule: `${theme.secondaryColor}55`,
  };
}

/** The default soft fill — the original header stays unfilled. */
const PAPER_SOFT_DEFAULT: string = PAPER.soft;

const PaperContext = createContext<{ colors: PaperColors; logoUrl: string | null }>({
  colors: { ...PAPER },
  logoUrl: null,
});
const usePaper = () => useContext(PaperContext);

export interface PaperOrg {
  name: string;
  address?: string | null;
  phone?: string | null;
  logoUrl?: string | null;
}

/** The sheet; `theme` (the org's "إعدادات الوصل") colours everything inside it. */
export function PaperFrame({
  children,
  style,
  theme,
}: {
  children: ReactNode;
  style?: ViewStyle;
  theme?: ReceiptTheme | null;
}) {
  const colors = paperColors(theme);
  return (
    <PaperContext.Provider value={{ colors, logoUrl: theme?.logoUrl ?? null }}>
      <View
        style={[styles.frame, { backgroundColor: colors.bg, borderColor: colors.border }, style]}
      >
        {children}
      </View>
    </PaperContext.Provider>
  );
}

export function PaperHeader({ org }: { org: PaperOrg }) {
  const { t } = useTranslation('sales');
  const { colors: PAPER, logoUrl: themeLogo } = usePaper();
  const logo = themeLogo ?? org.logoUrl;
  const sub = [org.address, org.phone].filter(Boolean).join(' · ');
  return (
    <Row
      gap="md"
      style={[
        styles.head,
        { borderBottomColor: PAPER.accent },
        PAPER.soft !== PAPER_SOFT_DEFAULT
          ? { backgroundColor: PAPER.soft, borderRadius: 10, padding: 8 }
          : null,
      ]}
    >
      <View style={[styles.logo, { borderColor: PAPER.rule }]}>
        {logo ? (
          <Image source={{ uri: logo }} style={{ width: 54, height: 54 }} resizeMode="cover" />
        ) : (
          <Text weight="bold" style={{ color: PAPER.accent, fontSize: 22 }}>
            {org.name.trim().charAt(0)}
          </Text>
        )}
      </View>
      <View style={{ flex: 1, rowGap: 2 }}>
        <Text weight="bold" style={{ color: PAPER.accent, fontSize: 17 }} numberOfLines={2}>
          {org.name}
        </Text>
        <Text style={{ color: PAPER.ink, fontSize: 12 }}>{t('receipt.services')}</Text>
        {sub ? (
          <Text style={{ color: PAPER.muted, fontSize: 11 }} numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}

/** One meta cell: muted label over its value (or an input passed as children). */
export function PaperMeta({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const { colors: PAPER } = usePaper();
  return (
    <View
      style={[
        styles.meta,
        { borderBottomColor: PAPER.rule },
        wide ? { flexBasis: '100%' } : { flex: 1 },
      ]}
    >
      <Text style={{ color: PAPER.muted, fontSize: 11 }}>{label}</Text>
      {typeof children === 'string' ? (
        <Text weight="bold" style={{ color: PAPER.ink, fontSize: 13 }} numberOfLines={2}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

export interface PaperLine {
  key: string;
  name: string;
  sub?: string | null;
  quantity: string;
  price: string;
  total: string;
}

/** `paperTable` — المبلغ الكلي | التفاصيل / المادة | العدد | السعر, padded to `minRows`. */
export function PaperTable({
  lines,
  minRows = 7,
  renderExtra,
}: {
  lines: PaperLine[];
  minRows?: number;
  renderExtra?: (key: string) => ReactNode;
}) {
  const { colors: PAPER } = usePaper();
  const { t } = useTranslation('sales');
  const blanks = Math.max(0, minRows - lines.length);
  return (
    <View style={[styles.table, { borderColor: PAPER.border }]}>
      <Row style={[styles.tr, { borderBottomColor: PAPER.rule, backgroundColor: PAPER.soft }]}>
        <Cell w={24} head>
          {t('sale.colTotal')}
        </Cell>
        <Cell w={36} head>
          {t('sale.colDetails')}
        </Cell>
        <Cell w={15} head>
          {t('sale.colQty')}
        </Cell>
        <Cell w={25} head>
          {t('sale.colPrice')}
        </Cell>
      </Row>
      {lines.map((l) => (
        <View key={l.key}>
          <Row style={[styles.tr, { borderBottomColor: PAPER.rule }]}>
            <Cell w={24}>{groupDigits(l.total)}</Cell>
            <Cell w={36} sub={l.sub}>
              {l.name}
            </Cell>
            <Cell w={15}>{l.quantity}</Cell>
            <Cell w={25}>{groupDigits(l.price)}</Cell>
          </Row>
          {renderExtra?.(l.key)}
        </View>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <Row key={`blank-${i}`} style={[styles.tr, { borderBottomColor: PAPER.rule, height: 28 }]}>
          <Cell w={24}> </Cell>
          <Cell w={36}> </Cell>
          <Cell w={15}> </Cell>
          <Cell w={25}> </Cell>
        </Row>
      ))}
    </View>
  );
}

function Cell({
  w,
  head,
  sub,
  children,
}: {
  w: number;
  head?: boolean;
  sub?: string | null;
  children: ReactNode;
}) {
  const { colors: PAPER } = usePaper();
  return (
    <View style={[styles.td, { borderStartColor: PAPER.rule, width: `${w}%` }]}>
      <Text
        weight={head ? 'bold' : 'regular'}
        style={{ color: head ? PAPER.accent : PAPER.ink, fontSize: head ? 11 : 12 }}
        numberOfLines={head ? 2 : 3}
      >
        {children}
      </Text>
      {sub ? <Text style={{ color: PAPER.muted, fontSize: 10 }}>{sub}</Text> : null}
    </View>
  );
}

/** `.paper-total` — "المجموع فقط (د.ع)" band. */
export function PaperTotal({ amount, testID }: { amount: string; testID?: string }) {
  const { colors: PAPER } = usePaper();
  const { t } = useTranslation('sales');
  return (
    <Row style={[styles.total, { backgroundColor: PAPER.accent }]}>
      <Text style={{ color: '#fff', fontSize: 13 }}>{t('sale.total')}</Text>
      <Text testID={testID} weight="bold" style={{ color: '#fff', fontSize: 16 }}>
        {groupDigits(amount)}
      </Text>
    </Row>
  );
}

export function PaperSign() {
  const { colors: PAPER } = usePaper();
  const { t } = useTranslation('sales');
  return (
    <Row style={[styles.sign, { borderTopColor: PAPER.rule }]}>
      <Text style={{ color: PAPER.muted, fontSize: 11 }}>{t('sale.sign')}</Text>
      <Text style={{ color: PAPER.muted, fontSize: 11 }}>{t('sale.signature')}</Text>
    </Row>
  );
}

/** Label ↔ value pair in the balances grid. */
export function PaperBalance({
  label,
  value,
  danger,
  testID,
}: {
  label: string;
  value: ReactNode;
  danger?: boolean;
  testID?: string;
}) {
  const { colors: PAPER } = usePaper();
  const theme = useTheme();
  return (
    <View style={[styles.balance, { borderColor: PAPER.rule }]}>
      <Text style={{ color: PAPER.muted, fontSize: 11 }}>{label}</Text>
      {typeof value === 'string' ? (
        <Text
          testID={testID}
          weight="bold"
          style={{ color: danger ? theme.colors.danger : PAPER.ink, fontSize: 14 }}
        >
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: PAPER.bg,
    borderColor: PAPER.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    rowGap: 12,
  },
  head: {
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: PAPER.accent,
    paddingBottom: 10,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PAPER.rule,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  meta: {
    borderBottomWidth: 1,
    borderBottomColor: PAPER.rule,
    paddingBottom: 6,
    rowGap: 3,
    minWidth: 110,
  },
  table: { borderWidth: 1, borderColor: PAPER.rule, borderRadius: 8, overflow: 'hidden' },
  tr: { borderBottomWidth: 1, borderBottomColor: PAPER.rule, alignItems: 'stretch' },
  td: {
    paddingHorizontal: 5,
    paddingVertical: 6,
    borderStartWidth: StyleSheet.hairlineWidth,
    borderStartColor: PAPER.rule,
    justifyContent: 'center',
  },
  total: {
    backgroundColor: PAPER.accent,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sign: {
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: PAPER.rule,
    borderStyle: 'dashed',
    paddingTop: 10,
  },
  balance: {
    flex: 1,
    minWidth: 120,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: PAPER.rule,
    borderRadius: 10,
    padding: 9,
    rowGap: 3,
  },
});
