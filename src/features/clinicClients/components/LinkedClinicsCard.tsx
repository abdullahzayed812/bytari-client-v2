import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Row } from '@/components/layout';
import { Caption, Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { useMyClinicRelations } from '../hooks';
import type { ClientRelation, ClinicClientKind } from '../types';

import { OrgRelationCard } from './OrgRelationCard';

/** A relationship the user currently has: linked and not archived / left. */
export function isCurrentRelation(r: ClientRelation): boolean {
  return r.linkStatus === 'LINKED' && !r.previous;
}

/**
 * "العيادات المرتبطة" — the clinics / offices that currently have the signed-in
 * user (or one of their farms) as a breeder, field or customer. Rendered only
 * when at least one CURRENT relationship exists: an archived, left or
 * cancelled link drops out (the server marks it `previous`), and a clinic is
 * listed once however many relationship kinds it holds. Each one is the shared
 * organization card (`OrgRelationCard`): shortcuts with counts + "إظهار المزيد".
 */
export function LinkedClinicsCard({
  kinds,
  farmId,
  enabled = true,
  title,
  testID,
}: {
  kinds: ClinicClientKind[];
  /** FIELD only: the farm whose clinics to list. */
  farmId?: string;
  enabled?: boolean;
  title?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const first = kinds[0] ?? 'BREEDER';
  const second = kinds[1];
  const needsFarm = (k: ClinicClientKind) => k === 'FIELD';
  const a = useMyClinicRelations(first, farmId, enabled && (!needsFarm(first) || !!farmId));
  const b = useMyClinicRelations(
    second ?? first,
    farmId,
    enabled && second !== undefined && (!needsFarm(second) || !!farmId),
  );
  const seen = new Set<string>();
  const current: ClientRelation[] = [];
  for (const r of [...(a.data ?? []), ...(second ? (b.data ?? []) : [])]) {
    if (!isCurrentRelation(r) || seen.has(r.clinic.id)) continue;
    seen.add(r.clinic.id);
    current.push(r);
  }
  if (!enabled || current.length === 0) return null;

  return (
    <View style={{ rowGap: theme.spacing.sm }} testID={testID ?? 'linked-clinics'}>
      <Row justify="space-between" align="center">
        <Text variant="bodyStrong">{title ?? t('linkedCard.title')}</Text>
        <Caption>{t('linkedCard.count', { count: current.length })}</Caption>
      </Row>
      {current.map((r) => (
        <OrgRelationCard key={r.relationId} relation={r} testID={`linked-clinic-${r.clinic.id}`} />
      ))}
    </View>
  );
}
