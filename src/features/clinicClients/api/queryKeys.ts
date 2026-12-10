import type { ClinicClientKind } from '../types';

export const clinicClientKeys = {
  all: ['clinic-clients'] as const,
  lists: (organizationId: string) => [...clinicClientKeys.all, organizationId, 'list'] as const,
  list: (
    organizationId: string,
    params: { kind: ClinicClientKind; archived: boolean; search?: string },
  ) => [...clinicClientKeys.lists(organizationId), params] as const,
  detail: (organizationId: string, clientId: string) =>
    [...clinicClientKeys.all, organizationId, 'detail', clientId] as const,
  defaults: (organizationId: string, kind: ClinicClientKind) =>
    [...clinicClientKeys.all, organizationId, 'defaults', kind] as const,
  /** Part 2 records — everything under one client (lists of every section, herd picker). */
  records: (organizationId: string, clientId: string) =>
    [...clinicClientKeys.all, organizationId, 'records', clientId] as const,
  recordList: (organizationId: string, clientId: string, section: string) =>
    [...clinicClientKeys.records(organizationId, clientId), 'list', section] as const,
  animals: (organizationId: string, clientId: string) =>
    [...clinicClientKeys.records(organizationId, clientId), 'animals'] as const,
  labs: (organizationId: string, status?: string) =>
    [...clinicClientKeys.all, organizationId, 'labs', status ?? 'all'] as const,
  due: (organizationId: string) => [...clinicClientKeys.all, organizationId, 'due'] as const,
};

export const myClinicRelationKeys = {
  all: ['my-clinic-relations'] as const,
  list: (kind: ClinicClientKind, farmId?: string) =>
    [...myClinicRelationKeys.all, 'list', kind, farmId ?? 'all'] as const,
  detail: (relationId: string) => [...myClinicRelationKeys.all, 'detail', relationId] as const,
  farms: () => [...myClinicRelationKeys.all, 'farms'] as const,
  records: (relationId: string, section: string) =>
    [...myClinicRelationKeys.all, 'records', relationId, section] as const,
  counters: (relationId: string) =>
    [...myClinicRelationKeys.all, 'counters', relationId] as const,
};
