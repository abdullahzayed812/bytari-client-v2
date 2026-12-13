export const clientAccountKeys = {
  all: ['client-accounts'] as const,
  org: (organizationId: string) => [...clientAccountKeys.all, 'org', organizationId] as const,
  debtors: (organizationId: string, search?: string, overdue?: boolean) =>
    [...clientAccountKeys.org(organizationId), 'debtors', search ?? '', overdue ? 1 : 0] as const,
  summary: (organizationId: string) =>
    [...clientAccountKeys.org(organizationId), 'summary'] as const,
  account: (organizationId: string, clientId: string) =>
    [...clientAccountKeys.org(organizationId), 'account', clientId] as const,
  statement: (organizationId: string, clientId: string, from?: string, to?: string) =>
    [
      ...clientAccountKeys.account(organizationId, clientId),
      'statement',
      from ?? '',
      to ?? '',
    ] as const,
  entries: (organizationId: string, clientId: string, filters: object = {}) =>
    [...clientAccountKeys.account(organizationId, clientId), 'entries', filters] as const,
  mine: (relationId: string) => [...clientAccountKeys.all, 'mine', relationId] as const,
  minePayments: (relationId: string) =>
    [...clientAccountKeys.mine(relationId), 'payments'] as const,
  mineStatement: (relationId: string, from?: string, to?: string) =>
    [...clientAccountKeys.mine(relationId), 'statement', from ?? '', to ?? ''] as const,
};
