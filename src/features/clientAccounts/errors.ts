import i18n from 'i18next';

import { apiErrorMessage } from '@/lib';
import { ApiError } from '@/services/api';

const CODES = new Set([
  'CLIENT_ACCOUNT_OVERPAYMENT',
  'CLIENT_ACCOUNT_CLOSED',
  'CLIENT_ACCOUNT_ALREADY_REVERSED',
  'CLIENT_ACCOUNT_REVERSAL_BLOCKED',
  'CLIENT_ACCOUNT_REQUEST_REUSED',
]);

/** Ledger error codes in the user's language; anything else via the shared mapper. */
export function clientAccountErrorMessage(error: unknown): string {
  if (error instanceof ApiError && CODES.has(String(error.code))) {
    return (i18n.t as (key: string) => string)(`clientAccounts:errors.${String(error.code)}`);
  }
  return apiErrorMessage(error);
}
