export const salesKeys = {
  all: ['sales'] as const,
  org: (organizationId: string) => [...salesKeys.all, 'org', organizationId] as const,
  items: (organizationId: string, filters: object = {}) =>
    [...salesKeys.org(organizationId), 'items', filters] as const,
  item: (organizationId: string, itemId: string) =>
    [...salesKeys.org(organizationId), 'item', itemId] as const,
  sellable: (organizationId: string, search: string) =>
    [...salesKeys.org(organizationId), 'sellable', search] as const,
  receipts: (organizationId: string, filters: object = {}) =>
    [...salesKeys.org(organizationId), 'receipts', filters] as const,
  receipt: (organizationId: string, receiptId: string) =>
    [...salesKeys.org(organizationId), 'receipt', receiptId] as const,
  returns: (organizationId: string, search: string) =>
    [...salesKeys.org(organizationId), 'returns', search] as const,
  clientItems: (organizationId: string, clientId: string) =>
    [...salesKeys.org(organizationId), 'client-items', clientId] as const,
  mine: (relationId: string) => [...salesKeys.all, 'mine', relationId] as const,
  mineItems: (relationId: string, range: { from?: string; to?: string }) =>
    [...salesKeys.all, 'mine', relationId, 'items', range] as const,
};
