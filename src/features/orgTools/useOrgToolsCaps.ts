import { orgCapabilities, useOrganization } from '@/features/organizations';
import { useCapabilities } from '@/hooks';

/**
 * Slice C gates (UI only — the server re-checks every request):
 *  - dose calculator: CLINIC + `inventory.item.read` (V47 has "لا حاسبة جرعات")
 *  - activity log: `org.activity.read`; receipt settings: `receipt.settings.manage`
 *  - office dates / notes: VETERINARY_OFFICE + `office.customer.*`
 *  - journal: any of the movement reads (the server filters each kind)
 */
export function useOrgToolsCaps(organizationId: string) {
  const { isAdmin } = useCapabilities();
  const org = useOrganization(organizationId);
  const caps = orgCapabilities(org.data?.myRole, isAdmin, org.data?.myPermissions);
  const ready = Boolean(org.data);
  const isClinic = org.data?.type === 'CLINIC';
  const isOffice = org.data?.type === 'VETERINARY_OFFICE';
  return {
    org,
    ready,
    isClinic,
    isOffice,
    canUseDoseCalculator: ready && isClinic && caps.canViewInventory,
    canEditDoses: ready && isClinic && caps.canManageInventory,
    canViewActivity: ready && caps.canViewActivity,
    canManageReceiptSettings: ready && caps.canManageReceiptSettings,
    canReadReceiptTheme:
      ready &&
      (caps.canViewSales ||
        caps.canCreateSale ||
        caps.canViewClientAccounts ||
        caps.canManageReceiptSettings),
    canViewDates: ready && isOffice && caps.canViewOfficeCustomers,
    canManageDates: ready && isOffice && caps.canManageOfficeCustomers,
    canViewJournal:
      ready &&
      (caps.canViewSales ||
        caps.canViewClientAccounts ||
        caps.canViewPurchases ||
        caps.canViewSuppliers ||
        caps.canViewExpenses),
    canViewSales: ready && caps.canViewSales,
    canViewPurchases: ready && caps.canViewPurchases,
    canViewSuppliers: ready && caps.canViewSuppliers,
    canViewExpenses: ready && caps.canViewExpenses,
    canViewAccounts: ready && caps.canViewClientAccounts,
  };
}
