import i18n from 'i18next';

import { salesErrorMessage } from '@/features/sales/errors';
import { ApiError } from '@/services/api';

const CODES = new Set([
  'SUPPLIER_ARCHIVED',
  'SUPPLIER_OVERPAYMENT',
  'PURCHASE_PAID_INVALID',
  'PURCHASE_RETURN_EXCEEDS',
  'PURCHASE_BATCH_EXPIRY_MISMATCH',
  'FINANCE_REQUEST_REUSED',
]);

/** Finance error codes in the user's language; stock / ledger codes via the sales mapper. */
export function financeErrorMessage(error: unknown): string {
  if (error instanceof ApiError && CODES.has(String(error.code))) {
    return (i18n.t as (key: string) => string)(`finance:errors.${String(error.code)}`);
  }
  return salesErrorMessage(error);
}
