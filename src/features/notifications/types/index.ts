/**
 * Notifications contract — Mobile Phase 15. Mirrors
 * `server/src/modules/notifications` EXACTLY (`notification.constants.ts`,
 * `notification.types.ts` → `NotificationDTO`, OpenAPI `phase15`).
 *
 * In-app notifications are the SOURCE OF TRUTH. FCM push + realtime are extra
 * delivery channels whose failure never removes a row.
 *
 * NOT modelled here (documented in MOBILE_ARCHITECTURE.md, never mocked):
 * per-type notification preferences (backend has only `pushEnabled`).
 * Message-like notifications (admin / organization broadcasts) and any type
 * without a destination open the details screen (`notificationDestination`).
 */

/**
 * Backend `NOTIFICATION_TYPES` (`server/src/modules/notifications/domain/notification.constants.ts`)
 * — the full catalogue, in the same order. Keep in sync: an unknown type still
 * renders (generic icon, server text) but loses its deep link.
 */
export const NOTIFICATION_TYPES = [
  'ACCOUNT_STATUS_CHANGED',
  'PET_OWNER_REGISTRATION_COMPLETED',
  'VETERINARIAN_APPLICATION_SUBMITTED',
  'VETERINARIAN_APPROVED',
  'VETERINARIAN_REJECTED',
  'ORGANIZATION_SUBMITTED',
  'ORGANIZATION_APPROVED',
  'ORGANIZATION_REJECTED',
  'ORGANIZATION_SUSPENDED',
  'ORGANIZATION_ACTIVATED',
  'ORGANIZATION_DEACTIVATED',
  'ORGANIZATION_MEMBER_ADDED',
  'ORGANIZATION_MEMBER_REMOVED',
  'ORGANIZATION_ROLE_CHANGED',
  'ORGANIZATION_SUPERVISOR_ASSIGNED',
  'SUBSCRIPTION_UPDATED',
  'SUBSCRIPTION_EXPIRING',
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_RENEWAL_REQUESTED',
  'SUBSCRIPTION_RENEWAL_APPROVED',
  'SUBSCRIPTION_RENEWAL_REJECTED',
  'FARM_MEMBER_JOINED',
  'FARM_APPOINTMENT_CREATED',
  'FARM_APPOINTMENT_ASSIGNED',
  'FARM_APPOINTMENT_DUE',
  'TRADER_APPLICATION_SUBMITTED',
  'TRADER_APPROVED',
  'TRADER_REJECTED',
  'TRADER_SUSPENDED',
  'TRADER_REACTIVATED',
  'SYSTEM_SUPERVISOR_ASSIGNED',
  'CHAT_MESSAGE_RECEIVED',
  'CONSULTATION_CREATED',
  'CONSULTATION_MESSAGE_RECEIVED',
  'CONSULTATION_CLOSED',
  'CONSULTATION_REOPENED',
  'INQUIRY_CREATED',
  'INQUIRY_MESSAGE_RECEIVED',
  'INQUIRY_CLOSED',
  'INQUIRY_REOPENED',
  'SUPPORT_CREATED',
  'SUPPORT_MESSAGE_RECEIVED',
  'SUPPORT_CLOSED',
  'VET_SERVICE_LISTING_SUBMITTED',
  'VET_SERVICE_LISTING_APPROVED',
  'VET_SERVICE_LISTING_REJECTED',
  'VET_SERVICE_REQUEST_SUBMITTED',
  'VET_SERVICE_REQUEST_APPROVED',
  'VET_SERVICE_REQUEST_REJECTED',
  'VET_SERVICE_OFFER_RECEIVED',
  'VET_SERVICE_OFFER_ACCEPTED',
  'VET_SERVICE_OFFER_REJECTED',
  'VET_SERVICE_LISTING_REQUEST_RECEIVED',
  'VET_SERVICE_LISTING_REQUEST_ACCEPTED',
  'VET_SERVICE_LISTING_REQUEST_REJECTED',
  'VET_SERVICE_DEAL_COMPLETED',
  'VET_COURSE_SUBMITTED',
  'VET_COURSE_APPROVED',
  'VET_COURSE_REJECTED',
  'VET_COURSE_REGISTRATION_CONFIRMED',
  'VET_COURSE_REGISTRATION_RECEIVED',
  'VET_COURSE_REGISTRATION_APPROVED',
  'VET_COURSE_REGISTRATION_REJECTED',
  'VET_COURSE_CAPACITY_REACHED',
  'VET_COURSE_CANCELLED',
  'VET_JOB_OFFER_SUBMITTED',
  'VET_JOB_OFFER_APPROVED',
  'VET_JOB_OFFER_REJECTED',
  'VET_JOB_SEEKER_PROFILE_SUBMITTED',
  'VET_JOB_SEEKER_PROFILE_APPROVED',
  'VET_JOB_SEEKER_PROFILE_REJECTED',
  'VET_JOB_APPLICATION_RECEIVED',
  'VET_JOB_APPLICATION_ACCEPTED',
  'VET_JOB_APPLICATION_REJECTED',
  'STORE_ORDER_PLACED',
  'STORE_ORDER_STATUS_CHANGED',
  'STORE_ORDER_SUBMITTED',
  'STORE_ORDER_UPDATED',
  'SYNDICATE_ANNOUNCEMENT_PUBLISHED',
  'SYNDICATE_SUBMISSION_CREATED',
  'SYNDICATE_SUBMISSION_RESPONDED',
  'SYNDICATE_MEMBER_REGISTERED',
  'CONTENT_PUBLISHED',
  'PUBLICATION_SUBMITTED',
  'PUBLICATION_APPROVED',
  'PUBLICATION_REJECTED',
  'PUBLICATION_ADOPTION_REQUESTED',
  'PUBLICATION_MATING_REQUESTED',
  'PUBLICATION_SIGHTING_REPORTED',
  'TRANSFER_REQUEST_RECEIVED',
  'TRANSFER_REQUEST_ACCEPTED',
  'TRANSFER_REQUEST_REJECTED',
  'CLINIC_APPOINTMENT_REQUESTED',
  'CLINIC_APPOINTMENT_CONFIRMED',
  'CLINIC_APPOINTMENT_REJECTED',
  'CLINIC_APPOINTMENT_RESCHEDULE_PROPOSED',
  'CLINIC_APPOINTMENT_CANCELLED',
  'CLINIC_APPOINTMENT_COMPLETED',
  'CLINIC_APPOINTMENT_CREATED',
  'CLINIC_APPOINTMENT_REMINDER',
  'CLINIC_LINK_REQUESTED',
  'CLINIC_LINK_ACCEPTED',
  'CLINIC_LINK_DECLINED',
  'CLINIC_CLIENT_LEFT',
  'OFFICE_LINK_REQUESTED',
  'OFFICE_LINK_ACCEPTED',
  'OFFICE_LINK_DECLINED',
  'OFFICE_CUSTOMER_LEFT',
  'CLIENT_ACCOUNT_UPDATED',
  'CLIENT_ACCOUNT_DUE',
  'CLIENT_ACCOUNT_DUE_ORG',
  'CLINIC_RECORD_SHARED',
  'CLINIC_FIELD_MANAGE_CHANGED',
  'ORGANIZATION_POST_COMMENTED',
  'ORGANIZATION_POST_COMMENT_REPLIED',
  'VACCINATION_ADDED',
  'VACCINATION_DUE',
  'REMINDER_ADDED',
  'REMINDER_DUE',
  'MEDICAL_RECORD_ADDED',
  'ADMIN_ANNOUNCEMENT',
  'ORGANIZATION_BROADCAST',
  'VETERINARY_OFFICE_PRODUCT_ADDED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export function isNotificationType(v: unknown): v is NotificationType {
  return typeof v === 'string' && (NOTIFICATION_TYPES as readonly string[]).includes(v);
}

/**
 * Who a notification is from (backend `NotificationSource`, resolved on read):
 * the administration, an organization (e.g. a syndicate, by name), another user
 * (display name only), or the platform itself.
 */
export type NotificationSource =
  | { kind: 'ADMIN' }
  | { kind: 'ORGANIZATION'; organizationId: string; organizationType: string; name: string }
  | { kind: 'USER'; userId: string; name: string }
  | { kind: 'SYSTEM' };

/** One notification row (backend `NotificationDTO`). */
export interface AppNotification {
  id: string;
  type: NotificationType;
  /**
   * Backend-rendered text in the default language (Arabic). Other languages
   * re-render from `notifications:types.<TYPE>` — see `localizedNotificationText`.
   */
  title: string;
  body: string;
  /** ids-only structured routing hint — never private content, never URLs. */
  data: Record<string, unknown>;
  actorUserId: string | null;
  entityType: string | null;
  entityId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  /** `SYSTEM` when talking to an older backend that does not send it. */
  source: NotificationSource;
}

/**
 * Pet Details sections that carry a "new from the clinic" badge — only the
 * owner-visible clinic additions (medical records are clinic-private).
 */
export type PetCareSection = 'vaccinations' | 'reminders';
/** The owner's own unread clinic pet-care notifications for one pet, per section. */
export type PetUnseenCounts = Record<PetCareSection, number>;

/** Unread syndicate replies to the caller's own submissions. */
export interface SyndicateReplyUnseenCounts {
  inquiries: number;
  requests: number;
  total: number;
}

export interface NotificationListFilter {
  page: number;
  pageSize: number;
  /** `true` = read only, `false` = unread only, omitted = all. */
  read?: boolean;
  type?: NotificationType;
  /** Only one client relationship's alerts (a breeder's / customer's clinic or office). */
  relationId?: string;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  updatedAt: string;
}

export interface RegisteredDevice {
  id: string;
  platform: 'ios' | 'android' | 'web';
  deviceId: string | null;
  appVersion: string | null;
  tokenSuffix: string;
  lastSeenAt: string;
  revoked: boolean;
  createdAt: string;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}
