export const financeKeys = {
  all: ['finance'] as const,
  org: (organizationId: string) => [...financeKeys.all, 'org', organizationId] as const,
  suppliers: (organizationId: string, filters: object = {}) =>
    [...financeKeys.org(organizationId), 'suppliers', filters] as const,
  supplier: (organizationId: string, supplierId: string) =>
    [...financeKeys.org(organizationId), 'supplier', supplierId] as const,
  purchases: (organizationId: string, filters: object = {}) =>
    [...financeKeys.org(organizationId), 'purchases', filters] as const,
  purchase: (organizationId: string, purchaseId: string) =>
    [...financeKeys.org(organizationId), 'purchase', purchaseId] as const,
  purchaseReturns: (organizationId: string, search: string) =>
    [...financeKeys.org(organizationId), 'purchase-returns', search] as const,
  expenses: (organizationId: string, filters: object = {}) =>
    [...financeKeys.org(organizationId), 'expenses', filters] as const,
  report: (organizationId: string, period: object) =>
    [...financeKeys.org(organizationId), 'report', period] as const,
  alerts: (organizationId: string) => [...financeKeys.org(organizationId), 'alerts'] as const,
};
