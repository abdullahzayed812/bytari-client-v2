import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { organizationAnimalsApi } from '@/features/animals/api';
import { clinicClientsApi } from '@/features/clinicClients/api';
import type { ClinicClient } from '@/features/clinicClients/types';
import { userQrPayload } from '@/features/clinicClients/userQr';
import { ApiError } from '@/services/api';

import type { ClinicCode } from './clinicCode';

/** One thing an ID resolved to on the Clinic Dashboard search. */
export type ClinicCodeHit =
  | {
      kind: 'pet';
      animalId: string;
      publicCode: string;
      name: string;
      species: string;
      breed: string | null;
      photoUrl: string | null;
    }
  /** The clinic's own breeder / field file (active or archived). */
  | { kind: 'breeder' | 'field'; client: ClinicClient }
  /** An app account the clinic has no file for yet → "إضافة إلى المربين". */
  | { kind: 'account'; userId: string; name: string; publicCode: string | null }
  /** A registered farm that is not one of the clinic's fields yet → "إضافة إلى الحقول". */
  | { kind: 'farm'; farmCode: string; name: string };

export interface ClinicSearchCaps {
  /** Operational clinic (active, not expired): opening by ID is allowed. */
  canOpen: boolean;
  canViewAnimals: boolean;
  canViewClients: boolean;
  canManageClients: boolean;
}

const gone = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 403);

/** A lookup that may legitimately find nothing: 404 / 403 → null; other errors propagate. */
async function maybe<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (gone(e)) return null;
    throw e;
  }
}

/** The clinic's own file for a client id (any archive state), else null. */
async function clinicFile(orgId: string, clientId: string): Promise<ClinicClient | null> {
  return maybe(clinicClientsApi.get(orgId, clientId));
}

/**
 * Resolve an identifier against every entity type it may name — never guess.
 * Pet IDs go through the pet lookup (any registered pet, audited server-side);
 * account / field IDs go through the clinic's own files first, then (managers
 * only) the account / farm lookups that offer "add". Each call is still
 * authorized by the server; the caps only skip calls that would be refused.
 */
export async function resolveClinicCode(
  orgId: string,
  code: ClinicCode,
  caps: ClinicSearchCaps,
): Promise<ClinicCodeHit[]> {
  if (!caps.canOpen) return [];
  if (code.type !== 'pet' && code.type !== 'any' && code.type !== 'user' && code.type !== 'field')
    return [];
  const id = code.code;
  const wantPet = (code.type === 'pet' || code.type === 'any') && caps.canViewAnimals;
  const wantUser = (code.type === 'user' || code.type === 'any') && caps.canViewClients;
  const wantField = (code.type === 'field' || code.type === 'any') && caps.canViewClients;

  const [pet, breeders, fields, account, farm] = await Promise.all([
    wantPet ? maybe(organizationAnimalsApi.lookup(orgId, id)) : null,
    wantUser
      ? clinicClientsApi.list(orgId, { kind: 'BREEDER', search: id, page: 1, pageSize: 5 })
      : null,
    wantField
      ? clinicClientsApi.list(orgId, { kind: 'FIELD', search: id, page: 1, pageSize: 5 })
      : null,
    wantUser && caps.canManageClients
      ? maybe(clinicClientsApi.lookupAccount(orgId, userQrPayload(id)))
      : null,
    wantField && caps.canManageClients ? maybe(clinicClientsApi.lookupFarm(orgId, id)) : null,
  ]);

  const hits: ClinicCodeHit[] = [];
  if (pet) {
    hits.push({
      kind: 'pet',
      animalId: pet.animalId,
      publicCode: pet.publicCode,
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      photoUrl: pet.photoUrl,
    });
  }
  const seen = new Set<string>();
  // Exact matches only: a search hit must carry this very ID (account or farm).
  for (const c of breeders?.items ?? []) {
    if (c.linkedUser?.publicCode === id && !seen.has(c.id)) {
      seen.add(c.id);
      hits.push({ kind: 'breeder', client: c });
    }
  }
  for (const c of fields?.items ?? []) {
    if (c.farm?.publicCode === id && !seen.has(c.id)) {
      seen.add(c.id);
      hits.push({ kind: 'field', client: c });
    }
  }
  if (account?.account) {
    if (account.existing) {
      // Already a file here (possibly archived / left): open it, never re-add.
      if (!seen.has(account.existing.id)) {
        const file = await clinicFile(orgId, account.existing.id);
        if (file && file.kind === 'BREEDER') {
          seen.add(file.id);
          hits.push({ kind: 'breeder', client: file });
        }
      }
    } else {
      hits.push({
        kind: 'account',
        userId: account.account.id,
        name: account.account.name,
        publicCode: account.account.publicCode ?? null,
      });
    }
  }
  if (farm?.farm) {
    if (farm.existing) {
      if (!seen.has(farm.existing.id)) {
        const file = await clinicFile(orgId, farm.existing.id);
        if (file && file.kind === 'FIELD') {
          seen.add(file.id);
          hits.push({ kind: 'field', client: file });
        }
      }
    } else {
      hits.push({ kind: 'farm', farmCode: farm.farm.publicCode, name: farm.farm.name });
    }
  }
  return hits;
}

export function useClinicCodeResolve(
  orgId: string,
  code: ClinicCode | null,
  caps: ClinicSearchCaps,
  enabled: boolean,
): UseQueryResult<ClinicCodeHit[], ApiError> {
  const key = code && 'code' in code ? `${code.type}:${code.code}` : '';
  return useQuery<ClinicCodeHit[], ApiError>({
    queryKey: [
      'clinic-code-resolve',
      orgId,
      key,
      caps.canViewAnimals,
      caps.canViewClients,
      caps.canManageClients,
    ],
    queryFn: () => resolveClinicCode(orgId, code as ClinicCode, caps),
    enabled: enabled && Boolean(orgId) && Boolean(key) && caps.canOpen,
    staleTime: 30_000,
    retry: (count, error) => !gone(error) && count < 1,
  });
}
