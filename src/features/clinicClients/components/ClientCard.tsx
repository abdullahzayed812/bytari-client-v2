import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Avatar, Card, Icon } from '@/components/content';
import { DashGrid } from '@/components/designKit';
import { Row } from '@/components/layout';
import { Caption, Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { clinicTiles, quickTiles } from '../constants';
import type { ClinicClient, ClinicClientSectionKey } from '../types';

import { ClientStatusPill } from './ClientStatusPill';
import { SectionTile } from './SectionTile';

/**
 * V36 breeder / field card: photo, name, type chip, phone + the clinic's
 * private note under it, link status; expands to ≤4 shortcut tiles and
 * "إظهار المزيد" (→ profile with every section).
 */
export function ClientCard({
  client,
  onOpen,
  onSection,
  canOpen,
  tag,
  action,
}: {
  client: ClinicClient;
  /** Chip text in place of the animal types (office customers: "نوع المستخدم"). */
  tag?: string | null;
  onOpen: () => void;
  onSection: (key: ClinicClientSectionKey) => void;
  /** Hide tiles the caller may not open (Part 2 record permissions). */
  canOpen?: (key: ClinicClientSectionKey) => boolean;
  /** An action shown when the card is expanded, above "إظهار المزيد" (e.g. "بيع"). */
  action?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const [expanded, setExpanded] = useState(false);
  const tiles = quickTiles(clinicTiles(client.sections, canOpen));
  const archived = Boolean(client.archivedAt);

  return (
    <Card variant="outlined" padding="md" style={archived ? { opacity: 0.75 } : undefined}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={client.displayName}
        accessibilityHint={expanded ? t('collapse') : t('expand')}
        onPress={() => setExpanded((v) => !v)}
      >
        <Row gap="md" align="flex-start">
          <Avatar uri={client.photoUrl} name={client.displayName} size="avatarMd" />
          <View style={{ flex: 1, rowGap: 2 }}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {client.displayName}
            </Text>
            <Row gap="xs" style={{ flexWrap: 'wrap' }}>
              {(tag ?? client.animalTypes) ? (
                <View
                  style={{
                    paddingHorizontal: theme.spacing.sm,
                    paddingVertical: 1,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.colors.primarySoft,
                  }}
                >
                  <Caption color="primary" numberOfLines={1}>
                    {tag ?? client.animalTypes}
                  </Caption>
                </View>
              ) : null}
              {client.farm ? (
                <Caption>{t('farmId', { code: client.farm.publicCode })}</Caption>
              ) : null}
            </Row>
            {client.phone ? (
              <Row gap="xs">
                <Icon name="call-outline" size="iconXs" color="textMuted" />
                <Caption>{`\u200E${client.phone}`}</Caption>
              </Row>
            ) : null}
            {client.clinicNote ? (
              <Caption numberOfLines={2} color="textMuted">
                {client.clinicNote}
              </Caption>
            ) : null}
            <View style={{ alignSelf: 'flex-start', marginTop: 2 }}>
              <ClientStatusPill client={client} />
            </View>
          </View>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size="iconSm" color="textMuted" />
        </Row>
      </Pressable>

      {expanded ? (
        <View style={{ marginTop: theme.spacing.md, rowGap: theme.spacing.md }}>
          {tiles.length > 0 ? (
            // ≤4 shortcut slots in one row; fewer per row only when a label's
            // longest word would otherwise break mid-word (narrow phones).
            <DashGrid
              minColumns={4}
              maxColumns={4}
              minCell={1}
              gap={theme.spacing.sm}
              fitLabels={{ labels: tiles.map((s) => t(`sections.${s.key}`)), compact: true }}
            >
              {tiles.map((s) => (
                <SectionTile key={s.key} sectionKey={s.key} onPress={() => onSection(s.key)} />
              ))}
            </DashGrid>
          ) : null}
          {action}
          <Pressable
            accessibilityRole="button"
            onPress={onOpen}
            style={{
              alignItems: 'center',
              paddingVertical: theme.spacing.sm,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.surfaceAccent,
            }}
          >
            <Text variant="label" color="primary">
              {t('showMore')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}
