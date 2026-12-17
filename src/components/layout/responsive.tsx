import { Stack } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

/**
 * Shared responsive layout rules for the organization / management dashboards.
 *
 * The app is mobile-first: every screen is designed for a ~360–430px phone. On
 * tablets and desktop web the same screens are shown in a centred column
 * (`CONTENT_MAX_WIDTH`) and the tile / card grids gain columns from the width
 * they actually get (measured with `onLayout` — on the static web export
 * `useWindowDimensions()` is 0×0 until hydration, and a capped column is
 * narrower than the window anyway).
 *
 * Breakpoints (container width, not device class):
 *  - `medium`   ≥ 600  — large phones landscape / small tablets
 *  - `expanded` ≥ 900  — tablets landscape / laptops (the admin sidebar shell)
 *  - `large`    ≥ 1280 — desktop
 */
export const BREAKPOINTS = { medium: 600, expanded: 900, large: 1280 } as const;

/** Content column caps (px). Phones are always narrower, so they are unaffected. */
export const CONTENT_MAX_WIDTH = {
  /** Dashboards, lists and detail pages. */
  dashboard: 1200,
  /** Single-column data-entry forms, settings, chat and reading pages. */
  form: 760,
  /** Sign-in / registration: one short card of fields. */
  auth: 560,
} as const;

export type ContentFrameKind = keyof typeof CONTENT_MAX_WIDTH;

/** The enclosing screen column: its cap, and its measured width (0 until laid out). */
const ContentWidthContext = createContext<{ cap: number; measured: number } | null>(null);

/**
 * Width (px) of the content column the caller renders in — use it instead of
 * `useWindowDimensions().width` for anything sized to "the screen" (card
 * widths, carousels, grid columns). Outside a column, or before it measured,
 * it is the window width clamped to the column's cap, so phones (always
 * narrower than every cap) get exactly the window width, as before.
 */
export function useContentWidth(): number {
  const frame = useContext(ContentWidthContext);
  const { width: windowWidth } = useWindowDimensions();
  if (!frame) return windowWidth;
  if (frame.measured > 0) return frame.measured;
  return Math.min(windowWidth, frame.cap);
}

/** A screen column that measures itself and provides `useContentWidth()` (used by `DashboardStack`). */
export function ContentColumn({
  style,
  cap,
  children,
}: {
  style: ViewStyle | (ViewStyle | null)[];
  cap: number;
  children: ReactNode;
}) {
  const [measured, setMeasured] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    if (next > 0) setMeasured((prev) => (prev === next ? prev : next));
  }, []);
  return (
    <View style={style} onLayout={onLayout}>
      <ContentWidthContext.Provider value={{ cap, measured }}>
        {children}
      </ContentWidthContext.Provider>
    </View>
  );
}

/** Centred, width-capped column for a whole screen (header included). */
export function contentFrame(kind: ContentFrameKind = 'dashboard'): ViewStyle {
  return { width: '100%', maxWidth: CONTENT_MAX_WIDTH[kind], alignSelf: 'center' };
}

/**
 * Columns that fit `width`: as many `minCell`-wide cells (plus `gap`) as fit,
 * clamped to `[min, max]`. `width <= 0` (not yet measured) → `min`.
 */
export function fitColumns(
  width: number,
  { minCell, gap, min = 1, max = 6 }: { minCell: number; gap: number; min?: number; max?: number },
): number {
  if (width <= 0) return min;
  const fit = Math.floor((width + gap) / (minCell + gap));
  return Math.max(min, Math.min(max, fit));
}

/**
 * Measured responsive grid for a `FlatList` / wrapping row: attach `onLayout`
 * to the element whose width the cells share (padding excluded via
 * `padding`). `columns` starts at `min` (the phone layout) until measured; a
 * FlatList must be remounted (`key={columns}`) when it changes.
 */
export function useResponsiveGrid(opts: {
  minCell: number;
  gap: number;
  /** Horizontal padding inside the measured element, per side. */
  padding?: number;
  min?: number;
  max?: number;
}) {
  const { minCell, gap, padding = 0, min = 1, max = 6 } = opts;
  const contentWidth = useContentWidth();
  const [measured, setMeasured] = useState(0);
  const width = measured || contentWidth;
  const inner = Math.max(0, width - padding * 2);
  const columns = fitColumns(inner, { minCell, gap, min, max });
  const cellWidth = inner > 0 ? Math.floor((inner - gap * (columns - 1)) / columns) : 0;

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    if (next <= 0) return;
    setMeasured((prev) => (prev === next ? prev : next));
  }, []);

  return { onLayout, columns, cellWidth, gap };
}

/**
 * The Stack used by every route group of the app (dashboards, customer pages,
 * auth). Each screen renders in the centred `defaultKind` column (`dashboard`
 * unless given); routes listed in `formRoutes` (route names as the group's
 * file tree spells them, e.g. `[organizationId]/purchase-new`) get the
 * narrower `form` column, and `fullWidthRoutes` keep the whole window (a
 * screen with its own wide shell, e.g. the admin sidebar). Nested groups may
 * narrow further — a column inside a wider column is simply the narrower one.
 * On phones every cap is wider than the screen, so nothing changes there.
 *
 * The column is applied in `screenLayout` (not `contentStyle`) so the gutter
 * beside it is painted with the theme's `surfaceMuted` — outside the content
 * container React Navigation would paint its own (always light) background.
 */
export function DashboardStack({
  formRoutes = [],
  fullWidthRoutes = [],
  defaultKind = 'dashboard',
  screenOptions,
  children,
}: {
  formRoutes?: readonly string[];
  fullWidthRoutes?: readonly string[];
  defaultKind?: ContentFrameKind;
  /** Extra native-stack options (e.g. `animation`); header stays hidden. */
  screenOptions?: StackScreenOptions;
  /** `<Stack.Screen>` declarations, as with a plain `Stack`. */
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        ...screenOptions,
        contentStyle: { backgroundColor: theme.colors.surfaceMuted },
      }}
      screenLayout={({ route, children: screen }) => {
        const full = fullWidthRoutes.includes(route.name);
        const kind = formRoutes.includes(route.name) ? 'form' : defaultKind;
        return (
          <ContentColumn
            cap={full ? Number.POSITIVE_INFINITY : CONTENT_MAX_WIDTH[kind]}
            style={[
              { flex: 1, backgroundColor: theme.colors.background },
              full ? null : contentFrame(kind),
            ]}
          >
            {screen}
          </ContentColumn>
        );
      }}
    >
      {children}
    </Stack>
  );
}

type StackScreenOptions = Omit<
  NonNullable<ComponentProps<typeof Stack>['screenOptions']> & object,
  'contentStyle' | 'headerShown'
>;
