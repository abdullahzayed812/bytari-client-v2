import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';

import { clientAccountKeys } from '@/features/clientAccounts/api/queryKeys';
import { salesKeys } from '@/features/sales/api/queryKeys';
import type { ApiError } from '@/services/api';

import { financeApi, financeKeys } from './api';
import type {
  CreateExpenseInput,
  CreatePurchaseInput,
  CreatePurchaseReturnInput,
  Expense,
  ExpenseCategory,
  FinanceAlerts,
  FinanceReport,
  MoneyPage,
  Purchase,
  PurchaseReturn,
  PurchaseSummary,
  Supplier,
  SupplierDetail,
  SupplierEntry,
} from './types';

const PAGE_SIZE = 20;

function usePaged<T, K extends readonly unknown[]>(
  key: K,
  fetch: (page: number) => Promise<MoneyPage<T>>,
  enabled: boolean,
) {
  const query = useInfiniteQuery<MoneyPage<T>, ApiError, InfiniteData<MoneyPage<T>>, K, number>({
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
  return { ...query, items, sum: first?.sum ?? '0', total: first?.meta.total ?? 0 };
}

/** "الموردون" — active or archived, searchable by name / phone; `sum` = total owed. */
export function useSuppliers(
  organizationId: string,
  filters: { search?: string; archived?: boolean; withDebt?: boolean },
  enabled = true,
) {
  const f = { ...filters, search: filters.search?.trim() || undefined };
  return usePaged<Supplier, ReturnType<typeof financeKeys.suppliers>>(
    financeKeys.suppliers(organizationId, f),
    (page) => financeApi.suppliers(organizationId, { ...f, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function useSupplier(organizationId: string, supplierId: string | undefined) {
  return useQuery<SupplierDetail, ApiError>({
    queryKey: financeKeys.supplier(organizationId, supplierId ?? 'none'),
    queryFn: () => financeApi.supplier(organizationId, supplierId as string),
    enabled: Boolean(organizationId && supplierId),
  });
}

/** "المشتريات" — `sum` = "إجمالي المشتريات المسجلة" for the filter. */
export function usePurchases(
  organizationId: string,
  filters: { search?: string; supplierId?: string },
  enabled = true,
) {
  const f = { ...filters, search: filters.search?.trim() || undefined };
  return usePaged<PurchaseSummary, ReturnType<typeof financeKeys.purchases>>(
    financeKeys.purchases(organizationId, f),
    (page) => financeApi.purchases(organizationId, { ...f, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function usePurchase(organizationId: string, purchaseId: string | undefined) {
  return useQuery<Purchase, ApiError>({
    queryKey: financeKeys.purchase(organizationId, purchaseId ?? 'none'),
    queryFn: () => financeApi.purchase(organizationId, purchaseId as string),
    enabled: Boolean(organizationId && purchaseId),
  });
}

export function usePurchaseReturns(organizationId: string, search: string, enabled = true) {
  const s = search.trim();
  return usePaged<PurchaseReturn, ReturnType<typeof financeKeys.purchaseReturns>>(
    financeKeys.purchaseReturns(organizationId, s),
    (page) =>
      financeApi.purchaseReturns(organizationId, {
        search: s || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    Boolean(organizationId) && enabled,
  );
}

/** "المصاريف" — `sum` = "إجمالي المصاريف" for the filter. */
export function useExpenses(
  organizationId: string,
  filters: { search?: string; category?: ExpenseCategory },
  enabled = true,
) {
  const f = { ...filters, search: filters.search?.trim() || undefined };
  return usePaged<Expense, ReturnType<typeof financeKeys.expenses>>(
    financeKeys.expenses(organizationId, f),
    (page) => financeApi.expenses(organizationId, { ...f, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function useFinanceReport(
  organizationId: string,
  period: { from?: string; to?: string },
  enabled = true,
) {
  return useQuery<FinanceReport, ApiError>({
    queryKey: financeKeys.report(organizationId, period),
    queryFn: () => financeApi.report(organizationId, period),
    enabled: Boolean(organizationId) && enabled,
  });
}

/** "التنبيهات" — computed on request (a local alert centre, not scheduled pushes). */
export function useFinanceAlerts(organizationId: string, enabled = true) {
  return useQuery<FinanceAlerts, ApiError>({
    queryKey: financeKeys.alerts(organizationId),
    queryFn: () => financeApi.alerts(organizationId),
    enabled: Boolean(organizationId) && enabled,
    staleTime: 15_000,
  });
}

/**
 * Writes. Purchases, returns, payments and expenses carry the form's
 * `requestId` so a retry replays instead of posting twice. Every success
 * refreshes the finance lists and the org's stock (a purchase moves stock and
 * the item cost; the report reads both).
 */
export function useFinanceMutations(organizationId: string) {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: financeKeys.org(organizationId) });
    void qc.invalidateQueries({ queryKey: salesKeys.org(organizationId) });
    void qc.invalidateQueries({ queryKey: clientAccountKeys.org(organizationId) });
  };
  const createSupplier = useMutation<
    Supplier,
    ApiError,
    { name: string; phone?: string | null; notes?: string | null }
  >({
    mutationFn: (input) => financeApi.createSupplier(organizationId, input),
    onSuccess: done,
  });
  const updateSupplier = useMutation<
    Supplier,
    ApiError,
    {
      supplierId: string;
      input: { name?: string; phone?: string | null; notes?: string | null; archived?: boolean };
    }
  >({
    mutationFn: ({ supplierId, input }) =>
      financeApi.updateSupplier(organizationId, supplierId, input),
    onSuccess: done,
  });
  const paySupplier = useMutation<
    { entry: SupplierEntry; supplier: Supplier },
    ApiError,
    {
      supplierId: string;
      input: { requestId: string; amount: string; paymentDate: string; note?: string | null };
    }
  >({
    mutationFn: ({ supplierId, input }) =>
      financeApi.paySupplier(organizationId, supplierId, input),
    onSuccess: done,
  });
  const createPurchase = useMutation<Purchase, ApiError, CreatePurchaseInput>({
    mutationFn: (input) => financeApi.createPurchase(organizationId, input),
    onSuccess: done,
  });
  const createPurchaseReturn = useMutation<
    { purchase: Purchase; returnId: string },
    ApiError,
    { purchaseId: string; input: CreatePurchaseReturnInput }
  >({
    mutationFn: ({ purchaseId, input }) =>
      financeApi.createPurchaseReturn(organizationId, purchaseId, input),
    onSuccess: done,
  });
  const createExpense = useMutation<Expense, ApiError, CreateExpenseInput>({
    mutationFn: (input) => financeApi.createExpense(organizationId, input),
    onSuccess: done,
  });
  const deleteExpense = useMutation<{ id: string; deleted: true }, ApiError, string>({
    mutationFn: (expenseId) => financeApi.deleteExpense(organizationId, expenseId),
    onSuccess: done,
  });
  return {
    createSupplier,
    updateSupplier,
    paySupplier,
    createPurchase,
    createPurchaseReturn,
    createExpense,
    deleteExpense,
  };
}

/** The caller's UNREAD alerts (all of them on an older server). */
export const unreadAlerts = (data?: FinanceAlerts): number => data?.unread ?? data?.total ?? 0;

const markReadKey = (organizationId: string) => ['finance', 'alerts-read', organizationId] as const;

/**
 * The dashboard "التنبيهات" badge (same query as the alerts strip). The
 * dashboard stays mounted under the pages opened from it, so the count is read
 * again when it regains focus or the app returns to the foreground — except
 * while a read mark is being saved: its own answer brings the fresh count.
 */
export function useFinanceAlertsTotal(organizationId: string, enabled: boolean): number {
  const qc = useQueryClient();
  const refresh = useCallback(() => {
    if (!enabled || qc.isMutating({ mutationKey: markReadKey(organizationId) }) > 0) return;
    void qc.invalidateQueries({ queryKey: financeKeys.alerts(organizationId) });
  }, [qc, organizationId, enabled]);
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) refresh();
      focusedOnce.current = true;
    }, [refresh]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  return unreadAlerts(useFinanceAlerts(organizationId, enabled).data);
}

const ALERT_GROUPS = ['stock', 'clientDues', 'supplierDues', 'dates'] as const;

/** `data` with these alert keys (all when `keys` is null) shown as read. */
function withRead(data: FinanceAlerts, keys: Set<string> | null): FinanceAlerts {
  const next: FinanceAlerts = { ...data };
  let unread = 0;
  for (const g of ALERT_GROUPS) {
    const list = data[g];
    if (!list) continue;
    next[g] = list.map((a) =>
      a.key && (keys === null || keys.has(a.key)) ? { ...a, read: true } : a,
    );
    unread += next[g]!.filter((a) => !a.read).length;
  }
  next.unread = unread;
  return next;
}

/**
 * "تحديد كمقروء" / "تحديد الكل كمقروء": the list and the dashboard badge
 * update at once (optimistic), then take the server's answer; a failure
 * restores the previous state. Marks are saved one at a time (`scope`) and only
 * the last answer is taken, so quick taps never bring an older count back.
 */
export function useMarkAlertsRead(organizationId: string) {
  const qc = useQueryClient();
  const key = financeKeys.alerts(organizationId);
  const mutationKey = markReadKey(organizationId);
  const isLast = () => qc.isMutating({ mutationKey }) <= 1;
  return useMutation<FinanceAlerts, ApiError, string[] | undefined, { prev?: FinanceAlerts }>({
    mutationKey,
    scope: { id: mutationKey.join(':') },
    mutationFn: (keys) => financeApi.markAlertsRead(organizationId, keys),
    onMutate: async (keys) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<FinanceAlerts>(key);
      if (prev) qc.setQueryData(key, withRead(prev, keys ? new Set(keys) : null));
      return { prev };
    },
    onError: (_e, _keys, ctx) => {
      if (!isLast()) return;
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      void qc.invalidateQueries({ queryKey: key });
    },
    onSuccess: (fresh) => {
      if (isLast()) qc.setQueryData(key, fresh);
    },
  });
}
