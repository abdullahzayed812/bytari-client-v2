import { orgCapabilities, useOrganization } from '@/features/organizations';
import { useCapabilities } from '@/hooks';

/**
 * What the caller may do with this organization's suppliers, purchases,
 * expenses and reports. UI only — the server re-checks every request.
 *
 * Recording a purchase also needs the supplier list and the stock items, so
 * `canCreatePurchase` requires all three grants.
 */
export function useFinanceCaps(organizationId: string) {
  const { isAdmin } = useCapabilities();
  const org = useOrganization(organizationId);
  const caps = orgCapabilities(org.data?.myRole, isAdmin, org.data?.myPermissions);
  const ready = Boolean(org.data);
  return {
    org,
    ready,
    isClinic: org.data?.type === 'CLINIC',
    canViewSuppliers: ready && caps.canViewSuppliers,
    canManageSuppliers: ready && caps.canManageSuppliers,
    canPaySuppliers: ready && caps.canPaySuppliers,
    canViewPurchases: ready && caps.canViewPurchases,
    canCreatePurchase:
      ready && caps.canCreatePurchase && caps.canViewSuppliers && caps.canViewInventory,
    canReturnPurchase: ready && caps.canReturnPurchase,
    canViewExpenses: ready && caps.canViewExpenses,
    canManageExpenses: ready && caps.canManageExpenses,
    canViewReports: ready && caps.canViewFinanceReports,
    /** Any group of "التنبيهات" (stock, client dues, supplier dues, office dates). */
    canViewAlerts:
      ready &&
      (caps.canViewInventory ||
        caps.canViewClientAccounts ||
        caps.canViewSuppliers ||
        (org.data?.type === 'VETERINARY_OFFICE' && caps.canViewOfficeCustomers)),
    canViewInventory: ready && caps.canViewInventory,
    canViewSales: ready && caps.canViewSales,
    canViewClientAccounts: ready && caps.canViewClientAccounts,
  };
}
