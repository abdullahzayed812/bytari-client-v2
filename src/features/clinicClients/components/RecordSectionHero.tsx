import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Row } from '@/components/layout';
import { Caption, Heading, Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { SECTION_META } from '../constants';
import { SECTION_DESIGN, sectionStatKeys } from '../recordDesign';
import type { ClinicRecordSection, SectionStats } from '../types';

/**
 * The section page head ("v27-hero"): icon, section heading, "client • desc"
 * and the two summary stats of the design's `sectionSummary`.
 */
export function RecordSectionHero({
  section,
  clientName,
  stats,
}: {
  section: ClinicRecordSection;
  clientName: string;
  stats: SectionStats | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const tr = t as unknown as (key: string) => string;
  const design = SECTION_DESIGN[section];
  const [a, b] = sectionStatKeys(section);
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: theme.radius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.md,
        rowGap: theme.spacing.md,
      }}
    >
      <Row gap="md">
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: theme.radius.lg,
            backgroundColor: design.soft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={SECTION_META[section].icon} size={24} color={design.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Heading level={3}>{tr(`records.heads.${section}`)}</Heading>
          <Caption>
            {clientName} • {tr(`records.descs.${section}`)}
          </Caption>
        </View>
      </Row>
      <Row gap="sm">
        {[
          { key: 'a', label: tr(`records.statLabels.${section}.a`), value: stats?.[a] ?? 0 },
          { key: 'b', label: tr(`records.statLabels.${section}.b`), value: stats?.[b] ?? 0 },
        ].map((s) => (
          <View
            key={s.key}
            style={{
              flex: 1,
              backgroundColor: design.soft,
              borderRadius: theme.radius.lg,
              padding: theme.spacing.sm,
            }}
          >
            <Caption>{s.label}</Caption>
            <Text variant="title" weight="bold" style={{ color: design.color }}>
              {s.value}
            </Text>
          </View>
        ))}
      </Row>
    </View>
  );
}
