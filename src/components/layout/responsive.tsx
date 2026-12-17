import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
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
  /** Single-column data-entry forms: wider fields only add eye travel. */
  form: 760,
} as const;

/** Centred, width-capped column for a whole screen (header included). */
export function contentFrame(kind: keyof typeof CONTENT_MAX_WIDTH = 'dashboard'): ViewStyle {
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
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const width = measured || windowWidth;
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
 * The Stack used by every dashboard route group. Each screen renders in the
 * centred `dashboard` column; routes listed in `formRoutes` (route names as
 * the group's file tree spells them, e.g. `[organizationId]/purchase-new`)
 * get the narrower `form` column, and `fullWidthRoutes` keep the whole window
 * (a screen with its own wide shell, e.g. the admin sidebar).
 *
 * The column is applied in `screenLayout` (not `contentStyle`) so the gutter
 * beside it is painted with the theme's `surfaceMuted` — outside the content
 * container React Navigation would paint its own (always light) background.
 */
export function DashboardStack({
  formRoutes = [],
  fullWidthRoutes = [],
}: {
  formRoutes?: readonly string[];
  fullWidthRoutes?: readonly string[];
}) {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.surfaceMuted },
      }}
      screenLayout={({ route, children }) => {
        const full = fullWidthRoutes.includes(route.name);
        const kind = formRoutes.includes(route.name) ? 'form' : 'dashboard';
        return (
          <View
            style={[
              { flex: 1, backgroundColor: theme.colors.background },
              full ? null : contentFrame(kind),
            ]}
          >
            {children}
          </View>
        );
      }}
    />
  );
}
