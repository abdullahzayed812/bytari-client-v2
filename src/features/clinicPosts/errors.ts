import i18n from 'i18next';

import { apiErrorMessage } from '@/lib';
import { ApiError } from '@/services/api';

const CODES = new Set([
  'ORGANIZATION_POST_EMPTY',
  'ORGANIZATION_POST_MEDIA_INVALID',
  'ORGANIZATION_POST_NOT_PUBLISHED',
]);

export function clinicPostErrorMessage(error: unknown): string {
  if (error instanceof ApiError && CODES.has(String(error.code))) {
    return (i18n.t as (key: string) => string)(
      `clinicDashboard:posts.errors.${String(error.code)}`,
    );
  }
  return apiErrorMessage(error);
}
