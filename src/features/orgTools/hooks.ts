import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { financeKeys } from '@/features/finance/api/queryKeys';
import type { ApiError } from '@/services/api';

import { orgToolsApi, orgToolsKeys } from './api';
import type {
  Activity,
  ActivityActor,
  DoseCalculation,
  JournalEntry,
  JournalKind,
  OfficeEntry,
  OfficeEntryInput,
  OfficeEntryKind,
  Page,
  ReceiptSettingsInput,
  ReceiptTheme,
  SaveDoseInput,
} from './types';

const PAGE_SIZE = 20;

type ExtraPage<T, X> = Page<T> & { extra: X };

function usePaged<T, X extends object, K extends readonly unknown[]>(
  key: K,
  fetch: (page: number) => Promise<ExtraPage<T, X>>,
  enabled: boolean,
) {
  const query = useInfiniteQuery<
    ExtraPage<T, X>,
    ApiError,
    InfiniteData<ExtraPage<T, X>>,
    K,
    number
  >({
    queryKey: key,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetch(pageParam),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled,
    staleTime: 10_000,
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const first = query.data?.pages[0];
  return { ...query, items, total: first?.meta.total ?? 0, extra: first?.extra };
}

/** "سجل الحسابات" — newest first. */
export function useDoseCalculations(organizationId: string, enabled = true) {
  return usePaged<DoseCalculation, object, ReturnType<typeof orgToolsKeys.calculations>>(
    orgToolsKeys.calculations(organizationId),
    (page) => orgToolsApi.calculations(organizationId, { page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function useSaveCalculation(organizationId: string) {
  const qc = useQueryClient();
  return useMutation<DoseCalculation, ApiError, SaveDoseInput>({
    mutationFn: (input) => orgToolsApi.saveCalculation(organizationId, input),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: orgToolsKeys.calculations(organizationId) }),
  });
}

/**
 * The organization's receipt template — read by whoever issues / reads /
 * prints receipts. `undefined` while loading (callers fall back to DEFAULT).
 */
export function useReceiptTheme(organizationId: string, enabled = true) {
  return useQuery<ReceiptTheme, ApiError>({
    queryKey: orgToolsKeys.receiptSettings(organizationId),
    queryFn: () => orgToolsApi.receiptSettings(organizationId),
    enabled: Boolean(organizationId) && enabled,
    staleTime: 60_000,
  });
}

export function useSaveReceiptSettings(organizationId: string) {
  const qc = useQueryClient();
  return useMutation<ReceiptTheme, ApiError, ReceiptSettingsInput>({
    mutationFn: (input) => orgToolsApi.saveReceiptSettings(organizationId, input),
    onSuccess: (saved) => qc.setQueryData(orgToolsKeys.receiptSettings(organizationId), saved),
  });
}

/** "سجل النشاط" — optionally one person's actions; `actors` = the filter chips. */
export function useActivity(organizationId: string, actorUserId: string, enabled = true) {
  const q = usePaged<
    Activity,
    { actors?: ActivityActor[] },
    ReturnType<typeof orgToolsKeys.activity>
  >(
    orgToolsKeys.activity(organizationId, actorUserId),
    (page) =>
      orgToolsApi.activity(organizationId, {
        actorUserId: actorUserId || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    Boolean(organizationId) && enabled,
  );
  return { ...q, actors: q.extra?.actors ?? [] };
}

/** "السجلات" — `kinds` = the movement kinds this member may read. */
export function useJournal(organizationId: string, kind: JournalKind | '', enabled = true) {
  const q = usePaged<
    JournalEntry,
    { kinds?: JournalKind[] },
    ReturnType<typeof orgToolsKeys.journal>
  >(
    orgToolsKeys.journal(organizationId, kind),
    (page) =>
      orgToolsApi.journal(organizationId, { kind: kind || undefined, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
  return { ...q, kinds: q.extra?.kinds ?? [] };
}

export function useOfficeEntries(
  organizationId: string,
  clientId: string,
  kind: OfficeEntryKind,
  enabled = true,
) {
  return useQuery<OfficeEntry[], ApiError>({
    queryKey: orgToolsKeys.entries(organizationId, clientId, kind),
    queryFn: () => orgToolsApi.entries(organizationId, clientId, kind),
    enabled: Boolean(organizationId && clientId) && enabled,
  });
}

/** V47 "المواعيد والتذكيرات": the next 7 days + reminders that are due. */
export function useUpcomingDates(organizationId: string, enabled = true) {
  return useQuery<OfficeEntry[], ApiError>({
    queryKey: orgToolsKeys.upcomingDates(organizationId),
    queryFn: () => orgToolsApi.upcomingDates(organizationId),
    enabled: Boolean(organizationId) && enabled,
    staleTime: 15_000,
  });
}

/** Add / edit / delete a customer's date or note; refreshes the lists and the alerts. */
export function useOfficeEntryMutations(organizationId: string, clientId: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({
      queryKey: [...orgToolsKeys.org(organizationId), 'entries', clientId],
    });
    void qc.invalidateQueries({ queryKey: orgToolsKeys.upcomingDates(organizationId) });
    void qc.invalidateQueries({ queryKey: financeKeys.alerts(organizationId) });
  };
  return {
    create: useMutation<
      OfficeEntry,
      ApiError,
      OfficeEntryInput & { kind: OfficeEntryKind; quick: boolean }
    >({
      mutationFn: (input) => orgToolsApi.createEntry(organizationId, clientId, input),
      onSuccess: refresh,
    }),
    update: useMutation<OfficeEntry, ApiError, { entryId: string; input: OfficeEntryInput }>({
      mutationFn: ({ entryId, input }) =>
        orgToolsApi.updateEntry(organizationId, clientId, entryId, input),
      onSuccess: refresh,
    }),
    remove: useMutation<void, ApiError, string>({
      mutationFn: (entryId) => orgToolsApi.deleteEntry(organizationId, clientId, entryId),
      onSuccess: refresh,
    }),
  };
}
