import { useTranslation } from 'react-i18next';

import { DashTile, type Tone } from '@/components/designKit';

import { SECTION_META, sectionLabelKey } from '../constants';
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
 * (`.v5tile`). It takes the enclosing `DashGrid`'s cell.
 */
export function SectionTile({
  sectionKey,
  onPress,
  badge,
  office,
}: {
  sectionKey: ClinicClientSectionKey;
  onPress: () => void;
  badge?: number;
  /** The seller is a veterinary office (V17 wording for its own sections). */
  office?: boolean;
}) {
  const { t } = useTranslation('clinicClients');
  const meta = SECTION_META[sectionKey];
  return (
    <DashTile
      testID={`section-${sectionKey}`}
      icon={meta.icon}
      tone={DESIGN_TONE[meta.tone.surface] ?? 'green'}
      label={t(sectionLabelKey(sectionKey, office))}
      badge={badge}
      compact
      onPress={onPress}
    />
  );
}
