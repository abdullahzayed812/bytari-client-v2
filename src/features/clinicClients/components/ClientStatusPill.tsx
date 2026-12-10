import { useTranslation } from 'react-i18next';

import { Badge, type BadgeTone } from '@/components/content';

import type { ClinicClient } from '../types';

const TONE: Record<ClinicClient['linkStatus'], BadgeTone> = {
  UNLINKED: 'neutral',
  PENDING: 'warning',
  LINKED: 'success',
  DECLINED: 'danger',
  LEFT: 'danger',
};

export function ClientStatusPill({
  client,
}: {
  client: Pick<ClinicClient, 'linkStatus' | 'archivedAt' | 'archiveReason'>;
}) {
  const { t } = useTranslation('clinicClients');
  if (client.archivedAt && client.archiveReason) {
    return <Badge size="sm" tone="neutral" label={t(`archiveReason.${client.archiveReason}`)} />;
  }
  return (
    <Badge size="sm" tone={TONE[client.linkStatus]} label={t(`status.${client.linkStatus}`)} />
  );
}
