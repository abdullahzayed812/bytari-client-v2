import { apiClient } from '@/services/api';
import type { PresignedUpload } from '@/services/files/types';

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

const org = (organizationId: string) => `/organizations/${organizationId}`;

async function page<T, X extends object = object>(
  url: string,
  params: Record<string, unknown>,
): Promise<Page<T> & { extra: X }> {
  const envelope = await apiClient.requestEnvelope<T[]>({ method: 'GET', url, params });
  const meta = (envelope.meta ?? {}) as Partial<Page<T>['meta']> & X;
  return {
    items: envelope.data,
    meta: {
      page: meta.page ?? Number(params.page ?? 1),
      pageSize: meta.pageSize ?? Number(params.pageSize ?? envelope.data.length),
      total: meta.total ?? envelope.data.length,
      totalPages: meta.totalPages ?? 1,
    },
    extra: meta,
  };
}

/**
 * Slice C org tools. The server checks every call: `inventory.item.read`
 * (dose calculator, clinics only), `receipt.settings.manage`,
 * `org.activity.read`, `office.customer.*` and the journal's per-kind reads.
 */
export const orgToolsApi = {
  // --- dose calculator ---------------------------------------------------
  calculations: (organizationId: string, p: { page: number; pageSize: number }) =>
    page<DoseCalculation>(`${org(organizationId)}/dose-calculations`, p),
  saveCalculation: (organizationId: string, input: SaveDoseInput) =>
    apiClient.post<DoseCalculation>(`${org(organizationId)}/dose-calculations`, input),

  // --- receipt settings ----------------------------------------------------
  receiptSettings: (organizationId: string) =>
    apiClient.get<ReceiptTheme>(`${org(organizationId)}/receipt-settings`),
  saveReceiptSettings: (organizationId: string, input: ReceiptSettingsInput) =>
    apiClient.put<ReceiptTheme>(`${org(organizationId)}/receipt-settings`, input),
  logoUpload: (
    organizationId: string,
    input: { filename: string; mimeType: string; size: number },
  ) =>
    apiClient.post<PresignedUpload>(
      `${org(organizationId)}/receipt-settings/logo-upload-url`,
      input,
    ),

  // --- activity log --------------------------------------------------------------
  activity: (organizationId: string, p: { actorUserId?: string; page: number; pageSize: number }) =>
    page<Activity, { actors?: ActivityActor[] }>(`${org(organizationId)}/activity`, {
      ...(p.actorUserId ? { actorUserId: p.actorUserId } : {}),
      page: p.page,
      pageSize: p.pageSize,
    }),

  // --- journal ------------------------------------------------------------------
  journal: (organizationId: string, p: { kind?: JournalKind; page: number; pageSize: number }) =>
    page<JournalEntry, { kinds?: JournalKind[] }>(`${org(organizationId)}/finance/journal`, {
      ...(p.kind ? { kind: p.kind } : {}),
      page: p.page,
      pageSize: p.pageSize,
    }),

  // --- office customer dates / notes ----------------------------------------------
  entries: (organizationId: string, clientId: string, kind: OfficeEntryKind) =>
    apiClient.get<OfficeEntry[]>(`${org(organizationId)}/office-customers/${clientId}/entries`, {
      kind,
    }),
  createEntry: (
    organizationId: string,
    clientId: string,
    input: OfficeEntryInput & { kind: OfficeEntryKind; quick: boolean },
  ) =>
    apiClient.post<OfficeEntry>(
      `${org(organizationId)}/office-customers/${clientId}/entries`,
      input,
    ),
  updateEntry: (
    organizationId: string,
    clientId: string,
    entryId: string,
    input: OfficeEntryInput,
  ) =>
    apiClient.patch<OfficeEntry>(
      `${org(organizationId)}/office-customers/${clientId}/entries/${entryId}`,
      input,
    ),
  deleteEntry: (organizationId: string, clientId: string, entryId: string) =>
    apiClient.delete<void>(
      `${org(organizationId)}/office-customers/${clientId}/entries/${entryId}`,
    ),
  upcomingDates: (organizationId: string) =>
    apiClient.get<OfficeEntry[]>(`${org(organizationId)}/office-dates`),
};

export const orgToolsKeys = {
  all: ['orgTools'] as const,
  org: (organizationId: string) => [...orgToolsKeys.all, organizationId] as const,
  calculations: (organizationId: string) =>
    [...orgToolsKeys.org(organizationId), 'dose-calculations'] as const,
  receiptSettings: (organizationId: string) =>
    [...orgToolsKeys.org(organizationId), 'receipt-settings'] as const,
  activity: (organizationId: string, actorUserId: string) =>
    [...orgToolsKeys.org(organizationId), 'activity', actorUserId] as const,
  journal: (organizationId: string, kind: string) =>
    [...orgToolsKeys.org(organizationId), 'journal', kind] as const,
  entries: (organizationId: string, clientId: string, kind: OfficeEntryKind) =>
    [...orgToolsKeys.org(organizationId), 'entries', clientId, kind] as const,
  upcomingDates: (organizationId: string) =>
    [...orgToolsKeys.org(organizationId), 'office-dates'] as const,
};
