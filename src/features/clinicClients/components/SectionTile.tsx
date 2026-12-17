import { useTranslation } from 'react-i18next';

import { DashTile, type Tone } from '@/components/designKit';

import { SECTION_META } from '../constants';
import type { ClinicClientSectionKey } from '../types';

/** The section catalogue's theme tones → the V36 tile palette. */
const DESIGN_TONE: Record<string, Tone> = {
  dashboardMintSurface: 'green',
  dashboardBlueSurface: 'blue',
  dashboardVioletSurface: 'purple',
  dashboardAmberSurface: 'orange',
  dashboardRoseSurface: 'pink',
};

/**
 * One client-section tile, coloured / iconed per the V36 section catalogue
 * (`.v5tile`). Without `minWidth` it takes the enclosing `DashGrid`'s cell
 * (the responsive section grids); a fixed-slot strip passes `'22%'`.
 */
export function SectionTile({
  sectionKey,
  onPress,
  badge,
  minWidth,
}: {
  sectionKey: ClinicClientSectionKey;
  onPress: () => void;
  badge?: number;
  minWidth?: `${number}%` | number;
}) {
  const { t } = useTranslation('clinicClients');
  const meta = SECTION_META[sectionKey];
  return (
    <DashTile
      testID={`section-${sectionKey}`}
      icon={meta.icon}
      tone={DESIGN_TONE[meta.tone.surface] ?? 'green'}
      label={t(`sections.${sectionKey}`)}
      badge={badge}
      width={minWidth}
      compact
      onPress={onPress}
    />
  );
}
