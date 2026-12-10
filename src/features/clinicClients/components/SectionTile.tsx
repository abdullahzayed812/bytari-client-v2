import { useTranslation } from 'react-i18next';

import { DashboardTile } from '@/features/clinicDashboard/components';

import { SECTION_META } from '../constants';
import type { ClinicClientSectionKey } from '../types';

/** One client-section tile, coloured / iconed per the V36 section catalogue. */
export function SectionTile({
  sectionKey,
  onPress,
  badge,
  minWidth = '22%',
}: {
  sectionKey: ClinicClientSectionKey;
  onPress: () => void;
  badge?: number;
  minWidth?: `${number}%` | number;
}) {
  const { t } = useTranslation('clinicClients');
  const meta = SECTION_META[sectionKey];
  return (
    <DashboardTile
      testID={`section-${sectionKey}`}
      icon={meta.icon}
      tone={meta.tone}
      label={t(`sections.${sectionKey}`)}
      badge={badge}
      minWidth={minWidth}
      grow={false}
      onPress={onPress}
    />
  );
}
