import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/content';
import { Bubble, type Tone } from '@/components/designKit';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Clinic V36 "حاسبة الجرعات" building blocks (`.dose-*8`): the green hero /
 * band, the 4 mode tabs, step panels, info rows, the amber tip and the
 * result card. Colours are the design's.
 */
export const DOSE = {
  green: '#087b58',
  heroA: '#075d49',
  heroB: '#0b9a76',
  heroSub: '#dbf7eb',
  panelBorder: '#e0e8e4',
  head: '#1e5949',
  stepBg: '#e2f2ec',
  infoBg: '#f5f8f7',
  infoBorder: '#e6ede9',
  infoRule: '#e3eae6',
  infoLabel: '#667f73',
  tipBg: '#fff6e4',
  tipInk: '#886020',
  tipBorder: '#f1e2be',
  foot: '#758981',
  emptyBg: '#f5f8f7',
  emptyInk: '#83928b',
  stockBg: '#eff5fe',
  stockInk: '#355eab',
  productBg: '#f7fbf9',
  productBorder: '#cfe6dc',
  ruleBorder: '#deddec',
  ruleHead: '#30465f',
  ruleStepBg: '#e6e9ff',
  ruleStepInk: '#5144aa',
  deleteBg: '#fcebf0',
  deleteInk: '#c24160',
  detailsBg: '#f7f8fc',
  detailsBorder: '#e2e7ee',
  detailsInk: '#62539b',
  reviewBg: '#ecf7f1',
  reviewInk: '#216a50',
  addBg: '#e8f6ef',
  addInk: '#116b55',
  addBorder: '#83bca6',
  subhead: '#126852',
} as const;

/** `.dose-hero8` / `.dose-band8` — green gradient banner with an icon tile. */
export function DoseHero({
  title,
  subtitle,
  icon = 'calculator-outline',
  compact,
}: {
  title: string;
  subtitle?: string;
  icon?: IoniconName;
  compact?: boolean;
}) {
  const size = compact ? 43 : 51;
  return (
    <LinearGradient
      colors={[DOSE.heroA, DOSE.heroB]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, compact ? { paddingVertical: 14 } : null]}
    >
      <View style={[styles.heroIcon, { width: size, height: size }]}>
        <Ionicons name={icon} size={compact ? 25 : 29} color="#fff" />
      </View>
      <View style={{ flex: 1, rowGap: 4 }}>
        <Text weight="bold" style={{ color: '#fff', fontSize: compact ? 15 : 18 }}>
          {title}
        </Text>
        {subtitle ? <Text style={{ color: DOSE.heroSub, fontSize: 11 }}>{subtitle}</Text> : null}
      </View>
    </LinearGradient>
  );
}

/** `.dose-tabs8` — four equal tabs, the active one tinted with its tone. */
export function DoseTabs<K extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: K; label: string; icon: IoniconName; tone: Tone }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <Row gap="xs" style={{ alignItems: 'stretch' }}>
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            testID={`dose-tab-${tab.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(tab.key)}
            style={[
              styles.tab,
              active ? { backgroundColor: '#e5f4ed', borderColor: DOSE.green } : null,
            ]}
          >
            <Bubble icon={tab.icon} tone={tab.tone} size={32} />
            <Text
              weight="bold"
              style={{ fontSize: 10, color: active ? DOSE.green : '#64796f', textAlign: 'center' }}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </Row>
  );
}

/** `.dose-panel8` with its head (`.dose-step8` number + title + optional right slot). */
export function DosePanel({
  step,
  title,
  right,
  children,
}: {
  step?: number;
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.panel}>
      <Row gap="sm" style={{ alignItems: 'center', minHeight: 28, marginBottom: 11 }}>
        {step != null ? (
          <View style={[styles.step, { backgroundColor: DOSE.stepBg }]}>
            <Text weight="bold" style={{ color: DOSE.green, fontSize: 12 }}>
              {String(step)}
            </Text>
          </View>
        ) : null}
        <Text weight="bold" style={{ color: DOSE.head, fontSize: 13, flex: 1 }}>
          {title}
        </Text>
        {right}
      </Row>
      <View style={{ rowGap: 10 }}>{children}</View>
    </View>
  );
}

/** `.dose-info8` box of `.dose-info-row8` label ↔ value rows (empty values skipped). */
export function InfoBox({ rows }: { rows: [string, string | null | undefined][] }) {
  const shown = rows.filter(([, v]) => v != null && String(v).trim() !== '');
  if (shown.length === 0) return null;
  return (
    <View style={styles.info}>
      {shown.map(([label, value], i) => (
        <Row
          key={`${label}-${i}`}
          gap="sm"
          style={[
            styles.infoRow,
            i === shown.length - 1
              ? { borderBottomWidth: 0 }
              : { borderBottomColor: DOSE.infoRule },
          ]}
        >
          <Text style={{ color: DOSE.infoLabel, fontSize: 11, flex: 1 }}>{label}</Text>
          <Text weight="bold" style={{ fontSize: 11, flexShrink: 1, textAlign: 'auto' }}>
            {String(value)}
          </Text>
        </Row>
      ))}
    </View>
  );
}

/** `.dose-tip8` — amber advisory. */
export function DoseTip({ text, testID }: { text: string; testID?: string }) {
  return (
    <View testID={testID}>
      <Row gap="sm" style={styles.tip}>
        <Ionicons name="alert-circle-outline" size={17} color={DOSE.tipInk} />
        <Text style={{ color: DOSE.tipInk, fontSize: 11, lineHeight: 19, flex: 1 }}>{text}</Text>
      </Row>
    </View>
  );
}

export function DoseEmpty({ text }: { text: string }) {
  return (
    <View style={styles.empty}>
      <Text style={{ color: DOSE.emptyInk, fontSize: 12, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function DoseFoot({ text }: { text: string }) {
  return (
    <Text
      style={{
        color: DOSE.foot,
        fontSize: 11,
        lineHeight: 20,
        textAlign: 'center',
        marginVertical: 12,
      }}
    >
      {text}
    </Text>
  );
}

/** `.dose-result-card8` — the big number. */
export function ResultCard({
  label,
  amount,
  unit,
  caption,
}: {
  label: string;
  amount: string;
  unit: string;
  caption: string;
}) {
  return (
    <LinearGradient
      colors={[DOSE.heroA, DOSE.heroB]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.result}
      testID="dose-result"
    >
      <Text style={{ color: DOSE.heroSub, fontSize: 11 }}>{label}</Text>
      <Text weight="bold" style={{ color: '#fff', fontSize: 28 }} testID="dose-result-amount">
        {`${amount} `}
        <Text weight="bold" style={{ color: '#fff', fontSize: 15 }}>
          {unit}
        </Text>
      </Text>
      <Text style={{ color: DOSE.heroSub, fontSize: 11 }}>{caption}</Text>
    </LinearGradient>
  );
}

/** `.dose-stock8` — blue link row. */
export function LinkBar({
  icon,
  label,
  onPress,
}: {
  icon: IoniconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.link}>
      <Ionicons name={icon} size={17} color={DOSE.stockInk} />
      <Text weight="bold" style={{ color: DOSE.stockInk, fontSize: 12, flex: 1 }}>
        {label}
      </Text>
      <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
    </Pressable>
  );
}

/** `doseFmt8` — up to 3 decimals, trailing zeros trimmed, thousands grouped. */
export function doseFmt(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const fixed = Number(n.toFixed(n >= 100 ? 1 : n >= 1 ? 2 : 3));
  return fixed.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 12,
    borderRadius: 15,
    paddingVertical: 19,
    paddingHorizontal: 15,
    shadowColor: DOSE.green,
    shadowOpacity: 0.12,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 7 },
    elevation: 2,
  },
  heroIcon: {
    borderRadius: 12,
    backgroundColor: '#ffffff22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tab: {
    flex: 1,
    minHeight: 82,
    borderWidth: 1,
    borderColor: '#e1e8e4',
    backgroundColor: '#fff',
    borderRadius: 13,
    paddingVertical: 10,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: 7,
  },
  panel: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: DOSE.panelBorder,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#123b1e',
    shadowOpacity: 0.03,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  step: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    backgroundColor: DOSE.infoBg,
    borderWidth: 1,
    borderColor: DOSE.infoBorder,
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 11,
  },
  infoRow: { paddingVertical: 9, borderBottomWidth: 1, alignItems: 'baseline' },
  tip: {
    backgroundColor: DOSE.tipBg,
    borderWidth: 1,
    borderColor: DOSE.tipBorder,
    borderRadius: 10,
    padding: 10,
    alignItems: 'flex-start',
  },
  empty: {
    backgroundColor: DOSE.emptyBg,
    borderRadius: 10,
    paddingVertical: 15,
    paddingHorizontal: 7,
  },
  result: { borderRadius: 15, padding: 15, rowGap: 4, alignItems: 'center' },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 7,
    backgroundColor: DOSE.stockBg,
    borderRadius: 10,
    padding: 10,
  },
});
