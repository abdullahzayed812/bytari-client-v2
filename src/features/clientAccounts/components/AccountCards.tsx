import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/typography';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useTone } from '../design';
import { groupDigits } from '../money';

/** `150,000 د.ع` — whole dinars, Western digits, the design's currency suffix. */
export function useMoney() {
  const { t } = useTranslation('clientAccounts');
  return (amount: string | null | undefined) =>
    t('money', { amount: groupDigits(amount && amount !== '' ? amount : '0') });
}

/**
 * V17 `.summary > div` — a white total card ("إجمالي المشتريات" /
 * "إجمالي المدفوع"): muted label, 17px bold value.
 */
export function StatCard({
  label,
  value,
  testID,
}: {
  label: string;
  value: string;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      style={{
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: theme.scheme === 'dark' ? theme.colors.border : '#dce5e9',
        padding: 13,
        rowGap: 4,
      }}
    >
      <Text style={{ fontSize: 12, color: '#647a75' }}>{label}</Text>
      <Text weight="bold" style={{ fontSize: 17, color: theme.colors.textPrimary }}>
        {value}
      </Text>
    </View>
  );
}

/** V17 `.summary .balance` — the full-width "الدين المستحق" card (orange 130° tint). */
export function BalanceCard({
  label,
  value,
  sub,
  testID,
}: {
  label: string;
  value: string;
  sub?: string | null;
  testID?: string;
}) {
  const t = useTone('orange');
  return (
    <LinearGradient
      testID={testID}
      colors={[t.soft, t.surface]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 15, borderWidth: 1, borderColor: t.border, padding: 13, rowGap: 4 }}
    >
      <Text style={{ fontSize: 12, color: t.text }}>{label}</Text>
      <Text weight="bold" style={{ fontSize: 17, color: t.text }}>
        {value}
      </Text>
      {sub ? <Text style={{ fontSize: 11, color: t.text }}>{sub}</Text> : null}
    </LinearGradient>
  );
}

/** Shared caption for a dated entry: `2026-11-30` or `2026-11-30 • note`. */
export function entryCaption(date: string, extra?: string | null): string {
  return extra ? `${formatDate(date)} • ${extra}` : formatDate(date);
}
