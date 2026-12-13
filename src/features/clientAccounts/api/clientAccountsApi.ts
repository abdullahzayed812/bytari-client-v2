import { apiClient } from '@/services/api';

import type {
  AccountEntry,
  AdjustmentInput,
  EntryFilters,
  ChargeInput,
  DebtSummary,
  Debtor,
  OrgAccount,
  Page,
  PaymentInput,
  ReverseInput,
  Statement,
  ViewerAccount,
  ViewerEntry,
} from '../types';

const base = (organizationId: string) => `/organizations/${organizationId}/client-accounts`;
const mine = (relationId: string) => `/me/client-accounts/${relationId}`;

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
 * Organization side (clinic or veterinary office). The acting user and the
 * organization come from the session + URL — never from a request body; the
 * server checks `client.account.*` on every call.
 */
export const clientAccountsApi = {
  debtors: (
    organizationId: string,
    p: { search?: string; overdue?: boolean; page: number; pageSize: number },
  ) =>
    page<Debtor>(base(organizationId), {
      search: p.search || undefined,
      overdue: p.overdue ? 'true' : undefined,
      page: p.page,
      pageSize: p.pageSize,
    }),
  summary: (organizationId: string) =>
    apiClient.get<DebtSummary>(`${base(organizationId)}/summary`),
  account: (organizationId: string, clientId: string) =>
    apiClient.get<OrgAccount>(`${base(organizationId)}/${clientId}`),
  entries: (
    organizationId: string,
    clientId: string,
    p: { page: number; pageSize: number } & EntryFilters,
  ) =>
    page<AccountEntry>(`${base(organizationId)}/${clientId}/entries`, {
      page: p.page,
      pageSize: p.pageSize,
      type: p.type || undefined,
      from: p.from || undefined,
      to: p.to || undefined,
      search: p.search || undefined,
      overdue: p.overdue ? 'true' : undefined,
    }),
  statement: (organizationId: string, clientId: string, p: { from?: string; to?: string }) =>
    apiClient.get<Statement>(`${base(organizationId)}/${clientId}/statement`, {
      from: p.from || undefined,
      to: p.to || undefined,
    }),
  charge: (organizationId: string, clientId: string, input: ChargeInput) =>
    apiClient.post<AccountEntry>(`${base(organizationId)}/${clientId}/charges`, input),
  pay: (organizationId: string, clientId: string, input: PaymentInput) =>
    apiClient.post<AccountEntry>(`${base(organizationId)}/${clientId}/payments`, input),
  adjust: (organizationId: string, clientId: string, input: AdjustmentInput) =>
    apiClient.post<AccountEntry>(`${base(organizationId)}/${clientId}/adjustments`, input),
  reverse: (organizationId: string, clientId: string, entryId: string, input: ReverseInput) =>
    apiClient.post<AccountEntry>(
      `${base(organizationId)}/${clientId}/entries/${entryId}/reverse`,
      input,
    ),
};

/** The client's own view — only relationships they are LINKED to, only shared sections. */
export const myClientAccountsApi = {
  account: (relationId: string) => apiClient.get<ViewerAccount>(mine(relationId)),
  payments: (relationId: string, p: { page: number; pageSize: number }) =>
    page<ViewerEntry>(`${mine(relationId)}/payments`, p),
  statement: (relationId: string, p: { from?: string; to?: string }) =>
    apiClient.get<Statement>(`${mine(relationId)}/statement`, {
      from: p.from || undefined,
      to: p.to || undefined,
    }),
  markRead: (relationId: string) => apiClient.post<{ ok: true }>(`${mine(relationId)}/read`, {}),
};
