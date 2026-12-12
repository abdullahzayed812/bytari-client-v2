import { orgCapabilities, useOrganization } from '@/features/organizations';
import { useCapabilities } from '@/hooks';

/**
 * What the caller may do with this organization's client accounts. UI only —
 * the server re-checks `client.account.*` on every request.
 */
export function useAccountCaps(organizationId: string) {
  const { isAdmin } = useCapabilities();
  const org = useOrganization(organizationId);
  const caps = orgCapabilities(org.data?.myRole, isAdmin, org.data?.myPermissions);
  return {
    org,
    ready: Boolean(org.data),
    canView: Boolean(org.data) && caps.canViewClientAccounts,
    canCharge: Boolean(org.data) && caps.canChargeClientAccounts,
    canPay: Boolean(org.data) && caps.canRecordClientPayments,
    canReverse: Boolean(org.data) && caps.canReverseClientEntries,
    isOffice: org.data?.type === 'VETERINARY_OFFICE',
  };
}
