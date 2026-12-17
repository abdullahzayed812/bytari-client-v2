/**
 * Backend response envelope contract (see server `src/shared/http/response.ts`).
 * Every endpoint returns exactly one of these shapes.
 */

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: PageMeta | Record<string, unknown>;
}

export interface ApiErrorDetail {
  path?: string;
  message: string;
  rule?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

/** Stable machine-readable error codes the mobile app branches on. */
export const ApiErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  /** 400 — `POST /auth/change-password`: wrong current password (the session stays valid). */
  INVALID_CURRENT_PASSWORD: 'INVALID_CURRENT_PASSWORD',
  /** 400 — `POST /auth/change-password`: the new password equals the current one. */
  PASSWORD_UNCHANGED: 'PASSWORD_UNCHANGED',
  INVALID_REFRESH_TOKEN: 'INVALID_REFRESH_TOKEN',
  ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE',
  EMAIL_VERIFICATION_REQUIRED: 'EMAIL_VERIFICATION_REQUIRED',
  /** 403 — veterinarian-registered account not approved yet; the session is valid (do NOT sign out). */
  VETERINARIAN_ACCOUNT_PENDING_APPROVAL: 'VETERINARIAN_ACCOUNT_PENDING_APPROVAL',
  /** 403 — a clinic / office subscription EXPIRED: its management is locked until renewal. */
  ORGANIZATION_SUBSCRIPTION_EXPIRED: 'ORGANIZATION_SUBSCRIPTION_EXPIRED',
  ORGANIZATION_NOT_ACTIVE: 'ORGANIZATION_NOT_ACTIVE',
  /** 403 — the admin switched the Veterinary Syndicate section off. */
  SYNDICATE_SECTION_DISABLED: 'SYNDICATE_SECTION_DISABLED',
  INVALID_VERIFICATION_CODE: 'INVALID_VERIFICATION_CODE',
  VERIFICATION_CODE_EXPIRED: 'VERIFICATION_CODE_EXPIRED',
  TOO_MANY_VERIFICATION_ATTEMPTS: 'TOO_MANY_VERIFICATION_ATTEMPTS',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  /** 400 — ad campaign activation refused (deleted, or no slide has an image). `details[0].rule` says which. */
  AD_CAMPAIGN_NOT_ACTIVATABLE: 'AD_CAMPAIGN_NOT_ACTIVATABLE',
  /** 409 — `DELETE /admin/users/:id` refused; `details[0].rule` = PROTECTED_ACCOUNT | ADMIN_ACCOUNT | OWNS_ORGANIZATIONS. */
  USER_DELETE_BLOCKED: 'USER_DELETE_BLOCKED',
  USER_BLOCKED: 'USER_BLOCKED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  // client-synthesised
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  UNKNOWN: 'UNKNOWN',
} as const;

export type ApiErrorCodeValue = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

export interface RequestOptions {
  /** Skip the Authorization header (used by login/register/refresh). */
  anonymous?: boolean;
  /** Do not attempt the 401 → refresh → retry flow for this request. */
  skipAuthRefresh?: boolean;
  signal?: AbortSignal;
}
