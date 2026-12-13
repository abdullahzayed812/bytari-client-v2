import { useOrganization } from '@/features/organizations';

import type { PaperOrg } from './components/Paper';

/** The receipt header: the organization's name, logo, address and phone. */
export function usePaperOrg(organizationId: string): PaperOrg {
  const org = useOrganization(organizationId).data;
  return {
    name: org?.name ?? '',
    address: org?.details?.address ?? null,
    phone: org?.details?.phone ?? null,
    logoUrl: org?.details?.logoUrl ?? null,
  };
}
