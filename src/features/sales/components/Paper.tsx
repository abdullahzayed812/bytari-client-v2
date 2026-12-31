import { createContext, useContext, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { physicalRow } from '@/lib/rtl';
import { useTheme } from '@/theme';

import { groupDigits, useAmountLabels, useSalesMoney } from '../money';
import type { ReceiptCurrency, ReceiptTheme } from '../types';

/**
 * The design's paper receipt (V36 / V47 `.invoice-paper`, matched to the
 * "وصل جديد" sheet): the organization head band, the bordered meta block
 * (receipt no. / date / customer), the 4-column table, the total row, the
 * balances and the signature line. Shared by the new receipt (the form IS the
 * paper), the receipt preview, the customer's own receipts and the settings
 * preview, so they all look the same.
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

/** Fixed parts of the design that do not follow the template. */
export const PAPER_FIXED = {
  frame: '#d7dfe1',
  field: '#ffffff',
  fieldBorder: '#dbe4e9',
  cellInput: '#f9fbfc',
  cellInputBorder: '#dce3e8',
  danger: '#b54b55',
} as const;

/**
 * The colours of one receipt template — the V47 / V36 receipt variables:
 * `--rline` (borders + titles), `--rblue` (text + inner rules), `--rsoft`
 * (head / table-head fill) and `--rbg` (the paper). DEFAULT keeps this app's
 * original teal palette.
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

const PaperContext = createContext<{ colors: PaperColors; logoUrl: string | null }>({
  colors: { ...PAPER },
  logoUrl: null,
});
/** The colours of the enclosing {@link PaperFrame}. */
export const usePaper = () => useContext(PaperContext);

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
      <View style={[styles.frame, { backgroundColor: colors.bg }, style]}>{children}</View>
    </PaperContext.Provider>
  );
}

/**
 * `.paper-head`: the soft band with the name and "للخدمات البيطرية" on the
 * physical left and the logo on the physical right, in both directions.
 */
export function PaperHeader({ org }: { org: PaperOrg }) {
  const { t } = useTranslation('sales');
  const { colors: P, logoUrl: themeLogo } = usePaper();
  const logo = themeLogo ?? org.logoUrl;
  return (
    <Row
      gap="md"
      style={[
        styles.head,
        { flexDirection: physicalRow(), backgroundColor: P.soft, borderColor: P.accent },
      ]}
    >
      <View style={{ flex: 1, rowGap: 2, alignItems: 'center' }}>
        <Text
          weight="bold"
          style={{ color: P.accent, fontSize: 20, textAlign: 'center' }}
          numberOfLines={2}
        >
          {org.name}
        </Text>
        <Text style={{ color: P.ink, fontSize: 11, textAlign: 'center' }}>
          {t('receipt.services')}
        </Text>
        {org.address ? (
          <Text style={{ color: P.ink, fontSize: 11, textAlign: 'center' }} numberOfLines={2}>
            {org.address}
          </Text>
        ) : null}
        {org.phone ? (
          <Text style={{ color: P.ink, fontSize: 11, textAlign: 'center' }}>{org.phone}</Text>
        ) : null}
      </View>
      <View testID="paper-logo" style={[styles.logo, { borderColor: P.accent }]}>
        {logo ? (
          <Image source={{ uri: logo }} style={{ width: 47, height: 47 }} resizeMode="cover" />
        ) : (
          <Text weight="bold" style={{ color: P.accent, fontSize: 20 }}>
            {org.name.trim().charAt(0)}
          </Text>
        )}
      </View>
    </Row>
  );
}

/** `.paper-meta`: the bordered two-column block holding the {@link PaperMeta} cells. */
export function PaperMetaBox({ children }: { children: ReactNode }) {
  const { colors: P } = usePaper();
  return <View style={[styles.metaBox, { borderColor: P.accent }]}>{children}</View>;
}

/** The white field box of a meta / balance cell (`.paper-meta input`). */
export function PaperField({
  children,
  style,
  testID,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors: P } = usePaper();
  return (
    <View testID={testID} style={[styles.field, { borderBottomColor: `${P.ink}88` }, style]}>
      {children}
    </View>
  );
}

/** One meta cell: the bold label over its field (text, or an input passed as children). */
export function PaperMeta({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const { colors: P } = usePaper();
  return (
    <View style={[styles.meta, wide ? { flexBasis: '100%' } : { flex: 1 }]}>
      <Text weight="bold" style={{ color: P.accent, fontSize: 11 }}>
        {label}
      </Text>
      {typeof children === 'string' ? (
        <PaperField>
          <Text weight="bold" style={{ color: P.ink, fontSize: 13 }} numberOfLines={2}>
            {children}
          </Text>
        </PaperField>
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

/** Column widths (%): المبلغ الكلي | التفاصيل / المادة | العدد | السعر. */
export const PAPER_COLUMNS = [24, 36, 15, 25] as const;

/**
 * The table shell: the head row, then `children` rows ({@link PaperTr}),
 * padded with blank ruled rows up to `minRows`.
 */
export function PaperTableFrame({
  children,
  rows,
  minRows = 7,
}: {
  children: ReactNode;
  /** How many rows `children` renders (for the blank padding). */
  rows: number;
  minRows?: number;
}) {
  const { colors: P } = usePaper();
  const { t } = useTranslation('sales');
  const blanks = Math.max(0, minRows - rows);
  const heads = [t('sale.colTotal'), t('sale.colDetails'), t('sale.colQty'), t('sale.colPrice')];
  return (
    <View style={[styles.table, { borderColor: P.accent }]}>
      <Row style={{ backgroundColor: P.soft, borderBottomWidth: 1, borderBottomColor: P.accent }}>
        {heads.map((h, i) => (
          <PaperCell key={h} w={PAPER_COLUMNS[i] ?? 25} head first={i === 0}>
            {h}
          </PaperCell>
        ))}
      </Row>
      {children}
      {Array.from({ length: blanks }, (_, i) => (
        <PaperTr key={`blank-${i}`} style={{ height: 30 }}>
          {PAPER_COLUMNS.map((w, c) => (
            <PaperCell key={c} w={w} first={c === 0}>
              {' '}
            </PaperCell>
          ))}
        </PaperTr>
      ))}
    </View>
  );
}

/** One table row with its dotted bottom rule. */
export function PaperTr({
  children,
  style,
  testID,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors: P } = usePaper();
  return (
    <View
      testID={testID}
      style={[styles.tr, { flexDirection: 'row', borderBottomColor: `${P.ink}55` }, style]}
    >
      {children}
    </View>
  );
}

/** One cell (`w` %), with the vertical rule; text children are styled, nodes rendered as given. */
export function PaperCell({
  w,
  head,
  first,
  bold,
  sub,
  children,
}: {
  w: number;
  head?: boolean;
  first?: boolean;
  bold?: boolean;
  sub?: string | null;
  children: ReactNode;
}) {
  const { colors: P } = usePaper();
  return (
    <View
      style={[
        styles.td,
        {
          width: `${w}%`,
          borderStartWidth: first ? 0 : 1,
          borderStartColor: head ? P.accent : P.ink,
        },
      ]}
    >
      {typeof children === 'string' ? (
        <Text
          weight={head || bold ? 'bold' : 'regular'}
          style={{ color: head ? P.accent : P.ink, fontSize: head ? 11 : 12, textAlign: 'center' }}
          numberOfLines={head ? 2 : 3}
        >
          {children}
        </Text>
      ) : (
        children
      )}
      {sub ? (
        <Text style={{ color: P.muted, fontSize: 10, textAlign: 'center' }}>{sub}</Text>
      ) : null}
    </View>
  );
}

/** `paperTable` for an issued receipt — read-only lines, padded to `minRows`. */
export function PaperTable({ lines, minRows = 7 }: { lines: PaperLine[]; minRows?: number }) {
  return (
    <PaperTableFrame rows={lines.length} minRows={minRows}>
      {lines.map((l) => (
        <PaperTr key={l.key}>
          <PaperCell w={PAPER_COLUMNS[0]} first bold>
            {groupDigits(l.total)}
          </PaperCell>
          <PaperCell w={PAPER_COLUMNS[1]} sub={l.sub}>
            {l.name}
          </PaperCell>
          <PaperCell w={PAPER_COLUMNS[2]}>{l.quantity}</PaperCell>
          <PaperCell w={PAPER_COLUMNS[3]}>{groupDigits(l.price)}</PaperCell>
        </PaperTr>
      ))}
    </PaperTableFrame>
  );
}

/**
 * `.paper-total` — "المجموع فقط (د.ع)" on the soft cell | the amount on white
 * (the unit follows the receipt's currency).
 */
export function PaperTotal({
  amount,
  currency,
  testID,
}: {
  amount: string;
  currency?: ReceiptCurrency | null;
  testID?: string;
}) {
  const { colors: P } = usePaper();
  const labels = useAmountLabels(currency);
  const money = useSalesMoney(currency);
  return (
    <Row style={[styles.total, { borderColor: P.accent }]}>
      <View style={[styles.totalLabel, { backgroundColor: P.soft, borderEndColor: P.accent }]}>
        <Text weight="bold" style={{ color: P.accent, fontSize: 12 }}>
          {labels.total}
        </Text>
      </View>
      <View style={styles.totalValue}>
        <Text
          testID={testID}
          weight="bold"
          style={{ color: P.accent, fontSize: 14, fontWeight: '900' }}
        >
          {money(amount)}
        </Text>
      </View>
    </Row>
  );
}

/** `.paper-sign` — "الخطأ والسهو مرجوع للطرفين" and "التوقيع:" over a dotted line. */
export function PaperSign() {
  const { colors: P } = usePaper();
  const { t } = useTranslation('sales');
  return (
    <Row style={[styles.sign, { borderTopColor: P.accent }]}>
      <Text style={{ color: P.ink, fontSize: 11, flex: 1 }}>{t('sale.sign')}</Text>
      <Row gap="xs" style={{ alignItems: 'flex-end' }}>
        <Text weight="bold" style={{ color: P.ink, fontSize: 11 }}>
          {t('sale.signature')}
        </Text>
        <View
          style={{
            width: 80,
            borderBottomWidth: 1,
            borderStyle: 'dotted',
            borderColor: P.ink,
            marginBottom: 3,
          }}
        />
      </Row>
    </Row>
  );
}

/** `.paper-balances` — the dashed-top two-column block of {@link PaperBalance}s. */
export function PaperBalances({ children }: { children: ReactNode }) {
  const { colors: P } = usePaper();
  return <View style={[styles.balances, { borderTopColor: P.accent }]}>{children}</View>;
}

/** Label over its field: "المدفوع", "المتبقي", "موعد التسديد". */
export function PaperBalance({
  label,
  value,
  danger,
  wide,
  testID,
}: {
  label: string;
  value: ReactNode;
  danger?: boolean;
  wide?: boolean;
  testID?: string;
}) {
  const { colors: P } = usePaper();
  const theme = useTheme();
  return (
    <View style={[styles.balance, wide ? { flexBasis: '100%' } : null]}>
      <Text weight="bold" style={{ color: P.accent, fontSize: 11 }}>
        {label}
      </Text>
      {typeof value === 'string' ? (
        <PaperField>
          <Text
            testID={testID}
            weight="bold"
            style={{ color: danger ? theme.colors.danger : P.ink, fontSize: 14 }}
          >
            {value}
          </Text>
        </PaperField>
      ) : (
        value
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderColor: PAPER_FIXED.frame,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    rowGap: 10,
  },
  head: {
    alignItems: 'center',
    borderWidth: 1,
    borderBottomWidth: 2,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  logo: {
    width: 47,
    height: 47,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  metaBox: {
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 9,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 7,
  },
  meta: { rowGap: 4, minWidth: 110 },
  field: {
    minHeight: 33,
    backgroundColor: PAPER_FIXED.field,
    borderWidth: 1,
    borderColor: PAPER_FIXED.fieldBorder,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    justifyContent: 'center',
  },
  table: { borderWidth: 1, borderRadius: 6, overflow: 'hidden', backgroundColor: '#fff' },
  tr: { borderBottomWidth: 1, alignItems: 'stretch' },
  td: { paddingHorizontal: 3, paddingVertical: 5, justifyContent: 'center' },
  total: { borderWidth: 1, borderRadius: 4, overflow: 'hidden', alignItems: 'stretch' },
  totalLabel: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderEndWidth: 1,
  },
  totalValue: {
    width: '35%',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
  },
  sign: {
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderStyle: 'dashed',
    paddingTop: 10,
    columnGap: 10,
  },
  balances: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    paddingTop: 9,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 8,
  },
  balance: { flex: 1, minWidth: 120, rowGap: 4 },
});
