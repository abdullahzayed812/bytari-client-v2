import type { ClinicClient } from '@/features/clinicClients/types';

/**
 * Whether a new receipt may be issued to this breeder / field / customer —
 * the UI mirror of the server's `assertOpenRelationship` (which re-checks it
 * on save, under a row lock): not archived, not left / declined, and a field
 * only while it is linked.
 */
export function isOpenForSale(
  c: Pick<ClinicClient, 'archivedAt' | 'linkStatus' | 'kind'> | null | undefined,
): boolean {
  if (!c || c.archivedAt) return false;
  if (c.linkStatus === 'LEFT' || c.linkStatus === 'DECLINED') return false;
  if (c.kind === 'FIELD' && c.linkStatus !== 'LINKED') return false;
  return true;
}
