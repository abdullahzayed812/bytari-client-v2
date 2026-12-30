import i18n from 'i18next';

import { clientAccountErrorMessage } from '@/features/clientAccounts/errors';
import { ApiError } from '@/services/api';

const CODES = new Set([
  'INVENTORY_INSUFFICIENT_STOCK',
  'INVENTORY_BATCH_EXPIRED',
  'INVENTORY_ITEM_ARCHIVED',
  'INVENTORY_ITEM_NOT_ARCHIVED',
  'INVENTORY_BARCODE_TAKEN',
  'INVENTORY_BATCH_EXISTS',
  'INVENTORY_VERSION_CONFLICT',
  'SALE_DEBT_NEEDS_CLIENT',
  'SALE_PAID_INVALID',
  'SALE_REQUEST_REUSED',
  'SALE_RETURN_EXCEEDS',
  'CLIENT_ACCOUNT_ENTRY_SOURCED',
  'SALE_RECEIPT_VOIDED',
  'SALE_RECEIPT_HAS_RETURNS',
]);

/** Inventory / sales error codes in the user's language; the rest via the ledger / shared mappers. */
export function salesErrorMessage(error: unknown): string {
  if (error instanceof ApiError && CODES.has(String(error.code))) {
    return (i18n.t as (key: string) => string)(`sales:errors.${String(error.code)}`);
  }
  return clientAccountErrorMessage(error);
}
