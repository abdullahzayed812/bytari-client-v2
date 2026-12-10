import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { Linking } from 'react-native';

import { FileUploadService, type LocalFile } from '@/services/files';

import {
  clinicClientKeys,
  clinicRecordsApi,
  myClinicRecordsApi,
  myClinicRelationKeys,
} from '../api';
import type {
  ClinicRecord,
  ClinicRecordSection,
  RecordCreateInput,
  RecordPage,
  RecordWriteInput,
  ViewerRecord,
} from '../types';

const PAGE_SIZE = 20;

/** Request id for idempotent creation (not a security token). */
export function newRequestId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function flatten<T>(data: InfiniteData<RecordPage<T>> | undefined) {
  const pages = data?.pages ?? [];
  return {
    items: pages.flatMap((p) => p.items),
    stats: pages[0]?.stats ?? null,
    total: pages[0]?.meta.total ?? 0,
  };
}

/** Clinic: one section of one client, paged, with the design's summary stats. */
export function useClinicRecords(
  organizationId: string,
  clientId: string,
  section: ClinicRecordSection,
) {
  const query = useInfiniteQuery<
    RecordPage<ClinicRecord>,
    unknown,
    InfiniteData<RecordPage<ClinicRecord>>,
    ReturnType<typeof clinicClientKeys.recordList>,
    number
  >({
    queryKey: clinicClientKeys.recordList(organizationId, clientId, section),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      clinicRecordsApi.list(organizationId, clientId, section, pageParam, PAGE_SIZE),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId && clientId),
  });
  const flat = useMemo(() => flatten(query.data), [query.data]);
  return { ...query, ...flat };
}

/** The herd picker: the client's own "الحيوانات" entries. */
export function useClientAnimals(organizationId: string, clientId: string, enabled = true) {
  return useQuery({
    queryKey: clinicClientKeys.animals(organizationId, clientId),
    queryFn: () => clinicRecordsApi.animals(organizationId, clientId),
    enabled: enabled && Boolean(organizationId && clientId),
  });
}

export interface RecordFileInput {
  /** A newly picked file to upload; `null` = remove the current one; `undefined` = keep. */
  file?: LocalFile | null;
}

async function uploadRecordFile(
  organizationId: string,
  clientId: string,
  section: ClinicRecordSection,
  file: LocalFile,
): Promise<{ storageKey: string; name: string }> {
  const service = new FileUploadService({
    requestUpload: (f) =>
      clinicRecordsApi.uploadUrl(organizationId, clientId, {
        section,
        filename: f.name,
        mimeType: f.mimeType,
        size: f.size ?? 0,
      }),
  });
  const { storageKey } = await service.upload(file);
  return { storageKey, name: file.name };
}

export function useClinicRecordMutations(organizationId: string, clientId: string) {
  const qc = useQueryClient();
  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: clinicClientKeys.records(organizationId, clientId) });
    void qc.invalidateQueries({ queryKey: clinicClientKeys.labs(organizationId) });
    void qc.invalidateQueries({ queryKey: clinicClientKeys.due(organizationId) });
  };

  const create = useMutation<ClinicRecord, unknown, RecordCreateInput & RecordFileInput>({
    mutationFn: async ({ file, ...input }) => {
      const attachment = file
        ? await uploadRecordFile(organizationId, clientId, input.section, file)
        : undefined;
      return clinicRecordsApi.create(organizationId, clientId, {
        ...input,
        ...(attachment ? { attachment } : {}),
      });
    },
    onSuccess: refresh,
  });

  const update = useMutation<
    ClinicRecord,
    unknown,
    {
      record: ClinicRecord;
      input: RecordWriteInput;
    } & RecordFileInput
  >({
    mutationFn: async ({ record, input, file }) => {
      let attachment: RecordWriteInput['attachment'];
      if (file === null) attachment = null;
      else if (file)
        attachment = await uploadRecordFile(organizationId, clientId, record.section, file);
      return clinicRecordsApi.update(organizationId, clientId, record.id, {
        ...input,
        ...(attachment !== undefined ? { attachment } : {}),
        expectedVersion: record.version,
      });
    },
    onSuccess: refresh,
    onError: refresh,
  });

  const setStatus = useMutation<ClinicRecord, unknown, { record: ClinicRecord; status: string }>({
    mutationFn: ({ record, status }) =>
      clinicRecordsApi.setStatus(organizationId, clientId, record.id, {
        status,
        expectedVersion: record.version,
      }),
    onSuccess: refresh,
    onError: refresh,
  });

  const remove = useMutation<void, unknown, ClinicRecord>({
    mutationFn: (record) =>
      clinicRecordsApi.remove(organizationId, clientId, record.id, record.version),
    onSuccess: refresh,
    onError: refresh,
  });

  return { create, update, setStatus, remove };
}

/** Clinic-wide "التحاليل" (breeders + fields). */
export function useClinicLabs(organizationId: string, status?: string) {
  const query = useInfiniteQuery({
    queryKey: clinicClientKeys.labs(organizationId, status),
    initialPageParam: 1,
    queryFn: ({ pageParam }: { pageParam: number }) =>
      clinicRecordsApi.labs(organizationId, { status, page: pageParam, pageSize: PAGE_SIZE }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId),
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  return { ...query, items, total: query.data?.pages[0]?.meta.total ?? 0 };
}

/** Client viewer: one shared section, read-only. */
export function useViewerRecords(relationId: string, section: ClinicRecordSection) {
  const query = useInfiniteQuery<
    RecordPage<ViewerRecord>,
    unknown,
    InfiniteData<RecordPage<ViewerRecord>>,
    ReturnType<typeof myClinicRelationKeys.records>,
    number
  >({
    queryKey: myClinicRelationKeys.records(relationId, section),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => myClinicRecordsApi.list(relationId, section, pageParam, PAGE_SIZE),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(relationId),
    retry: false,
  });
  const flat = useMemo(() => flatten(query.data), [query.data]);
  return { ...query, ...flat };
}

export function useViewerCounters(relationId: string, enabled = true) {
  return useQuery({
    queryKey: myClinicRelationKeys.counters(relationId),
    queryFn: () => myClinicRecordsApi.counters(relationId),
    enabled: enabled && Boolean(relationId),
    retry: false,
  });
}

export function useMarkSectionRead(relationId: string) {
  const qc = useQueryClient();
  return useMutation<void, unknown, ClinicRecordSection>({
    mutationFn: (section) => myClinicRecordsApi.markRead(relationId, section),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: myClinicRelationKeys.counters(relationId) });
    },
  });
}

/**
 * "فتح / تنزيل": a fresh short-lived signed link per tap (the server re-checks
 * the scope every time), opened by the OS viewer. Never cached.
 */
export async function openRecordFile(fetchLink: () => Promise<{ url: string }>): Promise<void> {
  const { url } = await fetchLink();
  await Linking.openURL(url);
}
