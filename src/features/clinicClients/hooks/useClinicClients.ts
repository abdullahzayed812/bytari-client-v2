import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { clinicDashboardKeys } from '@/features/clinicDashboard/api/queryKeys';
import type { ApiError } from '@/services/api';
import { FileUploadService } from '@/services/files';
import type { LocalFile } from '@/services/files/types';

import {
  clinicClientKeys,
  clinicClientsApi,
  myClinicRelationKeys,
  myClinicRelationsApi,
} from '../api';
import type {
  ClientRelation,
  ClinicClient,
  ClinicClientKind,
  ClinicClientListPage,
  CreateBreederInput,
  ManageFieldResult,
  MyFarm,
  SectionSetting,
  SectionSettingsScope,
  UpdateClinicClientInput,
} from '../types';

const PAGE_SIZE = 20;

/** Paginated breeders / fields of a clinic (active or archived). */
export function useClinicClients(
  organizationId: string,
  params: { kind: ClinicClientKind; archived?: boolean; search?: string; enabled?: boolean },
) {
  const archived = params.archived ?? false;
  const search = params.search?.trim() || undefined;
  const query = useInfiniteQuery<
    ClinicClientListPage,
    ApiError,
    InfiniteData<ClinicClientListPage>,
    ReturnType<typeof clinicClientKeys.list>,
    number
  >({
    queryKey: clinicClientKeys.list(organizationId, { kind: params.kind, archived, search }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      clinicClientsApi.list(organizationId, {
        kind: params.kind,
        archived,
        search,
        page: pageParam,
        pageSize: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId) && (params.enabled ?? true),
    staleTime: 15_000,
  });
  const clients = useMemo<ClinicClient[]>(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data],
  );
  return { ...query, clients, total: query.data?.pages[0]?.meta.total ?? 0 };
}

export function useClinicClient(organizationId: string, clientId: string | undefined) {
  return useQuery<ClinicClient, ApiError>({
    queryKey: clinicClientKeys.detail(organizationId, clientId ?? 'none'),
    queryFn: () => clinicClientsApi.get(organizationId, clientId as string),
    enabled: Boolean(organizationId && clientId),
  });
}

export function useDefaultSections(organizationId: string, kind: ClinicClientKind, enabled = true) {
  return useQuery<SectionSetting[], ApiError>({
    queryKey: clinicClientKeys.defaults(organizationId, kind),
    queryFn: () => clinicClientsApi.defaultSections(organizationId, kind),
    enabled: Boolean(organizationId) && enabled,
  });
}

/** Every write refreshes the lists, the detail and the dashboard counts. */
function useInvalidateClinic(organizationId: string) {
  const qc = useQueryClient();
  return (client?: ClinicClient | null) => {
    if (client) qc.setQueryData(clinicClientKeys.detail(organizationId, client.id), client);
    void qc.invalidateQueries({ queryKey: clinicClientKeys.lists(organizationId) });
    void qc.invalidateQueries({ queryKey: clinicDashboardKeys.summary(organizationId) });
  };
}

export function useClinicClientMutations(organizationId: string) {
  const qc = useQueryClient();
  const done = useInvalidateClinic(organizationId);

  const createBreeder = useMutation<
    ClinicClient,
    ApiError,
    { input: CreateBreederInput; photo?: LocalFile | null }
  >({
    mutationFn: async ({ input, photo }) => {
      const created = await clinicClientsApi.createBreeder(organizationId, input);
      if (!photo) return created;
      return uploadPhoto(organizationId, created.id, photo);
    },
    onSuccess: done,
  });
  const update = useMutation<
    ClinicClient,
    ApiError,
    {
      clientId: string;
      input: UpdateClinicClientInput;
      photo?: LocalFile | null;
      removePhoto?: boolean;
    }
  >({
    mutationFn: async ({ clientId, input, photo, removePhoto }) => {
      let next = await clinicClientsApi.update(organizationId, clientId, input);
      if (photo) next = await uploadPhoto(organizationId, clientId, photo);
      else if (removePhoto)
        next = await clinicClientsApi.setPhoto(organizationId, clientId, { storageKey: null });
      return next;
    },
    onSuccess: done,
  });
  const requestBreederLink = useMutation<
    ClinicClient,
    ApiError,
    { userId: string; clientId?: string }
  >({
    mutationFn: (input) => clinicClientsApi.requestBreederLink(organizationId, input),
    onSuccess: done,
  });
  const requestFieldLink = useMutation<
    ClinicClient,
    ApiError,
    { farmCode: string; clinicNote?: string | null }
  >({
    mutationFn: (input) => clinicClientsApi.requestFieldLink(organizationId, input),
    onSuccess: done,
  });
  const cancelLink = useMutation<ClinicClient | null, ApiError, string>({
    mutationFn: (clientId) => clinicClientsApi.cancelLink(organizationId, clientId),
    onSuccess: (client, clientId) => {
      if (!client)
        qc.removeQueries({ queryKey: clinicClientKeys.detail(organizationId, clientId) });
      done(client);
    },
  });
  const archive = useMutation<ClinicClient, ApiError, string>({
    mutationFn: (clientId) => clinicClientsApi.archive(organizationId, clientId),
    onSuccess: done,
  });
  const restore = useMutation<ClinicClient, ApiError, string>({
    mutationFn: (clientId) => clinicClientsApi.restore(organizationId, clientId),
    onSuccess: done,
  });
  const manageField = useMutation<ManageFieldResult, ApiError, string>({
    mutationFn: (clientId) => clinicClientsApi.manageField(organizationId, clientId),
    // The vet's farm list / capabilities change with the new membership.
    onSuccess: () => void qc.invalidateQueries(),
  });
  const saveSections = useMutation<
    SectionSetting[],
    ApiError,
    {
      kind: ClinicClientKind;
      clientId?: string;
      scope: SectionSettingsScope;
      sections: SectionSetting[];
    }
  >({
    mutationFn: (input) => clinicClientsApi.saveSections(organizationId, input),
    onSuccess: (_s, input) => {
      void qc.invalidateQueries({ queryKey: clinicClientKeys.all });
      void qc.invalidateQueries({
        queryKey: clinicClientKeys.defaults(organizationId, input.kind),
      });
    },
  });
  return {
    createBreeder,
    update,
    requestBreederLink,
    requestFieldLink,
    cancelLink,
    archive,
    restore,
    manageField,
    saveSections,
  };
}

async function uploadPhoto(
  organizationId: string,
  clientId: string,
  file: LocalFile,
): Promise<ClinicClient> {
  let key = '';
  const service = new FileUploadService({
    requestUpload: (f) =>
      clinicClientsApi.photoUploadUrl(organizationId, clientId, {
        filename: f.name,
        mimeType: f.mimeType,
        size: f.size ?? 0,
      }),
  });
  const result = await service.upload(file);
  key = result.storageKey;
  return clinicClientsApi.setPhoto(organizationId, clientId, {
    storageKey: key,
    mimeType: file.mimeType,
  });
}

// --- client side -----------------------------------------------------------

export function useMyClinicRelations(kind: ClinicClientKind, farmId?: string, enabled = true) {
  return useQuery<ClientRelation[], ApiError>({
    queryKey: myClinicRelationKeys.list(kind, farmId),
    queryFn: () => myClinicRelationsApi.list(kind, farmId),
    enabled,
    staleTime: 15_000,
  });
}

export function useMyClinicRelation(relationId: string | undefined) {
  return useQuery<ClientRelation, ApiError>({
    queryKey: myClinicRelationKeys.detail(relationId ?? 'none'),
    queryFn: () => myClinicRelationsApi.get(relationId as string),
    enabled: Boolean(relationId),
  });
}

export function useMyFarms(enabled = true) {
  return useQuery<MyFarm[], ApiError>({
    queryKey: myClinicRelationKeys.farms(),
    queryFn: () => myClinicRelationsApi.farms(),
    enabled,
  });
}

export function useMyClinicRelationMutations() {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: myClinicRelationKeys.all });
  const respond = useMutation<
    ClientRelation | null,
    ApiError,
    { relationId: string; accept: boolean }
  >({
    mutationFn: ({ relationId, accept }) => myClinicRelationsApi.respond(relationId, accept),
    onSuccess: refresh,
  });
  const leave = useMutation<ClientRelation, ApiError, string>({
    mutationFn: (relationId) => myClinicRelationsApi.leave(relationId),
    onSuccess: refresh,
  });
  const setFieldManage = useMutation<
    ClientRelation,
    ApiError,
    { relationId: string; allowed: boolean }
  >({
    mutationFn: ({ relationId, allowed }) =>
      myClinicRelationsApi.setFieldManage(relationId, allowed),
    onSuccess: refresh,
  });
  return { respond, leave, setFieldManage };
}
