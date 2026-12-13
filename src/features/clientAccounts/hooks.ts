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

import { clientAccountKeys, clientAccountsApi, myClientAccountsApi } from './api';
import type {
  AccountEntry,
  AdjustmentInput,
  ChargeInput,
  EntryFilters,
  DebtSummary,
  Debtor,
  OrgAccount,
  Page,
  PaymentInput,
  ReverseInput,
  Statement,
  ViewerAccount,
  ViewerEntry,
} from './types';

const PAGE_SIZE = 20;

function useFlat<T>(data: InfiniteData<Page<T>> | undefined): T[] {
  return useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);
}

/** "الديون" page — accounts with an outstanding balance, largest first. */
export function useDebtors(
  organizationId: string,
  search?: string,
  enabled = true,
  overdue = false,
) {
  const s = search?.trim() || undefined;
  const query = useInfiniteQuery<
    Page<Debtor>,
    ApiError,
    InfiniteData<Page<Debtor>>,
    ReturnType<typeof clientAccountKeys.debtors>,
    number
  >({
    queryKey: clientAccountKeys.debtors(organizationId, s, overdue),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      clientAccountsApi.debtors(organizationId, {
        search: s,
        overdue,
        page: pageParam,
        pageSize: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId) && enabled,
    staleTime: 15_000,
  });
  return { ...query, debtors: useFlat(query.data) };
}

export function useDebtSummary(organizationId: string, enabled = true) {
  return useQuery<DebtSummary, ApiError>({
    queryKey: clientAccountKeys.summary(organizationId),
    queryFn: () => clientAccountsApi.summary(organizationId),
    enabled: Boolean(organizationId) && enabled,
    staleTime: 15_000,
  });
}

export function useOrgAccount(organizationId: string, clientId: string | undefined) {
  return useQuery<OrgAccount, ApiError>({
    queryKey: clientAccountKeys.account(organizationId, clientId ?? 'none'),
    queryFn: () => clientAccountsApi.account(organizationId, clientId as string),
    enabled: Boolean(organizationId && clientId),
  });
}

/** Full ledger of one account (newest first), including reversals; filterable. */
export function useAccountEntries(
  organizationId: string,
  clientId: string,
  enabled = true,
  filters: EntryFilters = {},
) {
  const query = useInfiniteQuery<
    Page<AccountEntry>,
    ApiError,
    InfiniteData<Page<AccountEntry>>,
    ReturnType<typeof clientAccountKeys.entries>,
    number
  >({
    queryKey: clientAccountKeys.entries(organizationId, clientId, filters),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      clientAccountsApi.entries(organizationId, clientId, {
        page: pageParam,
        pageSize: PAGE_SIZE,
        ...filters,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId && clientId) && enabled,
  });
  return { ...query, entries: useFlat(query.data) };
}

export function useOrgStatement(
  organizationId: string,
  clientId: string,
  period: { from?: string; to?: string },
) {
  return useQuery<Statement, ApiError>({
    queryKey: clientAccountKeys.statement(organizationId, clientId, period.from, period.to),
    queryFn: () => clientAccountsApi.statement(organizationId, clientId, period),
    enabled: Boolean(organizationId && clientId),
  });
}

/**
 * Postings. Each mutation carries the caller's `requestId` (made once per
 * opened form), so a retry after a timeout replays the same entry instead of
 * posting twice. Every success refreshes the org's whole ledger cache.
 */
export function useAccountMutations(organizationId: string) {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: clientAccountKeys.org(organizationId) });
    void qc.invalidateQueries({ queryKey: clinicDashboardKeys.summary(organizationId) });
  };
  const charge = useMutation<AccountEntry, ApiError, { clientId: string; input: ChargeInput }>({
    mutationFn: ({ clientId, input }) => clientAccountsApi.charge(organizationId, clientId, input),
    onSuccess: done,
  });
  const pay = useMutation<AccountEntry, ApiError, { clientId: string; input: PaymentInput }>({
    mutationFn: ({ clientId, input }) => clientAccountsApi.pay(organizationId, clientId, input),
    onSuccess: done,
  });
  const adjust = useMutation<AccountEntry, ApiError, { clientId: string; input: AdjustmentInput }>({
    mutationFn: ({ clientId, input }) => clientAccountsApi.adjust(organizationId, clientId, input),
    onSuccess: done,
  });
  const reverse = useMutation<
    AccountEntry,
    ApiError,
    { clientId: string; entryId: string; input: ReverseInput }
  >({
    mutationFn: ({ clientId, entryId, input }) =>
      clientAccountsApi.reverse(organizationId, clientId, entryId, input),
    onSuccess: done,
  });
  return { charge, pay, adjust, reverse };
}

// --- the client's own view ------------------------------------------------

export function useMyAccount(relationId: string | undefined, enabled = true) {
  return useQuery<ViewerAccount, ApiError>({
    queryKey: clientAccountKeys.mine(relationId ?? 'none'),
    queryFn: () => myClientAccountsApi.account(relationId as string),
    enabled: Boolean(relationId) && enabled,
    // A hidden / unshared section is a 404 — not worth retrying.
    retry: (count, error) => error.status !== 404 && count < 2,
  });
}

export function useMyPayments(relationId: string, enabled = true) {
  const query = useInfiniteQuery<
    Page<ViewerEntry>,
    ApiError,
    InfiniteData<Page<ViewerEntry>>,
    ReturnType<typeof clientAccountKeys.minePayments>,
    number
  >({
    queryKey: clientAccountKeys.minePayments(relationId),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      myClientAccountsApi.payments(relationId, { page: pageParam, pageSize: PAGE_SIZE }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(relationId) && enabled,
    retry: (count, error) => error.status !== 404 && count < 2,
  });
  return { ...query, payments: useFlat(query.data) };
}

export function useMyStatement(relationId: string, period: { from?: string; to?: string }) {
  return useQuery<Statement, ApiError>({
    queryKey: clientAccountKeys.mineStatement(relationId, period.from, period.to),
    queryFn: () => myClientAccountsApi.statement(relationId, period),
    enabled: Boolean(relationId),
    retry: (count, error) => error.status !== 404 && count < 2,
  });
}

/** Opening the debt section clears its unread badge. */
export function useMarkMyAccountRead(relationId: string) {
  const qc = useQueryClient();
  return useMutation<{ ok: true }, ApiError, void>({
    mutationFn: () => myClientAccountsApi.markRead(relationId),
    onSuccess: () => {
      qc.setQueryData<ViewerAccount>(clientAccountKeys.mine(relationId), (prev) =>
        prev ? { ...prev, unread: 0 } : prev,
      );
    },
  });
}
