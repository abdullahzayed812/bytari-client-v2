import type {
  AccountLookupResult,
  ClinicClient,
  ClinicClientListPage,
  OfficeCustomerType,
  SectionSetting,
  SectionSettingsScope,
} from '@/features/clinicClients/types';
import { apiClient } from '@/services/api';

const base = (organizationId: string) => `/organizations/${organizationId}/office-customers`;

export interface CustomerInput {
  displayName?: string;
  customerType?: OfficeCustomerType;
  phone?: string | null;
  address?: string | null;
  clinicNote?: string | null;
  /** The office confirmed a second person shares a phone already on file. */
  allowDuplicatePhone?: boolean;
}

/** V47 "الزبائن" — VETERINARY_OFFICE-only routes, `office.customer.*` checked server-side. */
export const officeCustomersApi = {
  async list(
    organizationId: string,
    p: { archived?: boolean; search?: string; page: number; pageSize: number },
  ): Promise<ClinicClientListPage> {
    const envelope = await apiClient.requestEnvelope<ClinicClient[]>({
      method: 'GET',
      url: base(organizationId),
      params: {
        archived: p.archived ? 'true' : undefined,
        search: p.search || undefined,
        page: p.page,
        pageSize: p.pageSize,
      },
    });
    const meta = (envelope.meta ?? {}) as Partial<ClinicClientListPage['meta']>;
    return {
      items: envelope.data,
      meta: {
        page: meta.page ?? p.page,
        pageSize: meta.pageSize ?? p.pageSize,
        total: meta.total ?? envelope.data.length,
        totalPages: meta.totalPages ?? 1,
      },
    };
  },
  counts: (organizationId: string) =>
    apiClient.get<{ active: number; linked: number; archived: number }>(
      `${base(organizationId)}/counts`,
    ),
  get: (organizationId: string, clientId: string) =>
    apiClient.get<ClinicClient>(`${base(organizationId)}/${clientId}`),
  create: (
    organizationId: string,
    input: Required<Pick<CustomerInput, 'displayName' | 'customerType'>> & CustomerInput,
  ) => apiClient.post<ClinicClient>(base(organizationId), input),
  update: (organizationId: string, clientId: string, input: CustomerInput) =>
    apiClient.patch<ClinicClient>(`${base(organizationId)}/${clientId}`, input),
  lookupAccount: (organizationId: string, query: string) =>
    apiClient.post<AccountLookupResult>(`${base(organizationId)}/account-lookup`, { query }),
  /**
   * Links an app account — to an existing file (`clientId`), or as a NEW
   * registered customer of `customerType`. Immediate: no customer approval.
   */
  requestLink: (
    organizationId: string,
    input: { userId: string; clientId?: string; customerType?: OfficeCustomerType },
  ) => apiClient.post<ClinicClient>(`${base(organizationId)}/links`, input),
  cancelLink: (organizationId: string, clientId: string) =>
    apiClient.post<ClinicClient | null>(`${base(organizationId)}/${clientId}/cancel-link`),
  archive: (organizationId: string, clientId: string) =>
    apiClient.post<ClinicClient>(`${base(organizationId)}/${clientId}/archive`),
  restore: (organizationId: string, clientId: string) =>
    apiClient.post<ClinicClient>(`${base(organizationId)}/${clientId}/restore`),
  /** "تخصيص الأيقونات" — the office's default customer layout. */
  defaultSections: (organizationId: string) =>
    apiClient.get<SectionSetting[]>(`${base(organizationId)}/section-defaults`),
  /** Saves a customer layout (kind CUSTOMER is fixed by the route). */
  saveSections: (
    organizationId: string,
    input: { clientId?: string; scope: SectionSettingsScope; sections: SectionSetting[] },
  ) => apiClient.put<SectionSetting[]>(`${base(organizationId)}/sections`, input),
};

export const officeCustomerKeys = {
  all: ['office-customers'] as const,
  org: (organizationId: string) => [...officeCustomerKeys.all, organizationId] as const,
  list: (organizationId: string, archived: boolean, search?: string) =>
    [...officeCustomerKeys.org(organizationId), 'list', archived, search ?? ''] as const,
  counts: (organizationId: string) =>
    [...officeCustomerKeys.org(organizationId), 'counts'] as const,
  detail: (organizationId: string, clientId: string) =>
    [...officeCustomerKeys.org(organizationId), 'detail', clientId] as const,
  defaults: (organizationId: string) =>
    [...officeCustomerKeys.org(organizationId), 'section-defaults'] as const,
};
