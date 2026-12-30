import { apiClient } from '@/services/api';
import type { PresignedUpload } from '@/services/files/types';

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
  ReceiptTheme,
  SaleReturn,
  SellableItem,
  UpdateItemInput,
  ViewerItem,
  ViewerReceipt,
} from '../types';

const inv = (organizationId: string) => `/organizations/${organizationId}/inventory/items`;
const sales = (organizationId: string) => `/organizations/${organizationId}/sales`;

async function page<T>(url: string, params: Record<string, unknown>): Promise<Page<T>> {
  const envelope = await apiClient.requestEnvelope<T[]>({ method: 'GET', url, params });
  const meta = (envelope.meta ?? {}) as Partial<Page<T>['meta']>;
  return {
    items: envelope.data,
    meta: {
      page: meta.page ?? Number(params.page ?? 1),
      pageSize: meta.pageSize ?? Number(params.pageSize ?? envelope.data.length),
      total: meta.total ?? envelope.data.length,
      totalPages: meta.totalPages ?? 1,
    },
  };
}

/**
 * The organization's private stock + receipts + returns. The acting user and
 * organization come from the session + URL; the server checks
 * `inventory.*` / `sale.*` on every call.
 */
export const salesApi = {
  items: (
    organizationId: string,
    p: {
      search?: string;
      status: ItemStatusFilter;
      itemType?: ItemType;
      page: number;
      pageSize: number;
    },
  ) =>
    page<InventoryItem>(inv(organizationId), {
      search: p.search || undefined,
      status: p.status,
      itemType: p.itemType || undefined,
      page: p.page,
      pageSize: p.pageSize,
    }),
  item: (organizationId: string, itemId: string) =>
    apiClient.get<InventoryItemDetail>(`${inv(organizationId)}/${itemId}`),
  createItem: (organizationId: string, input: CreateItemInput) =>
    apiClient.post<InventoryItemDetail>(inv(organizationId), input),
  updateItem: (organizationId: string, itemId: string, input: UpdateItemInput) =>
    apiClient.patch<InventoryItemDetail>(`${inv(organizationId)}/${itemId}`, input),
  addBatch: (
    organizationId: string,
    itemId: string,
    input: { batchNo?: string | null; expiryDate?: string | null; quantity: number },
  ) => apiClient.post<InventoryItemDetail>(`${inv(organizationId)}/${itemId}/batches`, input),
  correctStock: (
    organizationId: string,
    itemId: string,
    batchId: string,
    input: { quantity: number; reason: string },
  ) =>
    apiClient.patch<InventoryItemDetail>(
      `${inv(organizationId)}/${itemId}/batches/${batchId}`,
      input,
    ),
  archive: (organizationId: string, itemId: string) =>
    apiClient.post<InventoryItemDetail>(`${inv(organizationId)}/${itemId}/archive`),
  restore: (organizationId: string, itemId: string) =>
    apiClient.post<InventoryItemDetail>(`${inv(organizationId)}/${itemId}/restore`),
  remove: (organizationId: string, itemId: string) =>
    apiClient.delete<void>(`${inv(organizationId)}/${itemId}`),
  imageUpload: (
    organizationId: string,
    input: { filename: string; mimeType: string; size: number },
  ) => apiClient.post<PresignedUpload>(`${inv(organizationId)}/image-upload`, input),

  sellable: (organizationId: string, p: { search?: string; page: number; pageSize: number }) =>
    page<SellableItem>(`${sales(organizationId)}/sellable-items`, {
      search: p.search || undefined,
      page: p.page,
      pageSize: p.pageSize,
    }),
  receipts: (
    organizationId: string,
    p: { search?: string; clientId?: string; withDebt?: boolean; page: number; pageSize: number },
  ) =>
    page<ReceiptSummary>(`${sales(organizationId)}/receipts`, {
      search: p.search || undefined,
      clientId: p.clientId || undefined,
      withDebt: p.withDebt ? 'true' : undefined,
      page: p.page,
      pageSize: p.pageSize,
    }),
  receipt: (organizationId: string, receiptId: string) =>
    apiClient.get<Receipt>(`${sales(organizationId)}/receipts/${receiptId}`),
  createReceipt: (organizationId: string, input: CreateReceiptInput) =>
    apiClient.post<Receipt>(`${sales(organizationId)}/receipts`, input),
  /** "تعديل الوصل": void + a corrected receipt (returns the corrected one). */
  reissueReceipt: (
    organizationId: string,
    receiptId: string,
    input: CreateReceiptInput & { reason: string },
  ) => apiClient.post<Receipt>(`${sales(organizationId)}/receipts/${receiptId}/reissue`, input),
  /** "حذف الوصل": void (the receipt stays, marked). */
  voidReceipt: (organizationId: string, receiptId: string, input: { reason: string }) =>
    apiClient.post<Receipt>(`${sales(organizationId)}/receipts/${receiptId}/void`, input),
  createReturn: (organizationId: string, receiptId: string, input: CreateReturnInput) =>
    apiClient.post<Receipt>(`${sales(organizationId)}/receipts/${receiptId}/returns`, input),
  returns: (organizationId: string, p: { search?: string; page: number; pageSize: number }) =>
    page<SaleReturn>(`${sales(organizationId)}/returns`, {
      search: p.search || undefined,
      page: p.page,
      pageSize: p.pageSize,
    }),
  clientItems: (organizationId: string, clientId: string, p: { page: number; pageSize: number }) =>
    page<ClientItem>(`${sales(organizationId)}/clients/${clientId}/items`, p),
};

/** The client's own receipts in one relationship ("الوصولات"). */
export const mySalesApi = {
  /** "المواد" — the client's material lines in this relationship, newest first. */
  items: (relationId: string, p: { page: number; pageSize: number; from?: string; to?: string }) =>
    page<ViewerItem>(`/me/client-sales/${relationId}/items`, {
      page: p.page,
      pageSize: p.pageSize,
      from: p.from || undefined,
      to: p.to || undefined,
    }),
  /** `paper` = the seller's receipt template (slice C), sent with every page. */
  receipts: async (
    relationId: string,
    p: { page: number; pageSize: number },
  ): Promise<Page<ViewerReceipt> & { paper: ReceiptTheme | null }> => {
    const url = `/me/client-sales/${relationId}/receipts`;
    const envelope = await apiClient.requestEnvelope<ViewerReceipt[]>({
      method: 'GET',
      url,
      params: p,
    });
    const meta = (envelope.meta ?? {}) as Partial<Page<ViewerReceipt>['meta']> & {
      paper?: ReceiptTheme;
    };
    return {
      items: envelope.data,
      meta: {
        page: meta.page ?? p.page,
        pageSize: meta.pageSize ?? p.pageSize,
        total: meta.total ?? envelope.data.length,
        totalPages: meta.totalPages ?? 1,
      },
      paper: meta.paper ?? null,
    };
  },
};
