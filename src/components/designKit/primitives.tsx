import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Icon } from '@/components/content';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';

/**
 * The V36 visual language (shared kit), taken verbatim from the HTML designs
 * (Clinic Dashboard V36 `palette` / `.v5hero` / `.v5add` / `.totals` /
 * `.record` / `.hero` / `.empty` / `.tag`, shared by Office V47, Breeder V18,
 * Field V12 and Customer V17). Each tone is the design's 4-tuple
 * `[a, b, soft, text]`: gradient light → dark, the tinted surface, and ink.
 *
 * The app shell (AppHeader, Cairo font, bottom tabs) stays the app's own —
 * see the design-pass report for that documented difference.
 */
export const PALETTE = {
  green: { a: '#07977c', b: '#08745a', soft: '#e3f7ef', text: '#09664e' },
  blue: { a: '#357ed9', b: '#2457b0', soft: '#e6f0ff', text: '#255da8' },
  purple: { a: '#9c64d9', b: '#7540b7', soft: '#f1e8ff', text: '#7441ac' },
  orange: { a: '#df892a', b: '#b85b13', soft: '#fff0dc', text: '#975017' },
  pink: { a: '#dc668e', b: '#b73768', soft: '#ffe9f0', text: '#a93661' },
  indigo: { a: '#536bd6', b: '#3b46a8', soft: '#e9edff', text: '#414ca6' },
  teal: { a: '#239caa', b: '#15727f', soft: '#e1f6f7', text: '#176c76' },
  gray: { a: '#588da6', b: '#386583', soft: '#e9f2f9', text: '#38647d' },
  mint: { a: '#69a341', b: '#397a36', soft: '#edf6e1', text: '#427232' },
  cyan: { a: '#3e9cb7', b: '#226d8b', soft: '#e1f5fb', text: '#246e85' },
  gold: { a: '#d5a021', b: '#9b6b0e', soft: '#fff5d5', text: '#805b11' },
  /** The design's `red` tile tone is the pink tuple. */
  red: { a: '#dc668e', b: '#b73768', soft: '#ffe9f0', text: '#a93661' },
} as const;
export type Tone = keyof typeof PALETTE;

/** Design neutrals (`:root` of V36). */
export const INK = {
  ink: '#18342b',
  muted: '#788982',
  line: '#e4ebe7',
  red: '#cf4d55',
  green: '#087b58',
  title: '#12473a',
  emptyBorder: '#cddad3',
} as const;

/** `color-mix(in srgb, hex pct%, white)` — the design's tinted borders. */
export function mixWhite(hex: string, pct: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number) => {
    const c = (n >> shift) & 255;
    return Math.round(c * (pct / 100) + 255 * (1 - pct / 100))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/** The tone, adapted to the active scheme (dark mode keeps the accents, swaps the tints). */
export function useTone(tone: Tone) {
  const theme = useTheme();
  const p = PALETTE[tone];
  const dark = theme.scheme === 'dark';
  return {
    ...p,
    soft: dark ? theme.colors.surfaceMuted : p.soft,
    text: dark ? p.a : p.text,
    border: dark ? theme.colors.border : mixWhite(p.b, 20),
    recordBorder: dark ? theme.colors.border : mixWhite(p.b, 17),
    fieldBorder: dark ? theme.colors.border : mixWhite(p.b, 24),
    /** `.v5tile` border: color-mix(a 23%, white). */
    tileBorder: dark ? theme.colors.border : mixWhite(p.a, 23),
    /** `.dashstat` border: color-mix(a 15%, white). */
    statBorder: dark ? theme.colors.border : mixWhite(p.a, 15),
    surface: theme.colors.surface,
  };
}

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** `.bubble` — gradient a→b (145°) rounded square, white icon. */
export function Bubble({
  icon,
  tone = 'green',
  size = 47,
}: {
  icon: IoniconName;
  tone?: Tone;
  size?: number;
}) {
  const p = PALETTE[tone];
  return (
    <LinearGradient
      colors={[p.a, p.b]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: size >= 44 ? 15 : 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#ffffff35',
        shadowColor: p.b,
        shadowOpacity: 0.18,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
      }}
    >
      <Ionicons name={icon} size={Math.round(size * 0.47)} color="#fff" />
    </LinearGradient>
  );
}

/**
 * `.v5hero` — the section head: soft→white gradient card, coloured title,
 * "client • description" line.
 */
export function SectionHero({
  tone,
  icon,
  title,
  subtitle,
  description,
  chevron,
  testID,
}: {
  tone: Tone;
  icon: IoniconName;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  /** Trailing chevron when the hero is a link card (V47 "المنتجات المعروضة"). */
  chevron?: boolean;
  testID?: string;
}) {
  const t = useTone(tone);
  return (
    <LinearGradient
      testID={testID}
      colors={[t.soft, t.surface]}
      locations={[0, 0.9]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { borderColor: t.border }]}
    >
      <Row gap="md">
        <Bubble icon={icon} tone={tone} />
        <View style={{ flex: 1, rowGap: 2 }}>
          <Text weight="bold" style={{ color: t.b, fontSize: 17 }}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ color: INK.muted, fontSize: 11 }} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
          {description ? (
            <Text style={{ color: INK.muted, fontSize: 11 }}>{description}</Text>
          ) : null}
        </View>
        {chevron ? (
          <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
        ) : null}
      </Row>
    </LinearGradient>
  );
}

/**
 * `.v5area .hero` — the solid banner of a section page ("إجمالي الديون
 * المستحقة"): gradient b→a (130°), white text, the two faint rings.
 */
export function AmountBanner({
  tone,
  label,
  amount,
  sub,
  testID,
}: {
  tone: Tone;
  label: string;
  amount: string;
  sub?: string | null;
  testID?: string;
}) {
  const p = PALETTE[tone];
  return (
    <LinearGradient
      testID={testID}
      colors={[p.b, p.a]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.banner}
    >
      {/* `.hero:before/:after` — physical top-left rings (CSS `left`). */}
      <View
        pointerEvents="none"
        style={[styles.ring, { width: 180, height: 180, left: -68, top: -105 }]}
      />
      <View
        pointerEvents="none"
        style={[styles.ring, { width: 140, height: 140, left: -48, top: -66 }]}
      />
      <Text style={{ color: '#fff', fontSize: 11 }}>{label}</Text>
      <Text weight="bold" style={{ color: '#fff', fontSize: 25, marginTop: 8 }}>
        {amount}
      </Text>
      {sub ? <Text style={{ color: '#fff', fontSize: 11, marginTop: 6 }}>{sub}</Text> : null}
    </LinearGradient>
  );
}

/**
 * `.v5add button` (solid section colour) and `.v5fast` (soft, bordered) —
 * the design's action buttons. `variant="outline"` is the teal/green
 * secondary of V17 (`.secondary8`).
 */
export function DesignButton({
  tone,
  label,
  icon,
  onPress,
  variant = 'solid',
  disabled,
  loading,
  testID,
  style,
  accessibilityLabel,
}: {
  tone: Tone;
  label: string;
  icon?: IoniconName;
  onPress: () => void;
  variant?: 'solid' | 'soft' | 'outline';
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  style?: ViewStyle;
  /** Defaults to the visible label. */
  accessibilityLabel?: string;
}) {
  const t = useTone(tone);
  const solid = variant === 'solid';
  const fg = solid ? '#fff' : t.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        solid
          ? {
              backgroundColor: t.b,
              borderColor: t.b,
              shadowColor: t.b,
              shadowOpacity: 0.2,
              shadowRadius: 7,
              shadowOffset: { width: 0, height: 5 },
              elevation: 3,
            }
          : variant === 'soft'
            ? { backgroundColor: t.soft, borderColor: t.b }
            : { backgroundColor: t.soft, borderColor: t.border },
        { opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : icon ? (
        <Ionicons name={icon} size={18} color={fg} />
      ) : null}
      <Text weight="bold" style={{ color: fg, fontSize: 13 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** `.section h2` — the 16px/800 list heading ("السجلات", "التسديدات اللاحقة"). */
export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  const theme = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 10, marginBottom: 1 }}>
      <Text style={{ fontSize: 16, fontWeight: '800', color: theme.colors.textPrimary }}>
        {children}
      </Text>
      {right}
    </Row>
  );
}

/** `.totals` — the tinted summary box: label ↔ value rows. */
export function TotalsBox({
  tone,
  rows,
}: {
  tone: Tone;
  rows: { label: string; value: string; color?: 'good' | 'danger' | 'ink'; testID?: string }[];
}) {
  const theme = useTheme();
  const t = useTone(tone);
  return (
    <View style={[styles.totals, { backgroundColor: t.soft }]}>
      {rows.map((r) => (
        <Row key={r.label} style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, color: theme.colors.textPrimary }}>{r.label}</Text>
          <Text
            testID={r.testID}
            weight="bold"
            style={{
              fontSize: 13,
              color:
                r.color === 'good'
                  ? INK.green
                  : r.color === 'danger'
                    ? INK.red
                    : theme.colors.textPrimary,
            }}
          >
            {r.value}
          </Text>
        </Row>
      ))}
    </View>
  );
}

/**
 * `.record` — a white row card: bubble, bold title + muted caption, the
 * amount and an optional tag ("تسديد") or chevron.
 */
export function RecordCard({
  tone,
  icon,
  title,
  caption,
  amount,
  amountColor,
  tag,
  struck,
  onPress,
  footer,
  testID,
}: {
  tone: Tone;
  icon: IoniconName;
  title: string;
  caption?: string | null;
  amount?: string | null;
  amountColor?: 'danger' | 'good' | 'ink' | 'brand';
  tag?: { label: string; tone?: 'green' | 'red' | 'orange' | 'blue' } | null;
  struck?: boolean;
  onPress?: () => void;
  footer?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const t = useTone(tone);
  const color =
    amountColor === 'danger'
      ? INK.red
      : amountColor === 'good'
        ? INK.green
        : amountColor === 'brand'
          ? '#165c4d'
          : theme.colors.textPrimary;
  const body = (
    <View
      style={[
        styles.record,
        { backgroundColor: t.surface, borderColor: t.recordBorder, opacity: struck ? 0.6 : 1 },
      ]}
    >
      <Row gap="md">
        <Bubble icon={icon} tone={tone} size={44} />
        <View style={{ flex: 1, rowGap: 3 }}>
          <Text
            weight="bold"
            numberOfLines={1}
            style={{
              fontSize: 13,
              color: theme.colors.textPrimary,
              textDecorationLine: struck ? 'line-through' : 'none',
            }}
          >
            {title}
          </Text>
          {caption ? (
            <Text style={{ fontSize: 11, color: INK.muted }} numberOfLines={2}>
              {caption}
            </Text>
          ) : null}
        </View>
        {amount ? (
          <Text
            weight="bold"
            style={{
              fontSize: 13,
              color,
              textDecorationLine: struck ? 'line-through' : 'none',
            }}
          >
            {amount}
          </Text>
        ) : null}
        {tag ? <Tag label={tag.label} tone={tag.tone} /> : null}
        {onPress ? (
          <Icon name="chevron-forward" directional size="iconSm" color="textPrimary" />
        ) : null}
      </Row>
      {footer}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[title, amount].filter(Boolean).join(' ')}
      onPress={onPress}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      {body}
    </Pressable>
  );
}

const TAGS = {
  green: { bg: '#edf5ef', fg: INK.green },
  red: { bg: '#fff0f0', fg: INK.red },
  orange: { bg: '#fff2e1', fg: '#a26b15' },
  blue: { bg: '#e8f2ff', fg: '#327cce' },
} as const;

/** `.tag` (+ `.red` / `.orange` / `.blue`). */
export function Tag({ label, tone = 'green' }: { label: string; tone?: keyof typeof TAGS }) {
  const c = TAGS[tone];
  return (
    <View
      style={{ backgroundColor: c.bg, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 }}
    >
      <Text style={{ color: c.fg, fontSize: 10 }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** `.empty` — the dashed placeholder. */
export function EmptyBox({
  text,
  icon = 'clipboard-outline',
}: {
  text: string;
  icon?: IoniconName;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: theme.scheme === 'dark' ? theme.colors.border : INK.emptyBorder,
        borderRadius: 14,
        paddingVertical: 24,
        paddingHorizontal: 10,
        alignItems: 'center',
        rowGap: 6,
      }}
    >
      <Ionicons name={icon} size={20} color={INK.muted} />
      <Text style={{ color: INK.muted, fontSize: 12, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

/** `.notice` — the amber information strip. */
export function Notice({
  text,
  icon = 'alert-circle-outline',
}: {
  text: string;
  icon?: IoniconName;
}) {
  return (
    <View style={styles.notice}>
      <Ionicons name={icon} size={18} color="#986b2a" />
      <Text style={{ flex: 1, color: '#986b2a', fontSize: 12, lineHeight: 19 }}>{text}</Text>
    </View>
  );
}

/** `.sheet .field` — the tinted form field box for this tone (pass to `Input.fieldStyle`). */
export function useFieldStyle(tone: Tone) {
  const t = useTone(tone);
  return {
    fieldStyle: {
      backgroundColor: t.soft,
      borderColor: t.fieldBorder,
      borderWidth: 1,
      borderRadius: 12,
      minHeight: 46,
    } satisfies ViewStyle,
    labelColor: t.b,
    titleColor: t.b,
  };
}

const styles = StyleSheet.create({
  hero: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    shadowColor: '#24433b',
    shadowOpacity: 0.03,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  banner: {
    borderRadius: 20,
    paddingTop: 18,
    paddingHorizontal: 17,
    paddingBottom: 15,
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#ffffff21',
  },
  btn: {
    flex: 1,
    minHeight: 43,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 7,
  },
  totals: {
    borderRadius: 12,
    padding: 12,
    rowGap: 9,
  },
  record: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    rowGap: 8,
    shadowColor: '#27485e',
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  notice: {
    backgroundColor: '#fff7e9',
    borderWidth: 1,
    borderColor: '#f4e4c8',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 9,
  },
});

/** A pill filter (ledger type / overdue): selected = solid section colour. */
export function FilterChip({
  tone,
  label,
  selected,
  onPress,
  testID,
}: {
  tone: Tone;
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const t = useTone(tone);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        alignSelf: 'center',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? t.b : t.fieldBorder,
        backgroundColor: selected ? t.b : t.surface,
        paddingHorizontal: 13,
        paddingVertical: 7,
      }}
    >
      <Text weight="bold" style={{ fontSize: 12, color: selected ? '#fff' : t.text }}>
        {label}
      </Text>
    </Pressable>
  );
}
