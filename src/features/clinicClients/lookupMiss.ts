import i18n from 'i18next';

import type { LookupMiss } from './types';

/**
 * The user-facing reason an add-by-ID lookup found nothing to add — "a field
 * ID, not an account", "the staff join code, not the field ID", "not active",
 * … — instead of one generic "not found". `expected` is what the box asks for.
 */
export function lookupMissMessage(
  miss: LookupMiss | undefined,
  expected: 'account' | 'field',
): string {
  const t = i18n.t as (key: string, opts?: Record<string, unknown>) => string;
  if (!miss) return t(`clinicClients:lookupMiss.${expected}.NOT_FOUND`);
  if (miss.reason === 'WRONG_KIND') {
    return t(`clinicClients:lookupMiss.wrongKind.${miss.kind}`, {
      expected: t(`clinicClients:lookupMiss.expected.${expected}`),
    });
  }
  return t(`clinicClients:lookupMiss.${expected}.${miss.reason}`);
}
