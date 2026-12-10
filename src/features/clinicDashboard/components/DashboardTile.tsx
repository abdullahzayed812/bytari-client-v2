import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/content';
import { Caption, Text } from '@/components/typography';
import { physicalLeft } from '@/lib/rtl';
import { useTheme, type ColorTokens } from '@/theme';

export type DashboardTone = { surface: keyof ColorTokens; accent: keyof ColorTokens };

/** The design's counter red (V36 bundle: "#ce4655, min 21px, top-left of the card"). */
const COUNTER_RED = '#ce4655';
const COUNTER_SIZE = 21;

/**
 * One dashboard icon tile (V36 "ic-tile"): tinted card, icon, label, an
 * optional gray total under the label and a red counter pinned to the card's
 * physical top-left — the counter never renders at 0.
 */
export function DashboardTile({
  icon,
  tone,
  label,
  count,
  badge,
  badgeLabel,
  onPress,
  minWidth = '45%',
  grow = true,
  testID,
}: {
  icon: IconName;
  tone: DashboardTone;
  label: string;
  /** Neutral total under the label (e.g. number of animals). */
  count?: number;
  /** Red counter (unread / pending / new); hidden at 0. */
  badge?: number;
  badgeLabel?: string;
  onPress: () => void;
  minWidth?: `${number}%` | number;
  /** false: keep the tile at minWidth instead of stretching to fill a short row. */
  grow?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const n = badge ?? 0;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={n > 0 && badgeLabel ? `${label}، ${badgeLabel}` : label}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexGrow: grow ? 1 : 0,
          minWidth,
          ...(grow ? null : { width: minWidth }),
          alignItems: 'center',
          rowGap: theme.spacing.sm,
          paddingVertical: theme.spacing.lg,
          paddingHorizontal: theme.spacing.sm,
          borderRadius: theme.radius.xl,
          backgroundColor: theme.colors[tone.surface],
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      {n > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: 6,
            ...physicalLeft(6),
            minWidth: COUNTER_SIZE,
            height: COUNTER_SIZE,
            paddingHorizontal: 5,
            borderRadius: COUNTER_SIZE / 2,
            backgroundColor: COUNTER_RED,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="overline" weight="bold" style={{ color: '#fff' }}>
            {n > 99 ? '99+' : String(n)}
          </Text>
        </View>
      ) : null}
      <Icon name={icon} size="iconLg" color={tone.accent} />
      <Text variant="label" style={{ textAlign: 'center' }} numberOfLines={2}>
        {label}
      </Text>
      {count !== undefined ? <Caption>{count}</Caption> : null}
    </Pressable>
  );
}
