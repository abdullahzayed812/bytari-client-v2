import i18n from 'i18next';

import { financeErrorMessage } from '@/features/finance/errors';
import { ApiError } from '@/services/api';

const CODES = new Set([
  'DOSE_RULE_NOT_USABLE',
  'DOSE_BATCH_EXPIRED',
  'DOSE_INPUT_INVALID',
  'CLINIC_CLIENT_ARCHIVED',
]);

/** Slice C codes in the user's language; the rest via the finance / sales mappers. */
export function orgToolsErrorMessage(error: unknown): string {
  if (error instanceof ApiError && CODES.has(String(error.code))) {
    const rule = (error.details?.[0] as { rule?: string } | undefined)?.rule;
    if (String(error.code) === 'DOSE_INPUT_INVALID' && rule) {
      return (i18n.t as (key: string) => string)(`orgTools:inputIssues.${rule}`);
    }
    return (i18n.t as (key: string) => string)(`orgTools:errors.${String(error.code)}`);
  }
  return financeErrorMessage(error);
}
