import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useCallback,
  useMemo,
  useContext,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/content';
import { fitColumns } from '@/components/layout/responsive';
import { Text } from '@/components/typography';
import { isRTL, physicalLeft } from '@/lib/rtl';
import { useTheme } from '@/theme';

import { Bubble, INK, useTone, type Tone } from './primitives';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** The design's counter red: #ce4655, min 21px, pinned to the card's physical top-left. */
const COUNTER_RED = '#ce4655';
const COUNTER = 21;

/** Red counter pill (unread / pending / new); renders nothing at 0. */
export function CounterBadge({ count }: { count?: number }) {
  const n = count ?? 0;
  if (n <= 0) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 6,
        ...physicalLeft(6),
        minWidth: COUNTER,
        height: COUNTER,
        paddingHorizontal: 5,
        borderRadius: COUNTER / 2,
        backgroundColor: COUNTER_RED,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1,
      }}
    >
      <Text weight="bold" style={{ color: '#fff', fontSize: 11 }}>
        {n > 99 ? '99+' : String(n)}
      </Text>
    </View>
  );
}

const GRID_GAP = 10;
/** Phone layout of the design: three tiles per row. */
const GRID_MIN_COLUMNS = 3;
const GRID_MAX_COLUMNS = 6;
/** Narrowest tile once the grid is wide enough to add a column (tablet / desktop). */
const GRID_MIN_CELL = 150;

/** Width of one `.dashgrid` cell before the grid has measured itself. */
export const DASH_CELL = '31%' as const;

/** The measured cell width of the enclosing DashGrid (px), or the % fallback. */
const DashCellContext = createContext<number | `${number}%`>(DASH_CELL);

/** The enclosing DashGrid's cell width, for custom (non-tile) cells. */
export function useDashCell(): number | `${number}%` {
  return useContext(DashCellContext);
}

/** Rendered tiles, looking through fragments (conditional tile groups). */
function countTiles(children: ReactNode): number {
  return Children.toArray(children).reduce<number>(
    (n, child) =>
      n +
      (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
        ? countTiles(child.props.children)
        : 1),
    0,
  );
}

/**
 * `.dashgrid` — equal columns, 10px gaps (rows wrap; a short last row keeps
 * tile width). Three columns on a phone (the design); wider containers
 * (tablet, desktop web) add columns while a tile stays ≥ `minCell` wide, up to
 * `maxColumns`. The cell width is measured in px: a fixed percentage plus px
 * gaps overflowed narrow (~360px) phones and wrapped to 2 columns.
 */
export function DashGrid({
  children,
  minColumns = GRID_MIN_COLUMNS,
  maxColumns = GRID_MAX_COLUMNS,
  minCell = GRID_MIN_CELL,
  gap = GRID_GAP,
  fitLabels,
  testID,
}: {
  children: ReactNode;
  testID?: string;
  minColumns?: number;
  maxColumns?: number;
  minCell?: number;
  gap?: number;
  /**
   * The tiles' labels (and whether the tiles are `compact`): the grid then
   * drops a column (below `minColumns`, never below 2) whenever the longest
   * word would not fit a tile and break mid-word — e.g. "Appointments" in a
   * 4-per-row grid on a 320px phone. Text size is never reduced.
   */
  fitLabels?: { labels: readonly string[]; compact?: boolean };
}) {
  const [width, setWidth] = useState(0);
  const longestWord = useLongestWord(fitLabels?.labels ?? []);
  // A short grid (e.g. 4 tiles) fills the row on a wide screen instead of
  // leaving it half empty — never fewer than the phone's columns. Computed per
  // render: tiles gated on async permissions can appear after the measure.
  const count = countTiles(children);
  const max = Math.max(minColumns, Math.min(maxColumns, count));
  let columns = fitColumns(width, { minCell, gap, min: minColumns, max });
  if (longestWord.width > 0) {
    const need = Math.ceil(longestWord.width) + TILE_LABEL_CHROME;
    columns = Math.min(columns, fitColumns(width, { minCell: need, gap, min: 2, max }));
  }
  const cell: number | `${number}%` =
    width > 0 ? Math.floor((width - gap * (columns - 1)) / columns) : DASH_CELL;
  return (
    <View
      testID={testID}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w <= 0) return;
        setWidth((prev) => (prev === w ? prev : w));
      }}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}
    >
      <DashCellContext.Provider value={cell}>{children}</DashCellContext.Provider>
      {fitLabels ? (
        <WordProbe
          words={longestWord.words}
          fontSize={fitLabels.compact ? TILE_LABEL_SIZE_COMPACT : TILE_LABEL_SIZE}
          onWidth={longestWord.report}
        />
      ) : null}
    </View>
  );
}

/** A tile's horizontal chrome around its label: 5px padding + 1px border per side. */
const TILE_LABEL_CHROME = 12;
const TILE_LABEL_SIZE = 12;
const TILE_LABEL_SIZE_COMPACT = 11;

/** Distinct words of `labels` and the widest one's rendered width (0 until measured). */
function useLongestWord(labels: readonly string[]) {
  const key = labels.join('\n');
  const words = useMemo(
    () => [...new Set(key.split(/\s+/).filter(Boolean))],
    // `key` is the content identity of `labels`.
    [key],
  );
  const [widths, setWidths] = useState<Record<string, number>>({});
  const report = useCallback((word: string, w: number) => {
    setWidths((prev) => (prev[word] === w ? prev : { ...prev, [word]: w }));
  }, []);
  const width = words.reduce((m, word) => Math.max(m, widths[word] ?? 0), 0);
  return { words, width, report };
}

/**
 * Invisible, zero-height strip that lays each word out on its own line in the
 * tile label's font and reports its width. Inside the grid's own box, so it
 * never widens the page.
 */
function WordProbe({
  words,
  fontSize,
  onWidth,
}: {
  words: readonly string[];
  fontSize: number;
  onWidth: (word: string, width: number) => void;
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 0,
        overflow: 'hidden',
        opacity: 0,
      }}
    >
      {words.map((word) => (
        <Text
          key={word}
          weight="bold"
          onLayout={(e) => onWidth(word, e.nativeEvent.layout.width)}
          style={{ alignSelf: 'flex-start', fontSize, lineHeight: 18 }}
        >
          {word}
        </Text>
      ))}
    </View>
  );
}

/**
 * `.v5tile` — soft→white (150°) card with a tinted border, the gradient icon
 * bubble, the label in the tone's ink, an optional total under it and the red
 * counter.
 */
export function DashTile({
  tone,
  icon,
  label,
  count,
  badge,
  badgeLabel,
  onPress,
  width,
  compact,
  testID,
  accessibilityLabel,
}: {
  tone: Tone;
  icon: IoniconName;
  label: string;
  /** Spoken label when it should say more than the visible one. */
  accessibilityLabel?: string;
  /** Neutral total under the label. */
  count?: number;
  badge?: number;
  badgeLabel?: string;
  onPress: () => void;
  width?: `${number}%` | number;
  /** Smaller variant for 4-per-row section grids. */
  compact?: boolean;
  testID?: string;
}) {
  const t = useTone(tone);
  const cell = useContext(DashCellContext);
  const n = badge ?? 0;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={
        n > 0 && badgeLabel
          ? `${accessibilityLabel ?? label}، ${badgeLabel}`
          : (accessibilityLabel ?? label)
      }
      onPress={onPress}
      style={({ pressed }) => ({
        width: width ?? cell,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <LinearGradient
        colors={[t.soft, t.surface]}
        locations={[0, 0.9]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{
          minHeight: compact ? 96 : 108,
          borderRadius: 19,
          borderWidth: 1,
          borderColor: t.tileBorder,
          alignItems: 'center',
          justifyContent: 'center',
          rowGap: compact ? 7 : 9,
          paddingTop: n > 0 ? 26 : 14,
          paddingBottom: 11,
          paddingHorizontal: 5,
          shadowColor: '#24433b',
          shadowOpacity: 0.03,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 3 },
          elevation: 1,
        }}
      >
        <CounterBadge count={n} />
        <Bubble icon={icon} tone={tone} size={compact ? 42 : 47} />
        <Text
          weight="bold"
          numberOfLines={2}
          style={{
            color: t.text,
            fontSize: compact ? TILE_LABEL_SIZE_COMPACT : TILE_LABEL_SIZE,
            textAlign: 'center',
            lineHeight: 18,
          }}
        >
          {label}
        </Text>
        {count !== undefined ? (
          <Text style={{ color: INK.muted, fontSize: 11, marginTop: -4 }}>{count}</Text>
        ) : null}
      </LinearGradient>
    </Pressable>
  );
}

/** `.dashstats` cell — tinted stat chip: icon, big number, tiny label. */
export function DashStat({
  tone,
  icon,
  value,
  label,
  onPress,
  testID,
}: {
  tone: Tone;
  icon: IoniconName;
  value: number | string;
  label: string;
  onPress?: () => void;
  testID?: string;
}) {
  const t = useTone(tone);
  const cell = useContext(DashCellContext);
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => ({
        width: cell,
        minHeight: 74,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: t.statBorder,
        backgroundColor: t.soft,
        alignItems: 'center',
        justifyContent: 'center',
        rowGap: 3,
        paddingVertical: 8,
        paddingHorizontal: 4,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={icon} size={19} color={t.text} />
      <Text weight="bold" style={{ fontSize: 18, color: t.text }}>
        {value}
      </Text>
      <Text style={{ fontSize: 10, color: t.text, textAlign: 'center', lineHeight: 15 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** `.section` head — 16px/800 title, optional green link ("عرض الكل"). */
export function DashSectionHead({
  title,
  action,
  onAction,
  hint,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  hint?: string;
}) {
  const theme = useTheme();
  return (
    <View style={{ marginTop: 22, marginBottom: 11, rowGap: 3 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: theme.colors.textPrimary }}>
          {title}
        </Text>
        {action && onAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onAction}
            style={{ flexDirection: 'row', alignItems: 'center', columnGap: 2, padding: 5 }}
          >
            <Text weight="bold" style={{ fontSize: 11, color: '#08745a' }}>
              {action}
            </Text>
            <Icon name="chevron-forward" directional size="iconXs" color="primary" />
          </Pressable>
        ) : null}
      </View>
      {hint ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
          <Ionicons name="lock-closed-outline" size={12} color={INK.muted} />
          <Text style={{ fontSize: 11, color: INK.muted }}>{hint}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * `.officeprofile.dashprofile` — the org head card: mint→white base with the
 * violet (top-left) and peach (top-right) glows, round logo, name, meta lines,
 * subscription line, then the divided stats row.
 */
export function OrgProfileCard({
  name,
  logoUrl,
  icon = 'medkit-outline',
  meta,
  status,
  stats,
  onBack,
  backLabel = 'Back',
  testID,
}: {
  name: string;
  logoUrl?: string | null;
  icon?: IoniconName;
  meta?: (string | null | undefined)[];
  status?: string | null;
  stats: { value: number | string; label: string; onPress?: () => void; testID?: string }[];
  /** Renders the back control INSIDE the card, beside the name (a dashboard with no header). */
  onBack?: () => void;
  backLabel?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const dark = theme.scheme === 'dark';
  const lines = (meta ?? []).filter(Boolean) as string[];
  // Back sits at the PHYSICAL left and points left in both directions (the
  // app's back convention): the row's last child in RTL, its first in LTR.
  const back = onBack ? (
    <Pressable
      onPress={onBack}
      accessibilityRole="button"
      accessibilityLabel={backLabel}
      hitSlop={8}
      testID={testID ? `${testID}-back` : undefined}
      style={({ pressed }) => ({
        width: 38,
        height: 38,
        borderRadius: 19,
        alignSelf: 'flex-start',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: dark ? theme.colors.surface : '#ffffffd9',
        borderWidth: 1,
        borderColor: dark ? theme.colors.border : '#cfe5dc',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name="chevron-back" size={20} color={dark ? theme.colors.textPrimary : '#087861'} />
    </Pressable>
  ) : null;
  const rtl = isRTL();
  return (
    <View
      testID={testID}
      style={{
        borderRadius: 24,
        borderWidth: 1,
        borderColor: dark ? theme.colors.border : '#d3e6df',
        overflow: 'hidden',
        shadowColor: '#27485e',
        shadowOpacity: 0.05,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 5 },
        elevation: 1,
      }}
    >
      <LinearGradient
        colors={dark ? [theme.colors.surfaceMuted, theme.colors.surface] : ['#d8f3e7', '#ffffff']}
        locations={[0, 0.75]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
      />
      {dark ? null : (
        <>
          {/* radial glows: violet at the physical top-left, peach at the top-right */}
          <LinearGradient
            pointerEvents="none"
            colors={['#e4dcffcc', '#e4dcff00']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.7, y: 0.9 }}
            style={{
              position: 'absolute',
              top: -40,
              left: -50,
              width: 230,
              height: 170,
              borderRadius: 120,
            }}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['#ffebd0dd', '#ffebd000']}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.3, y: 0.9 }}
            style={{
              position: 'absolute',
              top: -40,
              right: -50,
              width: 230,
              height: 170,
              borderRadius: 120,
            }}
          />
        </>
      )}
      <View style={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12 }}>
          {rtl ? null : back}
          <View
            style={{
              width: 58,
              height: 58,
              borderRadius: 29,
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: '#baded3',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {logoUrl ? (
              <Image
                source={{ uri: logoUrl }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <Ionicons name={icon} size={32} color="#087861" />
            )}
          </View>
          <View style={{ flex: 1, rowGap: 1 }}>
            <Text
              weight="bold"
              numberOfLines={2}
              style={{ fontSize: 22, color: theme.colors.textPrimary, lineHeight: 32 }}
            >
              {name}
            </Text>
            {lines.map((l) => (
              <Text key={l} numberOfLines={1} style={{ fontSize: 11, color: '#527568' }}>
                {l}
              </Text>
            ))}
            {status ? (
              <Text style={{ fontSize: 11, color: '#6f8d7d', marginTop: 3 }}>{status}</Text>
            ) : null}
          </View>
          {rtl ? back : null}
        </View>
        {stats.length > 0 ? (
          <View
            style={{
              flexDirection: 'row',
              marginTop: 17,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: dark ? theme.colors.border : '#b9e5cb',
            }}
          >
            {stats.map((s, i) => (
              <Pressable
                key={s.label}
                testID={s.testID}
                disabled={!s.onPress}
                onPress={s.onPress}
                accessibilityRole={s.onPress ? 'button' : undefined}
                accessibilityLabel={`${s.label}: ${s.value}`}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  rowGap: 4,
                  paddingHorizontal: 2,
                  borderStartWidth: i === 0 ? 0 : 1,
                  borderStartColor: dark ? theme.colors.border : '#b9e5cb',
                }}
              >
                <Text weight="bold" style={{ fontSize: 18, color: '#078e4a' }}>
                  {s.value}
                </Text>
                <Text
                  numberOfLines={2}
                  style={{ fontSize: 10, color: '#527568', textAlign: 'center' }}
                >
                  {s.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const STRIP = {
  warning: { bg: ['#f9f2e5', '#fffdf8'], border: '#ecd7b8', fg: '#9d722f', icon: '#a17837' },
  danger: { bg: ['#fdecef', '#fffafb'], border: '#f1c6d0', fg: '#a93652', icon: '#b73768' },
  info: { bg: ['#e7f5ee', '#ffffff'], border: '#b8ded0', fg: '#09664e', icon: '#08745a' },
} as const;

/**
 * `.homealerts26` — the amber strip ("لديك N تنبيهات تحتاج متابعة"): warning
 * icon, bold text, chevron. `tone="danger"` is the expired-subscription red.
 */
export function AlertStrip({
  text,
  body,
  onPress,
  tone = 'warning',
  icon = 'warning-outline',
  testID,
  children,
}: {
  text: string;
  body?: string | null;
  onPress?: () => void;
  tone?: 'warning' | 'danger' | 'info';
  icon?: IoniconName;
  testID?: string;
  children?: ReactNode;
}) {
  const look = STRIP[tone];
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={text}
    >
      <LinearGradient
        colors={look.bg}
        locations={[0, 0.92]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 24,
          borderWidth: 1,
          borderColor: look.border,
          paddingVertical: 16,
          paddingHorizontal: 16,
          rowGap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 14 }}>
          <Ionicons name={icon} size={34} color={look.icon} />
          <View style={{ flex: 1, rowGap: 3 }}>
            <Text weight="bold" style={{ fontSize: 15, color: look.fg, lineHeight: 24 }}>
              {text}
            </Text>
            {body ? (
              <Text style={{ fontSize: 12, color: look.fg, lineHeight: 19 }}>{body}</Text>
            ) : null}
          </View>
          {onPress ? (
            <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
          ) : null}
        </View>
        {children}
      </LinearGradient>
    </Pressable>
  );
}

/** `.dashrecent .v5link` — one row in a white list box: bubble, title + subtitle, chevron. */
export function LinkRow({
  tone,
  icon,
  imageUrl,
  title,
  subtitle,
  onPress,
  accessibilityLabel,
  testID,
}: {
  tone: Tone;
  icon: IoniconName;
  accessibilityLabel?: string;
  imageUrl?: string | null;
  title: string;
  subtitle?: string | null;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const t = useTone(tone);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        columnGap: 12,
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: t.recordBorder,
        backgroundColor: pressed ? t.soft : theme.colors.surface,
      })}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: 44, height: 44, borderRadius: 12 }}
          contentFit="cover"
        />
      ) : (
        <Bubble icon={icon} tone={tone} size={44} />
      )}
      <View style={{ flex: 1, rowGap: 2 }}>
        <Text weight="bold" numberOfLines={1} style={{ fontSize: 13 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={{ fontSize: 11, color: INK.muted }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
    </Pressable>
  );
}

/** `.dashrecent` — the white box holding LinkRows (or the empty line). */
export function ListBox({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.scheme === 'dark' ? theme.colors.border : INK.line,
        borderRadius: 16,
        padding: 13,
        rowGap: 10,
      }}
    >
      {children}
    </View>
  );
}
