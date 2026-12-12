import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/content';
import { Row } from '@/components/layout';
import { Caption, Heading, Text } from '@/components/typography';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { groupDigits } from '../money';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** `150,000 د.ع` — whole dinars, Western digits, the design's currency suffix. */
export function useMoney() {
  const { t } = useTranslation('clientAccounts');
  return (amount: string | null | undefined) =>
    t('money', { amount: groupDigits(amount && amount !== '' ? amount : '0') });
}

/** The section head ("v27-hero"): amber wallet icon, title, subtitle, a line of help. */
export function AccountHero({
  title,
  subtitle,
  description,
  icon = 'wallet-outline',
}: {
  title: string;
  subtitle?: string | null;
  description?: string | null;
  icon?: IoniconName;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.dashboardAmberSurface,
        borderRadius: theme.radius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.md,
      }}
    >
      <Row gap="md">
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: theme.radius.lg,
            backgroundColor: theme.colors.dashboardAmberAccent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={24} color="#fff" />
        </View>
        <View style={{ flex: 1, rowGap: 2 }}>
          <Heading level={3} style={{ color: theme.colors.dashboardAmberAccent }}>
            {title}
          </Heading>
          {subtitle ? <Caption>{subtitle}</Caption> : null}
          {description ? <Caption>{description}</Caption> : null}
        </View>
      </Row>
    </View>
  );
}

/** One of the two white total cards ("إجمالي المشتريات" / "إجمالي المدفوع"). */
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
        borderRadius: theme.radius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.md,
        rowGap: theme.spacing.xs,
      }}
    >
      <Caption>{label}</Caption>
      <Text variant="title" weight="bold">
        {value}
      </Text>
    </View>
  );
}

/**
 * The amber due card — "الدين المستحق" (one account) or the solid
 * "إجمالي الديون المستحقة" banner of the debts page (`solid`).
 */
export function DueCard({
  label,
  value,
  solid,
  testID,
}: {
  label: string;
  value: string;
  solid?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const fg = solid ? '#fff' : theme.colors.dashboardAmberAccent;
  return (
    <View
      testID={testID}
      style={{
        backgroundColor: solid
          ? theme.colors.dashboardAmberAccent
          : theme.colors.dashboardAmberSurface,
        borderRadius: theme.radius.xl,
        borderWidth: solid ? 0 : 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.lg,
        rowGap: theme.spacing.xs,
      }}
    >
      <Caption style={{ color: fg }}>{label}</Caption>
      <Heading level={solid ? 1 : 2} style={{ color: fg }}>
        {value}
      </Heading>
    </View>
  );
}

/** One ledger line (unpaid charge / payment / debtor): icon tile, title, caption, amount. */
export function LedgerRow({
  icon,
  tone = 'amber',
  title,
  caption,
  amount,
  amountTone = 'default',
  struck,
  onPress,
  testID,
}: {
  icon: IoniconName;
  tone?: 'amber' | 'mint' | 'rose' | 'violet';
  title: string;
  caption?: string | null;
  amount: string;
  amountTone?: 'default' | 'danger' | 'success';
  /** A reversed entry — kept in the history, drawn struck through. */
  struck?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const accent = {
    amber: theme.colors.dashboardAmberAccent,
    mint: theme.colors.dashboardMintAccent,
    rose: theme.colors.dashboardRoseAccent,
    violet: theme.colors.dashboardVioletAccent,
  }[tone];
  const amountColor =
    amountTone === 'danger'
      ? theme.colors.danger
      : amountTone === 'success'
        ? theme.colors.success
        : theme.colors.textPrimary;
  const body = (
    <Row
      gap="md"
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: theme.radius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.md,
        opacity: struck ? 0.6 : 1,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: theme.radius.lg,
          backgroundColor: accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={22} color="#fff" />
      </View>
      <View style={{ flex: 1, rowGap: 2 }}>
        <Text
          variant="bodyStrong"
          numberOfLines={1}
          style={struck ? { textDecorationLine: 'line-through' } : undefined}
        >
          {title}
        </Text>
        {caption ? <Caption numberOfLines={2}>{caption}</Caption> : null}
      </View>
      <Text
        variant="bodyStrong"
        style={{ color: amountColor, textDecorationLine: struck ? 'line-through' : 'none' }}
      >
        {amount}
      </Text>
      {onPress ? <Icon name="chevron-forward" directional size="iconSm" color="textMuted" /> : null}
    </Row>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title} ${amount}`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {body}
    </Pressable>
  );
}

/** Shared caption for a dated entry: `2026-11-30` or `2026-11-30 • note`. */
export function entryCaption(date: string, extra?: string | null): string {
  return extra ? `${formatDate(date)} • ${extra}` : formatDate(date);
}
