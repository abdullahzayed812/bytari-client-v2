import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { clientAccountKeys } from '@/features/clientAccounts/api';
import type {
  ClinicClient,
  ClinicClientListPage,
  OfficeCustomerType,
  SectionSetting,
  SectionSettingsScope,
} from '@/features/clinicClients/types';
import type { ApiError } from '@/services/api';

import { officeCustomerKeys, officeCustomersApi, type CustomerInput } from './api';

const PAGE_SIZE = 20;

export function useOfficeCustomers(
  organizationId: string,
  p: { archived?: boolean; search?: string; enabled?: boolean },
) {
  const archived = p.archived ?? false;
  const search = p.search?.trim() || undefined;
  const query = useInfiniteQuery<
    ClinicClientListPage,
    ApiError,
    InfiniteData<ClinicClientListPage>,
    ReturnType<typeof officeCustomerKeys.list>,
    number
  >({
    queryKey: officeCustomerKeys.list(organizationId, archived, search),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      officeCustomersApi.list(organizationId, {
        archived,
        search,
        page: pageParam,
        pageSize: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled: Boolean(organizationId) && (p.enabled ?? true),
    staleTime: 15_000,
  });
  const customers = useMemo<ClinicClient[]>(
    () => query.data?.pages.flatMap((x) => x.items) ?? [],
    [query.data],
  );
  return { ...query, customers };
}

export function useOfficeCustomerCounts(organizationId: string, enabled = true) {
  return useQuery<{ active: number; linked: number; archived: number }, ApiError>({
    queryKey: officeCustomerKeys.counts(organizationId),
    queryFn: () => officeCustomersApi.counts(organizationId),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useOfficeCustomer(organizationId: string, clientId: string | undefined) {
  return useQuery<ClinicClient, ApiError>({
    queryKey: officeCustomerKeys.detail(organizationId, clientId ?? 'none'),
    queryFn: () => officeCustomersApi.get(organizationId, clientId as string),
    enabled: Boolean(organizationId && clientId),
  });
}

export function useOfficeCustomerMutations(organizationId: string) {
  const qc = useQueryClient();
  const done = (c?: ClinicClient | null) => {
    if (c) qc.setQueryData(officeCustomerKeys.detail(organizationId, c.id), c);
    void qc.invalidateQueries({ queryKey: officeCustomerKeys.org(organizationId) });
    // Archive / restore change what the account accepts.
    void qc.invalidateQueries({ queryKey: clientAccountKeys.org(organizationId) });
  };
  const create = useMutation<
    ClinicClient,
    ApiError,
    Required<Pick<CustomerInput, 'displayName' | 'customerType'>> & CustomerInput
  >({ mutationFn: (input) => officeCustomersApi.create(organizationId, input), onSuccess: done });
  const update = useMutation<ClinicClient, ApiError, { clientId: string; input: CustomerInput }>({
    mutationFn: ({ clientId, input }) => officeCustomersApi.update(organizationId, clientId, input),
    onSuccess: done,
  });
  const requestLink = useMutation<
    ClinicClient,
    ApiError,
    { userId: string; clientId?: string; customerType?: OfficeCustomerType }
  >({
    mutationFn: (input) => officeCustomersApi.requestLink(organizationId, input),
    onSuccess: done,
  });
  const cancelLink = useMutation<ClinicClient | null, ApiError, string>({
    mutationFn: (clientId) => officeCustomersApi.cancelLink(organizationId, clientId),
    onSuccess: done,
  });
  const archive = useMutation<ClinicClient, ApiError, string>({
    mutationFn: (clientId) => officeCustomersApi.archive(organizationId, clientId),
    onSuccess: done,
  });
  const restore = useMutation<ClinicClient, ApiError, string>({
    mutationFn: (clientId) => officeCustomersApi.restore(organizationId, clientId),
    onSuccess: done,
  });
  /** "تخصيص الأيقونات": one / all / new / all+new customers — refreshes every customer view. */
  const saveSections = useMutation<
    SectionSetting[],
    ApiError,
    { clientId?: string; scope: SectionSettingsScope; sections: SectionSetting[] }
  >({
    mutationFn: (input) => officeCustomersApi.saveSections(organizationId, input),
    onSuccess: () => done(),
  });
  return { create, update, requestLink, cancelLink, archive, restore, saveSections };
}

/** The office's default customer layout (applies to new customers). */
export function useOfficeDefaultSections(organizationId: string, enabled = true) {
  return useQuery<SectionSetting[], ApiError>({
    queryKey: officeCustomerKeys.defaults(organizationId),
    queryFn: () => officeCustomersApi.defaultSections(organizationId),
    enabled: Boolean(organizationId) && enabled,
  });
}
