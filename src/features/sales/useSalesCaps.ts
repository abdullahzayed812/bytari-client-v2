import { orgCapabilities, useOrganization } from '@/features/organizations';
import { useCapabilities } from '@/hooks';

/**
 * What the caller may do with this organization's stock and receipts. UI only —
 * the server re-checks `inventory.*` / `sale.*` on every request.
 */
export function useSalesCaps(organizationId: string) {
  const { isAdmin } = useCapabilities();
  const org = useOrganization(organizationId);
  const caps = orgCapabilities(org.data?.myRole, isAdmin, org.data?.myPermissions);
  const ready = Boolean(org.data);
  return {
    org,
    ready,
    isClinic: org.data?.type === 'CLINIC',
    canViewItems: ready && caps.canViewInventory,
    canManageItems: ready && caps.canManageInventory,
    canDeleteItems: ready && caps.canDeleteInventory,
    canSeeCost: ready && caps.canViewInventoryCost,
    canAdjustStock: ready && caps.canAdjustInventory,
    canViewSales: ready && caps.canViewSales,
    canSell: ready && caps.canCreateSale,
    canReturn: ready && caps.canReturnSale,
    canEditSale: ready && caps.canEditSale,
    canDeleteSale: ready && caps.canDeleteSale,
    canManageReceiptSettings: ready && caps.canManageReceiptSettings,
    canViewAccounts: ready && caps.canViewClientAccounts,
  };
}
