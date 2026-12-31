import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { clientAccountKeys } from '@/features/clientAccounts/api/queryKeys';
import { financeKeys } from '@/features/finance/api/queryKeys';
import type { ApiError } from '@/services/api';

import { mySalesApi, salesApi, salesKeys } from './api';
import type {
  ClientItem,
  CreateItemInput,
  CreateReceiptInput,
  CreateReturnInput,
  InventoryItem,
  InventoryItemDetail,
  ItemStatusFilter,
  ItemType,
  Page,
  Receipt,
  ReceiptSummary,
  SaleReturn,
  SellableItem,
  UpdateItemInput,
  ReceiptTheme,
  ViewerItem,
  ViewerReceipt,
} from './types';

const PAGE_SIZE = 20;

function useFlat<T>(data: InfiniteData<Page<T>> | undefined): T[] {
  return useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);
}

function usePaged<T, K extends readonly unknown[]>(
  key: K,
  fetch: (page: number) => Promise<Page<T>>,
  enabled: boolean,
) {
  const query = useInfiniteQuery<Page<T>, ApiError, InfiniteData<Page<T>>, K, number>({
    queryKey: key,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetch(pageParam),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled,
    staleTime: 10_000,
  });
  return { ...query, items: useFlat(query.data) };
}

/** "المواد والمخزون" — active / alerts / archived items, searchable by name or barcode. */
export function useInventoryItems(
  organizationId: string,
  filters: { search?: string; status: ItemStatusFilter; itemType?: ItemType },
  enabled = true,
) {
  const f = { ...filters, search: filters.search?.trim() || undefined };
  return usePaged<InventoryItem, ReturnType<typeof salesKeys.items>>(
    salesKeys.items(organizationId, f),
    (page) => salesApi.items(organizationId, { ...f, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function useInventoryItem(organizationId: string, itemId: string | undefined) {
  return useQuery<InventoryItemDetail, ApiError>({
    queryKey: salesKeys.item(organizationId, itemId ?? 'none'),
    queryFn: () => salesApi.item(organizationId, itemId as string),
    enabled: Boolean(organizationId && itemId),
  });
}

const SELLABLE_PAGE_SIZE = 30;

/**
 * The sale screen's item search (sellable items with their batches, FEFO).
 * Paged: the picker loads the next page as it scrolls, so every sellable item
 * can be reached without searching.
 */
export function useSellableItems(organizationId: string, search: string, enabled = true) {
  const s = search.trim();
  const query = useInfiniteQuery<
    Page<SellableItem>,
    ApiError,
    InfiniteData<Page<SellableItem>>,
    ReturnType<typeof salesKeys.sellable>,
    number
  >({
    queryKey: salesKeys.sellable(organizationId, s),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      salesApi.sellable(organizationId, {
        search: s || undefined,
        page: pageParam,
        pageSize: SELLABLE_PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId) && enabled,
    staleTime: 5_000,
  });
  return { ...query, items: useFlat(query.data) };
}

export function useReceipts(
  organizationId: string,
  filters: { search?: string; clientId?: string; withDebt?: boolean },
  enabled = true,
) {
  const f = { ...filters, search: filters.search?.trim() || undefined };
  return usePaged<ReceiptSummary, ReturnType<typeof salesKeys.receipts>>(
    salesKeys.receipts(organizationId, f),
    (page) => salesApi.receipts(organizationId, { ...f, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function useReceipt(organizationId: string, receiptId: string | undefined) {
  return useQuery<Receipt, ApiError>({
    queryKey: salesKeys.receipt(organizationId, receiptId ?? 'none'),
    queryFn: () => salesApi.receipt(organizationId, receiptId as string),
    enabled: Boolean(organizationId && receiptId),
  });
}

export function useReturns(organizationId: string, search: string, enabled = true) {
  const s = search.trim();
  return usePaged<SaleReturn, ReturnType<typeof salesKeys.returns>>(
    salesKeys.returns(organizationId, s),
    (page) =>
      salesApi.returns(organizationId, { search: s || undefined, page, pageSize: PAGE_SIZE }),
    Boolean(organizationId) && enabled,
  );
}

export function useClientItems(organizationId: string, clientId: string, enabled = true) {
  return usePaged<ClientItem, ReturnType<typeof salesKeys.clientItems>>(
    salesKeys.clientItems(organizationId, clientId),
    (page) => salesApi.clientItems(organizationId, clientId, { page, pageSize: PAGE_SIZE }),
    Boolean(organizationId && clientId) && enabled,
  );
}

/** "المواد" in the client's view — paged material lines, optionally by sale-date range. */
export function useMyItems(relationId: string, range: { from?: string; to?: string }) {
  return usePaged<ViewerItem, ReturnType<typeof salesKeys.mineItems>>(
    salesKeys.mineItems(relationId, range),
    (page) => mySalesApi.items(relationId, { page, pageSize: 50, ...range }),
    Boolean(relationId),
  );
}

export function useMyReceipts(relationId: string, enabled = true) {
  const q = usePaged<ViewerReceipt, ReturnType<typeof salesKeys.mine>>(
    salesKeys.mine(relationId),
    (page) => mySalesApi.receipts(relationId, { page, pageSize: PAGE_SIZE }),
    Boolean(relationId) && enabled,
  );
  const first = q.data?.pages[0] as { paper?: ReceiptTheme | null } | undefined;
  /** The seller's receipt template (slice C) — null on an older server. */
  return { ...q, paper: first?.paper ?? null };
}

/**
 * Writes. A receipt / return carries the form's `requestId` (one per opened
 * form) so a retry replays instead of selling twice. Every success refreshes
 * the org's stock, receipts and — since a sale or return can move a debt —
 * its client accounts.
 */
export function useSalesMutations(organizationId: string) {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: salesKeys.org(organizationId) });
    // Stock and dues decide which alerts are raised (the dashboard badge).
    void qc.invalidateQueries({ queryKey: financeKeys.alerts(organizationId) });
    void qc.invalidateQueries({ queryKey: clientAccountKeys.org(organizationId) });
  };
  const createItem = useMutation<InventoryItemDetail, ApiError, CreateItemInput>({
    mutationFn: (input) => salesApi.createItem(organizationId, input),
    onSuccess: done,
  });
  const updateItem = useMutation<
    InventoryItemDetail,
    ApiError,
    { itemId: string; input: UpdateItemInput }
  >({
    mutationFn: ({ itemId, input }) => salesApi.updateItem(organizationId, itemId, input),
    onSuccess: done,
  });
  const addBatch = useMutation<
    InventoryItemDetail,
    ApiError,
    {
      itemId: string;
      input: { batchNo?: string | null; expiryDate?: string | null; quantity: number };
    }
  >({
    mutationFn: ({ itemId, input }) => salesApi.addBatch(organizationId, itemId, input),
    onSuccess: done,
  });
  const correctStock = useMutation<
    InventoryItemDetail,
    ApiError,
    { itemId: string; batchId: string; input: { quantity: number; reason: string } }
  >({
    mutationFn: ({ itemId, batchId, input }) =>
      salesApi.correctStock(organizationId, itemId, batchId, input),
    onSuccess: done,
  });
  const archive = useMutation<InventoryItemDetail, ApiError, string>({
    mutationFn: (itemId) => salesApi.archive(organizationId, itemId),
    onSuccess: done,
  });
  const restore = useMutation<InventoryItemDetail, ApiError, string>({
    mutationFn: (itemId) => salesApi.restore(organizationId, itemId),
    onSuccess: done,
  });
  const remove = useMutation<void, ApiError, string>({
    mutationFn: (itemId) => salesApi.remove(organizationId, itemId),
    onSuccess: done,
  });
  const createReceipt = useMutation<Receipt, ApiError, CreateReceiptInput>({
    mutationFn: (input) => salesApi.createReceipt(organizationId, input),
    onSuccess: done,
  });
  const reissueReceipt = useMutation<
    Receipt,
    ApiError,
    { receiptId: string; input: CreateReceiptInput & { reason: string } }
  >({
    mutationFn: ({ receiptId, input }) => salesApi.reissueReceipt(organizationId, receiptId, input),
    onSuccess: done,
  });
  const voidReceipt = useMutation<Receipt, ApiError, { receiptId: string; reason: string }>({
    mutationFn: ({ receiptId, reason }) =>
      salesApi.voidReceipt(organizationId, receiptId, { reason }),
    onSuccess: done,
  });
  const createReturn = useMutation<
    Receipt,
    ApiError,
    { receiptId: string; input: CreateReturnInput }
  >({
    mutationFn: ({ receiptId, input }) => salesApi.createReturn(organizationId, receiptId, input),
    onSuccess: done,
  });
  return {
    createItem,
    updateItem,
    addBatch,
    correctStock,
    archive,
    restore,
    remove,
    createReceipt,
    reissueReceipt,
    voidReceipt,
    createReturn,
  };
}
