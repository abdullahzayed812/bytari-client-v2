import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { groupDigits } from '../money';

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

export interface PaperOrg {
  name: string;
  address?: string | null;
  phone?: string | null;
  logoUrl?: string | null;
}

export function PaperFrame({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.frame, style]}>{children}</View>;
}

export function PaperHeader({ org }: { org: PaperOrg }) {
  const { t } = useTranslation('sales');
  const sub = [org.address, org.phone].filter(Boolean).join(' · ');
  return (
    <Row gap="md" style={styles.head}>
      <View style={styles.logo}>
        {org.logoUrl ? (
          <Image
            source={{ uri: org.logoUrl }}
            style={{ width: 54, height: 54 }}
            resizeMode="cover"
          />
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
  return (
    <View style={[styles.meta, wide ? { flexBasis: '100%' } : { flex: 1 }]}>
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
  const { t } = useTranslation('sales');
  const blanks = Math.max(0, minRows - lines.length);
  return (
    <View style={styles.table}>
      <Row style={[styles.tr, { backgroundColor: PAPER.soft }]}>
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
          <Row style={styles.tr}>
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
        <Row key={`blank-${i}`} style={[styles.tr, { height: 28 }]}>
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
  return (
    <View style={[styles.td, { width: `${w}%` }]}>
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
  const { t } = useTranslation('sales');
  return (
    <Row style={styles.total}>
      <Text style={{ color: '#fff', fontSize: 13 }}>{t('sale.total')}</Text>
      <Text testID={testID} weight="bold" style={{ color: '#fff', fontSize: 16 }}>
        {groupDigits(amount)}
      </Text>
    </Row>
  );
}

export function PaperSign() {
  const { t } = useTranslation('sales');
  return (
    <Row style={styles.sign}>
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
  const theme = useTheme();
  return (
    <View style={styles.balance}>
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
