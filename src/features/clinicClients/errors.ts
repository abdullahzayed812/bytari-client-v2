import i18n from 'i18next';

import { apiErrorMessage } from '@/lib';
import { ApiError } from '@/services/api';

const CODES = new Set([
  'CLINIC_CLIENT_ALREADY_EXISTS',
  'CLINIC_CLIENT_INVALID_STATE',
  'CLINIC_CLIENT_ARCHIVED',
  'CLINIC_CLIENT_LEFT',
  'CLINIC_CLIENT_TARGET_INVALID',
  'CLINIC_FIELD_MANAGE_NOT_ALLOWED',
  'CLINIC_RECORD_VERSION_CONFLICT',
  'CLINIC_RECORD_ANIMAL_INVALID',
]);

/** Clinic-client error codes in the user's language; anything else via the shared mapper. */
export function clinicClientErrorMessage(error: unknown): string {
  if (error instanceof ApiError && CODES.has(String(error.code))) {
    return (i18n.t as (key: string) => string)(`clinicClients:errors.${String(error.code)}`);
  }
  return apiErrorMessage(error);
}
