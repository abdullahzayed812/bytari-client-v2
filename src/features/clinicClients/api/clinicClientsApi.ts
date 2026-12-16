import { apiClient } from '@/services/api';
import type { PresignedUpload } from '@/services/files';

import type {
  AccountLookupResult,
  AttachmentLink,
  ClinicDueRow,
  ClinicLabRow,
  ClinicRecord,
  ClinicRecordSection,
  RecordCreateInput,
  RecordPage,
  RecordWriteInput,
  SectionStats,
  ViewerRecord,
  ViewerSectionCounter,
  ClientRelation,
  ClinicClient,
  ClinicClientKind,
  ClinicClientListPage,
  ManageFieldResult,
  CreateBreederInput,
  FarmLookupResult,
  MyFarm,
  SectionSetting,
  SectionSettingsScope,
  UpdateClinicClientInput,
} from '../types';

const base = (organizationId: string) => `/organizations/${organizationId}/clinic-clients`;

export interface ClinicClientListFilter {
  kind: ClinicClientKind;
  archived?: boolean;
  search?: string;
  page: number;
  pageSize: number;
}

/** Clinic side — every route is CLINIC-only and permission-checked server-side. */
export const clinicClientsApi = {
  async list(
    organizationId: string,
    filter: ClinicClientListFilter,
  ): Promise<ClinicClientListPage> {
    const envelope = await apiClient.requestEnvelope<ClinicClient[]>({
      method: 'GET',
      url: base(organizationId),
      params: {
        kind: filter.kind,
        archived: filter.archived ? 'true' : undefined,
        search: filter.search || undefined,
        page: filter.page,
        pageSize: filter.pageSize,
      },
    });
    const meta = (envelope.meta ?? {}) as Partial<ClinicClientListPage['meta']>;
    return {
      items: envelope.data,
      meta: {
        page: meta.page ?? filter.page,
        pageSize: meta.pageSize ?? filter.pageSize,
        total: meta.total ?? envelope.data.length,
        totalPages: meta.totalPages ?? 1,
      },
    };
  },
  get: (organizationId: string, clientId: string) =>
    apiClient.get<ClinicClient>(`${base(organizationId)}/${clientId}`),
  createBreeder: (organizationId: string, input: CreateBreederInput) =>
    apiClient.post<ClinicClient>(`${base(organizationId)}/breeders`, input),
  update: (organizationId: string, clientId: string, input: UpdateClinicClientInput) =>
    apiClient.patch<ClinicClient>(`${base(organizationId)}/${clientId}`, input),
  lookupAccount: (organizationId: string, query: string) =>
    apiClient.post<AccountLookupResult>(`${base(organizationId)}/account-lookup`, { query }),
  lookupFarm: (organizationId: string, farmCode: string) =>
    apiClient.post<FarmLookupResult>(`${base(organizationId)}/farm-lookup`, { farmCode }),
  requestBreederLink: (organizationId: string, input: { userId: string; clientId?: string }) =>
    apiClient.post<ClinicClient>(`${base(organizationId)}/breeder-links`, input),
  requestFieldLink: (
    organizationId: string,
    input: { farmCode: string; clinicNote?: string | null },
  ) => apiClient.post<ClinicClient>(`${base(organizationId)}/fields`, input),
  cancelLink: (organizationId: string, clientId: string) =>
    apiClient.post<ClinicClient | null>(`${base(organizationId)}/${clientId}/cancel-link`),
  archive: (organizationId: string, clientId: string) =>
    apiClient.post<ClinicClient>(`${base(organizationId)}/${clientId}/archive`),
  restore: (organizationId: string, clientId: string) =>
    apiClient.post<ClinicClient>(`${base(organizationId)}/${clientId}/restore`),
  /** "إدارة الحقل": join the field's farm as VETERINARIAN (only while the owner allows it). */
  manageField: (organizationId: string, clientId: string) =>
    apiClient.post<ManageFieldResult>(`${base(organizationId)}/${clientId}/manage-field`),
  defaultSections: (organizationId: string, kind: ClinicClientKind) =>
    apiClient.get<SectionSetting[]>(`${base(organizationId)}/section-defaults`, { kind }),
  saveSections: (
    organizationId: string,
    input: {
      kind: ClinicClientKind;
      clientId?: string;
      scope: SectionSettingsScope;
      sections: SectionSetting[];
    },
  ) => apiClient.put<SectionSetting[]>(`${base(organizationId)}/sections`, input),
  photoUploadUrl: (
    organizationId: string,
    clientId: string,
    input: { filename: string; mimeType: string; size: number },
  ) =>
    apiClient.post<PresignedUpload>(`${base(organizationId)}/${clientId}/photo/upload-url`, input),
  setPhoto: (
    organizationId: string,
    clientId: string,
    input: { storageKey: string | null; mimeType?: string },
  ) => apiClient.put<ClinicClient>(`${base(organizationId)}/${clientId}/photo`, input),
};

/** Client side — the caller's own relationships only. */
export const myClinicRelationsApi = {
  list: (kind: ClinicClientKind, farmId?: string) =>
    apiClient.get<ClientRelation[]>('/me/clinic-relations', { kind, farmId }),
  get: (relationId: string) => apiClient.get<ClientRelation>(`/me/clinic-relations/${relationId}`),
  farms: () => apiClient.get<MyFarm[]>('/me/clinic-relations/farms'),
  respond: (relationId: string, accept: boolean) =>
    apiClient.post<ClientRelation | null>(`/me/clinic-relations/${relationId}/respond`, { accept }),
  leave: (relationId: string) =>
    apiClient.post<ClientRelation>(`/me/clinic-relations/${relationId}/leave`),
  /** FIELD owner: allow / withdraw "إدارة الحقل" for this clinic. */
  setFieldManage: (relationId: string, allowed: boolean) =>
    apiClient.put<ClientRelation>(`/me/clinic-relations/${relationId}/field-manage`, { allowed }),
};

type Meta = RecordPage<unknown>['meta'];
function toPage<T>(
  envelope: { data: { items: T[]; stats: SectionStats }; meta?: unknown },
  page: number,
  pageSize: number,
): RecordPage<T> {
  const meta = (envelope.meta ?? {}) as Partial<Meta>;
  return {
    items: envelope.data.items,
    stats: envelope.data.stats,
    meta: {
      page: meta.page ?? page,
      pageSize: meta.pageSize ?? pageSize,
      total: meta.total ?? envelope.data.items.length,
      totalPages: meta.totalPages ?? 1,
    },
  };
}

const recordsBase = (organizationId: string, clientId: string) =>
  `${base(organizationId)}/${clientId}/records`;

/** Part 2 — clinic side of a breeder / field's medical records. */
export const clinicRecordsApi = {
  async list(
    organizationId: string,
    clientId: string,
    section: ClinicRecordSection,
    page: number,
    pageSize: number,
  ): Promise<RecordPage<ClinicRecord>> {
    const envelope = await apiClient.requestEnvelope<{
      items: ClinicRecord[];
      stats: SectionStats;
    }>({
      method: 'GET',
      url: recordsBase(organizationId, clientId),
      params: { section, page, pageSize },
    });
    return toPage(envelope, page, pageSize);
  },
  animals: (organizationId: string, clientId: string) =>
    apiClient.get<{ id: string; title: string; headCount: number | null }[]>(
      `${recordsBase(organizationId, clientId)}/animals`,
    ),
  create: (organizationId: string, clientId: string, input: RecordCreateInput) =>
    apiClient.post<ClinicRecord>(recordsBase(organizationId, clientId), input),
  update: (
    organizationId: string,
    clientId: string,
    recordId: string,
    input: RecordWriteInput & { expectedVersion: number },
  ) => apiClient.patch<ClinicRecord>(`${recordsBase(organizationId, clientId)}/${recordId}`, input),
  setStatus: (
    organizationId: string,
    clientId: string,
    recordId: string,
    input: { status: string; expectedVersion: number },
  ) =>
    apiClient.post<ClinicRecord>(
      `${recordsBase(organizationId, clientId)}/${recordId}/status`,
      input,
    ),
  remove: (organizationId: string, clientId: string, recordId: string, expectedVersion: number) =>
    apiClient.delete<void>(
      `${recordsBase(organizationId, clientId)}/${recordId}?expectedVersion=${expectedVersion}`,
    ),
  uploadUrl: (
    organizationId: string,
    clientId: string,
    input: { section: ClinicRecordSection; filename: string; mimeType: string; size: number },
  ) =>
    apiClient.post<PresignedUpload>(`${recordsBase(organizationId, clientId)}/upload-url`, input),
  attachment: (organizationId: string, clientId: string, recordId: string) =>
    apiClient.get<AttachmentLink>(
      `${recordsBase(organizationId, clientId)}/${recordId}/attachment`,
    ),
  async labs(
    organizationId: string,
    filter: { status?: string; page: number; pageSize: number },
  ): Promise<{ items: ClinicLabRow[]; meta: Meta }> {
    const envelope = await apiClient.requestEnvelope<ClinicLabRow[]>({
      method: 'GET',
      url: `/organizations/${organizationId}/clinic-medical/labs`,
      params: { status: filter.status, page: filter.page, pageSize: filter.pageSize },
    });
    const meta = (envelope.meta ?? {}) as Partial<Meta>;
    return {
      items: envelope.data,
      meta: {
        page: meta.page ?? filter.page,
        pageSize: meta.pageSize ?? filter.pageSize,
        total: meta.total ?? envelope.data.length,
        totalPages: meta.totalPages ?? 1,
      },
    };
  },
  due: (organizationId: string) =>
    apiClient.get<ClinicDueRow[]>(`/organizations/${organizationId}/clinic-medical/due`),
};

/** Part 2 — the client's read-only view of the records a clinic shared. */
export const myClinicRecordsApi = {
  async list(
    relationId: string,
    section: ClinicRecordSection,
    page: number,
    pageSize: number,
  ): Promise<RecordPage<ViewerRecord>> {
    const envelope = await apiClient.requestEnvelope<{
      items: ViewerRecord[];
      stats: SectionStats;
    }>({
      method: 'GET',
      url: `/me/clinic-relations/${relationId}/records`,
      params: { section, page, pageSize },
    });
    return toPage(envelope, page, pageSize);
  },
  counters: (relationId: string) =>
    apiClient.get<ViewerSectionCounter[]>(`/me/clinic-relations/${relationId}/records/counters`),
  markRead: (relationId: string, section: ClinicRecordSection) =>
    apiClient.post<void>(`/me/clinic-relations/${relationId}/records/read`, { section }),
  attachment: (relationId: string, recordId: string) =>
    apiClient.get<AttachmentLink>(
      `/me/clinic-relations/${relationId}/records/${recordId}/attachment`,
    ),
};
