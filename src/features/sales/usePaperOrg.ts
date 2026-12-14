import { useOrganization } from '@/features/organizations';
import { useReceiptTheme } from '@/features/orgTools/hooks';

import type { PaperOrg } from './components/Paper';
import type { ReceiptTheme } from './types';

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

/**
 * The organization's "إعدادات الوصل" (template, colours, receipt logo) for the
 * paper on screen and in print; null (= the default look) until loaded or
 * when the server is older.
 */
export function usePaperTheme(organizationId: string): ReceiptTheme | null {
  return useReceiptTheme(organizationId).data ?? null;
}
