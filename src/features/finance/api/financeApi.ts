import { apiClient } from '@/services/api';

import type {
  CreateExpenseInput,
  CreatePurchaseInput,
  CreatePurchaseReturnInput,
  Expense,
  ExpenseCategory,
  FinanceAlerts,
  FinanceReport,
  MoneyPage,
  Page,
  Purchase,
  PurchaseReturn,
  PurchaseSummary,
  Supplier,
  SupplierDetail,
  SupplierEntry,
} from '../types';

const org = (organizationId: string) => `/organizations/${organizationId}`;

async function page<T>(url: string, params: Record<string, unknown>): Promise<MoneyPage<T>> {
  const envelope = await apiClient.requestEnvelope<T[]>({ method: 'GET', url, params });
  const meta = (envelope.meta ?? {}) as Partial<Page<T>['meta']> & {
    sum?: string;
    totalDebt?: string;
  };
  return {
    items: envelope.data,
    meta: {
      page: meta.page ?? Number(params.page ?? 1),
      pageSize: meta.pageSize ?? Number(params.pageSize ?? envelope.data.length),
      total: meta.total ?? envelope.data.length,
      totalPages: meta.totalPages ?? 1,
    },
    sum: meta.sum ?? meta.totalDebt ?? '0',
  };
}

const clean = (p: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== false),
  );

/**
 * Suppliers, purchases, expenses, reports and alerts (finance slice B). The
 * server checks `supplier.*` / `purchase.*` / `expense.*` /
 * `finance.report.read` on every call.
 */
export const financeApi = {
  suppliers: (
    organizationId: string,
    p: { search?: string; archived?: boolean; withDebt?: boolean; page: number; pageSize: number },
  ) =>
    page<Supplier>(`${org(organizationId)}/suppliers`, {
      ...clean({ search: p.search, archived: p.archived, withDebt: p.withDebt }),
      page: p.page,
      pageSize: p.pageSize,
    }),
  supplier: (organizationId: string, supplierId: string) =>
    apiClient.get<SupplierDetail>(`${org(organizationId)}/suppliers/${supplierId}`),
  createSupplier: (
    organizationId: string,
    input: { name: string; phone?: string | null; notes?: string | null },
  ) => apiClient.post<Supplier>(`${org(organizationId)}/suppliers`, input),
  updateSupplier: (
    organizationId: string,
    supplierId: string,
    input: { name?: string; phone?: string | null; notes?: string | null; archived?: boolean },
  ) => apiClient.patch<Supplier>(`${org(organizationId)}/suppliers/${supplierId}`, input),
  paySupplier: (
    organizationId: string,
    supplierId: string,
    input: { requestId: string; amount: string; paymentDate: string; note?: string | null },
  ) =>
    apiClient.post<{ entry: SupplierEntry; supplier: Supplier }>(
      `${org(organizationId)}/suppliers/${supplierId}/payments`,
      input,
    ),

  purchases: (
    organizationId: string,
    p: { search?: string; supplierId?: string; page: number; pageSize: number },
  ) =>
    page<PurchaseSummary>(`${org(organizationId)}/purchases`, {
      ...clean({ search: p.search, supplierId: p.supplierId }),
      page: p.page,
      pageSize: p.pageSize,
    }),
  purchase: (organizationId: string, purchaseId: string) =>
    apiClient.get<Purchase>(`${org(organizationId)}/purchases/${purchaseId}`),
  createPurchase: (organizationId: string, input: CreatePurchaseInput) =>
    apiClient.post<Purchase>(`${org(organizationId)}/purchases`, input),
  createPurchaseReturn: (
    organizationId: string,
    purchaseId: string,
    input: CreatePurchaseReturnInput,
  ) =>
    apiClient.post<{ purchase: Purchase; returnId: string }>(
      `${org(organizationId)}/purchases/${purchaseId}/returns`,
      input,
    ),
  purchaseReturns: (
    organizationId: string,
    p: { search?: string; page: number; pageSize: number },
  ) =>
    page<PurchaseReturn>(`${org(organizationId)}/purchase-returns`, {
      ...clean({ search: p.search }),
      page: p.page,
      pageSize: p.pageSize,
    }),

  expenses: (
    organizationId: string,
    p: {
      search?: string;
      category?: ExpenseCategory;
      from?: string;
      to?: string;
      page: number;
      pageSize: number;
    },
  ) =>
    page<Expense>(`${org(organizationId)}/expenses`, {
      ...clean({ search: p.search, category: p.category, from: p.from, to: p.to }),
      page: p.page,
      pageSize: p.pageSize,
    }),
  createExpense: (organizationId: string, input: CreateExpenseInput) =>
    apiClient.post<Expense>(`${org(organizationId)}/expenses`, input),
  deleteExpense: (organizationId: string, expenseId: string) =>
    apiClient.delete<{ id: string; deleted: true }>(`${org(organizationId)}/expenses/${expenseId}`),

  report: (organizationId: string, period: { from?: string; to?: string }) =>
    apiClient.get<FinanceReport>(`${org(organizationId)}/finance/reports`, clean(period)),
  alerts: (organizationId: string) =>
    apiClient.get<FinanceAlerts>(`${org(organizationId)}/finance/alerts`),
  /** "تحديد كمقروء" (`keys`) / "تحديد الكل كمقروء" (none) — returns the refreshed centre. */
  markAlertsRead: (organizationId: string, keys?: string[]) =>
    apiClient.post<FinanceAlerts>(
      `${org(organizationId)}/finance/alerts/read`,
      keys ? { keys } : {},
    ),
};
