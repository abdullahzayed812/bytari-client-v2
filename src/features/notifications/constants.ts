import type { TFunction } from 'i18next';

import type { IconName } from '@/components/content';
import { DEFAULT_LANGUAGE } from '@/constants/config';
import { Routes } from '@/constants/routes';
import { isHttpUrl } from '@/utils';

import {
  isNotificationType,
  type AppNotification,
  type NotificationSource,
  type NotificationType,
} from './types';

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

/**
 * Per-type presentation. `icon` is an Ionicons name; `tone` maps to a `Badge`
 * tone. Copy is backend-rendered (`title` / `body`) and re-localized by
 * `localizedNotificationText` — only the visual affordance lives here.
 */
export const NOTIFICATION_TYPE_META: Record<NotificationType, { icon: IconName; tone: Tone }> = {
  ACCOUNT_STATUS_CHANGED: { icon: 'person-circle-outline', tone: 'warning' },
  PET_OWNER_REGISTRATION_COMPLETED: { icon: 'happy-outline', tone: 'success' },
  VETERINARIAN_APPLICATION_SUBMITTED: { icon: 'shield-outline', tone: 'info' },
  VETERINARIAN_APPROVED: { icon: 'shield-checkmark-outline', tone: 'success' },
  VETERINARIAN_REJECTED: { icon: 'shield-outline', tone: 'danger' },
  ORGANIZATION_SUBMITTED: { icon: 'business-outline', tone: 'info' },
  ORGANIZATION_APPROVED: { icon: 'business-outline', tone: 'success' },
  ORGANIZATION_REJECTED: { icon: 'business-outline', tone: 'danger' },
  ORGANIZATION_SUSPENDED: { icon: 'business-outline', tone: 'danger' },
  ORGANIZATION_ACTIVATED: { icon: 'business-outline', tone: 'success' },
  ORGANIZATION_DEACTIVATED: { icon: 'business-outline', tone: 'danger' },
  ORGANIZATION_MEMBER_ADDED: { icon: 'people-outline', tone: 'info' },
  ORGANIZATION_MEMBER_REMOVED: { icon: 'people-outline', tone: 'neutral' },
  ORGANIZATION_ROLE_CHANGED: { icon: 'people-outline', tone: 'info' },
  ORGANIZATION_SUPERVISOR_ASSIGNED: { icon: 'shield-checkmark-outline', tone: 'info' },
  SUBSCRIPTION_UPDATED: { icon: 'card-outline', tone: 'info' },
  SUBSCRIPTION_EXPIRING: { icon: 'time-outline', tone: 'warning' },
  SUBSCRIPTION_EXPIRED: { icon: 'alert-circle-outline', tone: 'danger' },
  SUBSCRIPTION_RENEWAL_REQUESTED: { icon: 'card-outline', tone: 'info' },
  SUBSCRIPTION_RENEWAL_APPROVED: { icon: 'card-outline', tone: 'success' },
  SUBSCRIPTION_RENEWAL_REJECTED: { icon: 'card-outline', tone: 'danger' },
  FARM_MEMBER_JOINED: { icon: 'people-outline', tone: 'info' },
  FARM_APPOINTMENT_CREATED: { icon: 'calendar-outline', tone: 'info' },
  FARM_APPOINTMENT_ASSIGNED: { icon: 'person-add-outline', tone: 'info' },
  FARM_APPOINTMENT_DUE: { icon: 'alarm-outline', tone: 'warning' },
  TRADER_APPLICATION_SUBMITTED: { icon: 'storefront-outline', tone: 'info' },
  TRADER_APPROVED: { icon: 'storefront-outline', tone: 'success' },
  TRADER_REJECTED: { icon: 'storefront-outline', tone: 'danger' },
  TRADER_SUSPENDED: { icon: 'storefront-outline', tone: 'danger' },
  TRADER_REACTIVATED: { icon: 'storefront-outline', tone: 'success' },
  SYSTEM_SUPERVISOR_ASSIGNED: { icon: 'shield-checkmark-outline', tone: 'info' },
  CHAT_MESSAGE_RECEIVED: { icon: 'chatbubble-ellipses-outline', tone: 'primary' },
  CONSULTATION_CREATED: { icon: 'chatbubbles-outline', tone: 'info' },
  CONSULTATION_MESSAGE_RECEIVED: { icon: 'chatbubbles-outline', tone: 'primary' },
  CONSULTATION_CLOSED: { icon: 'chatbubbles-outline', tone: 'neutral' },
  CONSULTATION_REOPENED: { icon: 'lock-open-outline', tone: 'success' },
  INQUIRY_CREATED: { icon: 'help-buoy-outline', tone: 'info' },
  INQUIRY_MESSAGE_RECEIVED: { icon: 'help-buoy-outline', tone: 'primary' },
  INQUIRY_CLOSED: { icon: 'help-buoy-outline', tone: 'neutral' },
  INQUIRY_REOPENED: { icon: 'lock-open-outline', tone: 'success' },
  SUPPORT_CREATED: { icon: 'mail-outline', tone: 'info' },
  SUPPORT_MESSAGE_RECEIVED: { icon: 'mail-outline', tone: 'primary' },
  SUPPORT_CLOSED: { icon: 'mail-outline', tone: 'neutral' },
  VET_SERVICE_LISTING_SUBMITTED: { icon: 'medkit-outline', tone: 'info' },
  VET_SERVICE_LISTING_APPROVED: { icon: 'medkit-outline', tone: 'success' },
  VET_SERVICE_LISTING_REJECTED: { icon: 'medkit-outline', tone: 'danger' },
  VET_SERVICE_REQUEST_SUBMITTED: { icon: 'medkit-outline', tone: 'info' },
  VET_SERVICE_REQUEST_APPROVED: { icon: 'medkit-outline', tone: 'success' },
  VET_SERVICE_REQUEST_REJECTED: { icon: 'medkit-outline', tone: 'danger' },
  VET_SERVICE_OFFER_RECEIVED: { icon: 'pricetag-outline', tone: 'primary' },
  VET_SERVICE_OFFER_ACCEPTED: { icon: 'pricetag-outline', tone: 'success' },
  VET_SERVICE_OFFER_REJECTED: { icon: 'pricetag-outline', tone: 'neutral' },
  VET_SERVICE_LISTING_REQUEST_RECEIVED: { icon: 'medkit-outline', tone: 'primary' },
  VET_SERVICE_LISTING_REQUEST_ACCEPTED: { icon: 'medkit-outline', tone: 'success' },
  VET_SERVICE_LISTING_REQUEST_REJECTED: { icon: 'medkit-outline', tone: 'neutral' },
  VET_SERVICE_DEAL_COMPLETED: { icon: 'checkmark-done-outline', tone: 'success' },
  VET_COURSE_SUBMITTED: { icon: 'school-outline', tone: 'info' },
  VET_COURSE_APPROVED: { icon: 'school-outline', tone: 'success' },
  VET_COURSE_REJECTED: { icon: 'school-outline', tone: 'danger' },
  VET_COURSE_REGISTRATION_CONFIRMED: { icon: 'school-outline', tone: 'success' },
  VET_COURSE_REGISTRATION_RECEIVED: { icon: 'school-outline', tone: 'primary' },
  VET_COURSE_REGISTRATION_APPROVED: { icon: 'checkmark-circle-outline', tone: 'success' },
  VET_COURSE_REGISTRATION_REJECTED: { icon: 'close-circle-outline', tone: 'danger' },
  VET_COURSE_CAPACITY_REACHED: { icon: 'school-outline', tone: 'warning' },
  VET_COURSE_CANCELLED: { icon: 'school-outline', tone: 'danger' },
  VET_JOB_OFFER_SUBMITTED: { icon: 'briefcase-outline', tone: 'info' },
  VET_JOB_OFFER_APPROVED: { icon: 'briefcase-outline', tone: 'success' },
  VET_JOB_OFFER_REJECTED: { icon: 'briefcase-outline', tone: 'danger' },
  VET_JOB_SEEKER_PROFILE_SUBMITTED: { icon: 'id-card-outline', tone: 'info' },
  VET_JOB_SEEKER_PROFILE_APPROVED: { icon: 'id-card-outline', tone: 'success' },
  VET_JOB_SEEKER_PROFILE_REJECTED: { icon: 'id-card-outline', tone: 'danger' },
  VET_JOB_APPLICATION_RECEIVED: { icon: 'briefcase-outline', tone: 'primary' },
  VET_JOB_APPLICATION_ACCEPTED: { icon: 'briefcase-outline', tone: 'success' },
  VET_JOB_APPLICATION_REJECTED: { icon: 'briefcase-outline', tone: 'neutral' },
  STORE_ORDER_PLACED: { icon: 'cart-outline', tone: 'primary' },
  STORE_ORDER_STATUS_CHANGED: { icon: 'cart-outline', tone: 'info' },
  STORE_ORDER_SUBMITTED: { icon: 'bag-check-outline', tone: 'success' },
  STORE_ORDER_UPDATED: { icon: 'cart-outline', tone: 'info' },
  SYNDICATE_ANNOUNCEMENT_PUBLISHED: { icon: 'megaphone-outline', tone: 'primary' },
  SYNDICATE_SUBMISSION_CREATED: { icon: 'document-text-outline', tone: 'info' },
  SYNDICATE_SUBMISSION_RESPONDED: { icon: 'document-text-outline', tone: 'success' },
  SYNDICATE_MEMBER_REGISTERED: { icon: 'person-add-outline', tone: 'primary' },
  CONTENT_PUBLISHED: { icon: 'library-outline', tone: 'info' },
  PUBLICATION_SUBMITTED: { icon: 'paw-outline', tone: 'info' },
  PUBLICATION_APPROVED: { icon: 'paw-outline', tone: 'success' },
  PUBLICATION_REJECTED: { icon: 'paw-outline', tone: 'danger' },
  PUBLICATION_ADOPTION_REQUESTED: { icon: 'heart-outline', tone: 'primary' },
  PUBLICATION_MATING_REQUESTED: { icon: 'paw-outline', tone: 'primary' },
  PUBLICATION_SIGHTING_REPORTED: { icon: 'eye-outline', tone: 'warning' },
  TRANSFER_REQUEST_RECEIVED: { icon: 'swap-horizontal-outline', tone: 'primary' },
  TRANSFER_REQUEST_ACCEPTED: { icon: 'swap-horizontal-outline', tone: 'success' },
  TRANSFER_REQUEST_REJECTED: { icon: 'swap-horizontal-outline', tone: 'neutral' },
  CLINIC_APPOINTMENT_REQUESTED: { icon: 'calendar-outline', tone: 'primary' },
  CLINIC_APPOINTMENT_CONFIRMED: { icon: 'calendar-outline', tone: 'success' },
  CLINIC_APPOINTMENT_REJECTED: { icon: 'calendar-outline', tone: 'danger' },
  CLINIC_APPOINTMENT_RESCHEDULE_PROPOSED: { icon: 'calendar-outline', tone: 'warning' },
  CLINIC_APPOINTMENT_CANCELLED: { icon: 'calendar-outline', tone: 'neutral' },
  CLINIC_APPOINTMENT_COMPLETED: { icon: 'calendar-outline', tone: 'success' },
  CLINIC_APPOINTMENT_CREATED: { icon: 'calendar-outline', tone: 'primary' },
  CLINIC_APPOINTMENT_REMINDER: { icon: 'alarm-outline', tone: 'warning' },
  CLINIC_LINK_REQUESTED: { icon: 'link-outline', tone: 'info' },
  CLINIC_LINK_ACCEPTED: { icon: 'checkmark-circle-outline', tone: 'success' },
  CLINIC_LINK_DECLINED: { icon: 'close-circle-outline', tone: 'danger' },
  CLINIC_CLIENT_LEFT: { icon: 'exit-outline', tone: 'warning' },
  OFFICE_LINK_REQUESTED: { icon: 'link-outline', tone: 'info' },
  OFFICE_LINK_ACCEPTED: { icon: 'checkmark-circle-outline', tone: 'success' },
  OFFICE_LINK_DECLINED: { icon: 'close-circle-outline', tone: 'danger' },
  OFFICE_CUSTOMER_LEFT: { icon: 'exit-outline', tone: 'warning' },
  CLIENT_ACCOUNT_UPDATED: { icon: 'wallet-outline', tone: 'info' },
  CLIENT_ACCOUNT_DUE: { icon: 'alarm-outline', tone: 'warning' },
  CLIENT_ACCOUNT_DUE_ORG: { icon: 'alarm-outline', tone: 'warning' },
  CLINIC_RECORD_SHARED: { icon: 'document-text-outline', tone: 'info' },
  CLINIC_FIELD_MANAGE_CHANGED: { icon: 'key-outline', tone: 'info' },
  ORGANIZATION_POST_COMMENTED: { icon: 'chatbubble-ellipses-outline', tone: 'primary' },
  ORGANIZATION_POST_COMMENT_REPLIED: { icon: 'arrow-undo-outline', tone: 'primary' },
  VACCINATION_ADDED: { icon: 'shield-checkmark-outline', tone: 'success' },
  VACCINATION_DUE: { icon: 'shield-checkmark-outline', tone: 'warning' },
  REMINDER_ADDED: { icon: 'notifications-outline', tone: 'primary' },
  REMINDER_DUE: { icon: 'notifications-outline', tone: 'warning' },
  MEDICAL_RECORD_ADDED: { icon: 'document-text-outline', tone: 'primary' },
  ADMIN_ANNOUNCEMENT: { icon: 'megaphone-outline', tone: 'warning' },
  ORGANIZATION_BROADCAST: { icon: 'megaphone-outline', tone: 'primary' },
  VETERINARY_OFFICE_PRODUCT_ADDED: { icon: 'cube-outline', tone: 'primary' },
};

const FALLBACK_META = { icon: 'notifications-outline' as IconName, tone: 'neutral' as const };

export function notificationMeta(type: string) {
  return NOTIFICATION_TYPE_META[type as NotificationType] ?? FALLBACK_META;
}

/**
 * Types whose title/body are written by a person (admin announcement,
 * organization broadcast) — always shown verbatim, never re-localized.
 */
export const AUTHOR_TEXT_TYPES: ReadonlySet<string> = new Set([
  'ADMIN_ANNOUNCEMENT',
  'ORGANIZATION_BROADCAST',
]);

/**
 * Title/body to display. The backend stores the default-language (Arabic)
 * text, which is shown as-is under Arabic — it stays authoritative even if the
 * server copy changes before the app ships an update. Under any other
 * language, system-generated types re-render from `notifications:types.<TYPE>`
 * (falling back to the stored text); author-written types never change.
 */
export function localizedNotificationText(
  n: Pick<AppNotification, 'type' | 'title' | 'body'>,
  t: TFunction<'notifications'>,
  language: string,
): { title: string; body: string } {
  if (
    language.startsWith(DEFAULT_LANGUAGE) ||
    AUTHOR_TEXT_TYPES.has(n.type) ||
    !isNotificationType(n.type)
  ) {
    return { title: n.title, body: n.body };
  }
  return {
    title: t(`types.${n.type}.title`, { defaultValue: n.title }),
    body: t(`types.${n.type}.body`, { defaultValue: n.body }),
  };
}

/** `data` values the backend attaches are strings; read one safely. */
function pick(data: Record<string, unknown>, key: string): string | undefined {
  const v = data[key];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

const PUBLICATION_KIND: Record<string, 'adoption' | 'mating' | 'lost'> = {
  ADOPTION: 'adoption',
  MATING: 'mating',
  LOST: 'lost',
};

/**
 * Resolve a notification to an in-app destination, or `null` when there is no
 * screen for it (the caller then just opens / stays on the inbox). Only
 * destinations that exist in this build are returned — the destination
 * screen re-authorises its own data fetch (§27), so a stale / foreign id just
 * lands on that screen's error state.
 *
 * Works for both the REST DTO (`entityType` / `entityId` columns) and an FCM
 * push `data` payload (only `{ type, <entity>Id…, notificationId }`) — routing
 * is driven by `type` + the ids in `data`, with `entityId` as a fallback.
 */
export function notificationHref(
  n: Pick<AppNotification, 'type' | 'entityType' | 'entityId' | 'data'>,
): string | null {
  return hrefByType(n) ?? hrefByEntity(n);
}

/**
 * Fallback by entity family — covers a type this build does not know yet (a
 * newer server) as long as its entity kind has a screen.
 */
function hrefByEntity(n: Pick<AppNotification, 'entityType' | 'entityId' | 'data'>): string | null {
  const d = n.data ?? {};
  const eid = n.entityId ?? undefined;
  switch (n.entityType) {
    case 'CONSULTATION': {
      const id = eid ?? pick(d, 'consultationId');
      return id ? Routes.supportThread('consultations', id) : Routes.support('consultations');
    }
    case 'INQUIRY': {
      const id = eid ?? pick(d, 'inquiryId');
      return id ? Routes.supportThread('inquiries', id) : Routes.support('inquiries');
    }
    case 'SUPPORT': {
      const id = eid ?? pick(d, 'supportId');
      return id ? Routes.supportThread('support-messages', id) : Routes.support('support-messages');
    }
    case 'ORGANIZATION': {
      const id = eid ?? pick(d, 'organizationId');
      return id ? Routes.organizationDetail(id) : Routes.organizations;
    }
    case 'VETERINARIAN':
    case 'VETERINARIAN_APPLICATION':
      return Routes.veterinarian;
    case 'CONVERSATION': {
      const id = eid ?? pick(d, 'conversationId');
      return id ? Routes.chatThread(id) : Routes.chat;
    }
    case 'VET_COURSE':
      return eid ? Routes.vetCourse(eid) : Routes.vetCourses;
    default:
      return null;
  }
}

/**
 * A Clinic / Veterinary Office store order: the store side (`audience:
 * SELLER`) opens its incoming order, the customer their tracking screen.
 */
function organizationStoreOrderHref(
  d: Record<string, unknown>,
  orderId: string | undefined,
): string {
  const orgId = pick(d, 'organizationId');
  if (pick(d, 'audience') === 'SELLER' && orgId) {
    return orderId
      ? Routes.orgStoreIncomingOrder(orgId, orderId)
      : Routes.orgStoreIncomingOrders(orgId);
  }
  return orderId ? Routes.orgStoreOrder(orderId) : Routes.orgStoreOrders;
}

function hrefByType(
  n: Pick<AppNotification, 'type' | 'entityType' | 'entityId' | 'data'>,
): string | null {
  const d = n.data ?? {};
  const id = (key: string): string | undefined => pick(d, key) ?? n.entityId ?? undefined;
  const orgId = pick(d, 'organizationId');
  const isFarm = pick(d, 'organizationType') === 'FARM';

  switch (n.type as NotificationType) {
    // --- account / veterinarian ---
    case 'ACCOUNT_STATUS_CHANGED':
      return Routes.account;
    case 'VETERINARIAN_APPLICATION_SUBMITTED':
      return Routes.adminVetApplications;
    case 'VETERINARIAN_APPROVED':
    case 'VETERINARIAN_REJECTED':
      return Routes.veterinarian;

    // --- organizations / subscriptions (review side → Management) ---
    case 'ORGANIZATION_SUBMITTED':
    case 'SUBSCRIPTION_RENEWAL_REQUESTED':
      if (!orgId) return Routes.adminOrganizations;
      return isFarm ? Routes.adminFarm(orgId) : Routes.adminOrganization(orgId);
    case 'SUBSCRIPTION_EXPIRING':
    case 'SUBSCRIPTION_EXPIRED':
      if (!orgId) return Routes.organizations;
      return isFarm
        ? Routes.farmSubscriptionRenewal(orgId)
        : Routes.organizationSubscriptionRenewal(orgId);
    case 'ORGANIZATION_APPROVED':
    case 'ORGANIZATION_REJECTED':
    case 'ORGANIZATION_SUSPENDED':
    case 'ORGANIZATION_ACTIVATED':
    case 'ORGANIZATION_DEACTIVATED':
    case 'ORGANIZATION_MEMBER_ADDED':
    case 'ORGANIZATION_ROLE_CHANGED':
    case 'ORGANIZATION_SUPERVISOR_ASSIGNED':
    case 'SUBSCRIPTION_UPDATED':
    case 'SUBSCRIPTION_RENEWAL_APPROVED':
    case 'SUBSCRIPTION_RENEWAL_REJECTED':
      return orgId ? Routes.organizationDetail(orgId) : Routes.organizations;
    case 'FARM_APPOINTMENT_CREATED':
    case 'FARM_APPOINTMENT_ASSIGNED':
    case 'FARM_APPOINTMENT_DUE': {
      // The farm's own appointments screen (species from `data.farmSpecies`);
      // falls through to the organization page for legacy rows without an id.
      // Never fall back to a generic entityId: only a FARM_APPOINTMENT entity
      // is an appointment (an ORGANIZATION entityId is the org itself).
      const appointmentId =
        pick(d, 'appointmentId') ??
        (n.entityType === 'FARM_APPOINTMENT' ? (n.entityId ?? undefined) : undefined);
      if (orgId && appointmentId) {
        const species = pick(d, 'farmSpecies');
        if (species === 'SHEEP')
          return Routes.sheepFarmSectionItem(orgId, 'appointments', appointmentId);
        if (species === 'CATTLE')
          return Routes.cattleFarmSectionItem(orgId, 'appointments', appointmentId);
        return Routes.poultryFarmSectionItem(orgId, 'appointments', appointmentId);
      }
      return orgId ? Routes.organizationDetail(orgId) : Routes.organizations;
    }
    // Removed from the organization → its page is no longer readable (403);
    // the notification's details screen explains what happened instead.
    case 'ORGANIZATION_MEMBER_REMOVED':
      return null;
    case 'FARM_MEMBER_JOINED': {
      const oid = orgId ?? (n.entityType === 'ORGANIZATION' ? n.entityId : null);
      return oid ? Routes.organizationDetail(oid) : Routes.organizations;
    }
    case 'ORGANIZATION_BROADCAST':
      // A syndicate's "رسالة إلى الأعضاء" opens the syndicate, not the org directory.
      if (orgId && n.data?.audience === 'SYNDICATE_MEMBERS') return Routes.syndicateMain(orgId);
      return orgId ? Routes.organizationDiscoverDetail(orgId) : null;
    case 'VETERINARY_OFFICE_PRODUCT_ADDED': {
      const productId = id('productId');
      if (orgId && productId) return Routes.veterinaryOfficeProductDetail(orgId, productId);
      return orgId ? Routes.veterinaryOfficeDetail(orgId) : null;
    }
    case 'SYSTEM_SUPERVISOR_ASSIGNED':
      return Routes.managementHome;

    // --- traders ---
    case 'TRADER_APPLICATION_SUBMITTED':
      return Routes.adminTraderApplications;
    case 'TRADER_APPROVED':
    case 'TRADER_REJECTED':
    case 'TRADER_SUSPENDED':
    case 'TRADER_REACTIVATED':
      return Routes.marketHub;

    // --- chat / threads ---
    case 'CHAT_MESSAGE_RECEIVED': {
      // A Global Chat room has its own room screen (rules, mute, members).
      const roomId = pick(d, 'chatRoomId');
      if (roomId) return Routes.globalChatRoomThread(roomId);
      const cid = id('conversationId');
      return cid ? Routes.chatThread(cid) : Routes.chat;
    }
    case 'CONSULTATION_CREATED':
    case 'CONSULTATION_MESSAGE_RECEIVED':
    case 'CONSULTATION_CLOSED':
    case 'CONSULTATION_REOPENED': {
      const tid = id('consultationId');
      return tid ? Routes.supportThread('consultations', tid) : Routes.support('consultations');
    }
    case 'INQUIRY_CREATED':
    case 'INQUIRY_MESSAGE_RECEIVED':
    case 'INQUIRY_CLOSED':
    case 'INQUIRY_REOPENED': {
      const tid = id('inquiryId');
      return tid ? Routes.supportThread('inquiries', tid) : Routes.support('inquiries');
    }
    case 'SUPPORT_CREATED':
    case 'SUPPORT_MESSAGE_RECEIVED':
    case 'SUPPORT_CLOSED': {
      const tid = id('supportId');
      return tid
        ? Routes.supportThread('support-messages', tid)
        : Routes.support('support-messages');
    }

    // --- veterinary services ---
    case 'VET_SERVICE_LISTING_SUBMITTED':
      return Routes.adminVetServiceListings;
    case 'VET_SERVICE_REQUEST_SUBMITTED':
      return Routes.adminVetServiceRequests;
    case 'VET_SERVICE_LISTING_APPROVED':
    case 'VET_SERVICE_LISTING_REJECTED': {
      const lid = id('entityId');
      return lid ? Routes.vetServiceListing(lid) : Routes.vetServiceMy;
    }
    case 'VET_SERVICE_REQUEST_APPROVED':
    case 'VET_SERVICE_REQUEST_REJECTED': {
      const rid = id('entityId');
      return rid ? Routes.vetServiceRequest(rid) : Routes.vetServiceMy;
    }
    case 'VET_SERVICE_OFFER_ACCEPTED':
    case 'VET_SERVICE_LISTING_REQUEST_ACCEPTED': {
      const cid = pick(d, 'conversationId');
      if (cid) return Routes.vetServiceDeal(cid);
      const eid = id('entityId');
      const kind = n.type === 'VET_SERVICE_OFFER_ACCEPTED' ? 'offer' : 'listing-request';
      return eid ? Routes.vetServiceEngagement(kind, eid) : Routes.vetServiceMy;
    }
    case 'VET_SERVICE_OFFER_RECEIVED':
    case 'VET_SERVICE_OFFER_REJECTED': {
      const eid = id('entityId');
      return eid ? Routes.vetServiceEngagement('offer', eid) : Routes.vetServiceMy;
    }
    case 'VET_SERVICE_LISTING_REQUEST_RECEIVED':
    case 'VET_SERVICE_LISTING_REQUEST_REJECTED': {
      const eid = id('entityId');
      return eid ? Routes.vetServiceEngagement('listing-request', eid) : Routes.vetServiceMy;
    }
    case 'VET_SERVICE_DEAL_COMPLETED':
      return Routes.vetServiceMy;

    // --- courses & seminars ---
    case 'VET_COURSE_SUBMITTED':
      return Routes.adminVetCourses;
    case 'VET_COURSE_APPROVED':
    case 'VET_COURSE_REJECTED':
    case 'VET_COURSE_REGISTRATION_CONFIRMED':
    case 'VET_COURSE_REGISTRATION_RECEIVED':
    case 'VET_COURSE_CAPACITY_REACHED':
    case 'VET_COURSE_CANCELLED': {
      const cid = id('entityId');
      return cid ? Routes.vetCourse(cid) : Routes.vetCourseMy;
    }
    // entityId is the REGISTRATION — "my courses" lists it with its status.
    case 'VET_COURSE_REGISTRATION_APPROVED':
    case 'VET_COURSE_REGISTRATION_REJECTED':
      return Routes.vetCourseMy;

    // --- jobs ---
    case 'VET_JOB_OFFER_SUBMITTED':
      return Routes.adminVetJobOffers;
    case 'VET_JOB_SEEKER_PROFILE_SUBMITTED':
      return Routes.adminVetJobSeekers;
    case 'VET_JOB_OFFER_APPROVED':
    case 'VET_JOB_OFFER_REJECTED': {
      const oid = id('offerId');
      return oid ? Routes.vetJobOffer(oid) : Routes.vetJobMy;
    }
    case 'VET_JOB_APPLICATION_RECEIVED': {
      const oid = pick(d, 'jobOfferId');
      return oid ? Routes.vetJobOfferApplicants(oid) : Routes.vetJobMy;
    }
    case 'VET_JOB_APPLICATION_ACCEPTED': {
      const cid = pick(d, 'conversationId');
      return cid ? Routes.chatThread(cid) : Routes.vetJobMy;
    }
    case 'VET_JOB_SEEKER_PROFILE_APPROVED':
    case 'VET_JOB_SEEKER_PROFILE_REJECTED':
    case 'VET_JOB_APPLICATION_REJECTED':
      return Routes.vetJobMy;

    // --- clinic / veterinary office stores (data.store = ORGANIZATION) ---
    case 'STORE_ORDER_SUBMITTED':
    case 'STORE_ORDER_UPDATED':
      return organizationStoreOrderHref(d, id('orderId'));

    // --- platform stores ---
    case 'STORE_ORDER_PLACED': {
      const oid = id('orderId');
      if (pick(d, 'store') === 'ORGANIZATION') return organizationStoreOrderHref(d, oid);
      const pet = pick(d, 'store') === 'PET_OWNER_STORE';
      if (!oid) return pet ? Routes.adminPetStoreOrders : Routes.adminVetStoreOrders;
      return pet ? Routes.adminPetStoreOrder(oid) : Routes.adminVetStoreOrder(oid);
    }
    case 'STORE_ORDER_STATUS_CHANGED': {
      const oid = id('orderId');
      if (pick(d, 'store') === 'ORGANIZATION') return organizationStoreOrderHref(d, oid);
      const pet = pick(d, 'store') === 'PET_OWNER_STORE';
      if (!oid) return pet ? Routes.petOwnerStoreOrders : Routes.veterinarianStoreOrders;
      return pet ? Routes.petOwnerStoreOrder(oid) : Routes.veterinarianStoreOrder(oid);
    }

    // --- syndicates ---
    case 'SYNDICATE_ANNOUNCEMENT_PUBLISHED': {
      const aid = id('announcementId');
      return aid ? Routes.syndicateAnnouncementDetails(aid) : Routes.syndicates;
    }
    case 'SYNDICATE_SUBMISSION_CREATED':
      return orgId ? Routes.syndicateSubmissions(orgId) : Routes.syndicates;
    case 'SYNDICATE_SUBMISSION_RESPONDED':
      return Routes.syndicateMy;
    case 'SYNDICATE_MEMBER_REGISTERED':
      return orgId ? Routes.syndicateMembers(orgId) : Routes.syndicates;

    // --- animal publications / transfers ---
    case 'PUBLICATION_SUBMITTED': {
      // Opens the combined admin section on the submitted listing's tab.
      const kind = pick(d, 'kind');
      return kind
        ? `${Routes.adminAnimalPublications}?kind=${encodeURIComponent(kind)}`
        : Routes.adminAnimalPublications;
    }
    case 'PUBLICATION_APPROVED':
    case 'PUBLICATION_REJECTED':
    case 'PUBLICATION_ADOPTION_REQUESTED':
    case 'PUBLICATION_MATING_REQUESTED':
    case 'PUBLICATION_SIGHTING_REPORTED': {
      const pid = id('publicationId');
      const kind =
        PUBLICATION_KIND[pick(d, 'kind') ?? ''] ??
        (n.type === 'PUBLICATION_MATING_REQUESTED'
          ? 'mating'
          : n.type === 'PUBLICATION_SIGHTING_REPORTED'
            ? 'lost'
            : n.type === 'PUBLICATION_ADOPTION_REQUESTED'
              ? 'adoption'
              : null);
      if (!pid || !kind) return Routes.pets;
      return Routes.publicationDetail(kind, pid);
    }
    case 'TRANSFER_REQUEST_RECEIVED':
    case 'TRANSFER_REQUEST_ACCEPTED':
    case 'TRANSFER_REQUEST_REJECTED':
      return Routes.petTransferRequests;

    // --- clinic appointments (either side — `audience` disambiguates) ---
    case 'CLINIC_APPOINTMENT_REQUESTED':
    case 'CLINIC_APPOINTMENT_CONFIRMED':
    case 'CLINIC_APPOINTMENT_REJECTED':
    case 'CLINIC_APPOINTMENT_RESCHEDULE_PROPOSED':
    case 'CLINIC_APPOINTMENT_CANCELLED':
    case 'CLINIC_APPOINTMENT_COMPLETED':
    case 'CLINIC_APPOINTMENT_CREATED':
    case 'CLINIC_APPOINTMENT_REMINDER': {
      const clinicSide =
        pick(d, 'audience') === 'CLINIC' || n.type === 'CLINIC_APPOINTMENT_REQUESTED';
      if (clinicSide) {
        return orgId ? Routes.clinicDashboardAppointments(orgId) : Routes.organizations;
      }
      const aid = id('appointmentId');
      return aid ? Routes.petOwnerAppointment(aid) : Routes.petOwnerAppointments;
    }

    // --- Clinic Dashboard V36: breeders / fields ---
    // The linked account / field owner (linking is immediate) → that clinic's
    // card; without a relation id → "عياداتي" / "عيادات الحقل".
    case 'CLINIC_LINK_REQUESTED': {
      const rid = id('relationId');
      if (rid) return Routes.myClinicRelation(rid) as never;
      const fieldKind = pick(d, 'kind') === 'FIELD';
      return Routes.myClinics(
        fieldKind ? 'FIELD' : 'BREEDER',
        fieldKind ? (id('farmOrganizationId') ?? undefined) : undefined,
      ) as never;
    }
    // The clinic → that breeder / field profile (the screen re-authorizes).
    case 'CLINIC_LINK_ACCEPTED':
    case 'CLINIC_LINK_DECLINED':
    case 'CLINIC_CLIENT_LEFT': {
      const rid = id('relationId');
      return orgId && rid ? (Routes.clinicClientDetail(orgId, rid) as never) : Routes.organizations;
    }

    // The farm owner allowed / withdrew "إدارة الحقل" → the clinic's field file.
    case 'CLINIC_FIELD_MANAGE_CHANGED': {
      const rid = id('relationId');
      return orgId && rid ? (Routes.clinicClientDetail(orgId, rid) as never) : Routes.organizations;
    }
    // A comment on a clinic post → "إدارة المنشورات" (re-authorized there).
    case 'ORGANIZATION_POST_COMMENTED':
      return orgId ? (Routes.clinicDashboardPosts(orgId) as never) : Routes.organizations;
    // The clinic replied to the user's comment → that post on the clinic profile.
    case 'ORGANIZATION_POST_COMMENT_REPLIED': {
      const pid = id('postId');
      return orgId && pid
        ? (Routes.clinicPost(orgId, pid) as never)
        : orgId
          ? (Routes.clinicPosts(orgId) as never)
          : Routes.organizations;
    }

    // Client accounts — offices (V47 / V17) and the client's debt section.
    case 'OFFICE_LINK_REQUESTED': {
      const rid = id('relationId');
      return rid ? (Routes.myClinicRelation(rid) as never) : (Routes.myOffices() as never);
    }
    case 'OFFICE_LINK_ACCEPTED':
    case 'OFFICE_LINK_DECLINED':
    case 'OFFICE_CUSTOMER_LEFT': {
      const rid = id('relationId');
      return orgId && rid
        ? (Routes.officeCustomerDetail(orgId, rid) as never)
        : Routes.organizations;
    }
    // A new posting on the client's account → their "الديون" (re-authorized there).
    case 'CLIENT_ACCOUNT_UPDATED':
    // "موعد تسديد" — the client's own debt reached its due date.
    case 'CLIENT_ACCOUNT_DUE': {
      const rid = id('relationId');
      return rid ? (Routes.myAccount(rid) as never) : (Routes.myClinics('BREEDER') as never);
    }

    // "تسديد مستحق" — staff: that client's debt page (re-authorized there).
    case 'CLIENT_ACCOUNT_DUE_ORG': {
      const cid = id('clientId');
      return orgId && cid ? (Routes.orgClientAccount(orgId, cid) as never) : Routes.organizations;
    }

    // Part 2: a clinic shared a record → that section of the relation (the
    // screen re-checks the relation; a former client sees "not shared").
    case 'CLINIC_RECORD_SHARED': {
      const rid = id('relationId');
      const section = pick(d, 'section');
      if (rid && section) return Routes.myClinicRecords(rid, section) as never;
      return rid ? (Routes.myClinicRelation(rid) as never) : (Routes.myClinics('BREEDER') as never);
    }

    // Clinic veterinary care → the owner's Pet Details, where the per-section
    // "new" badges point at what changed (the screen re-checks ownership).
    case 'VACCINATION_ADDED':
    case 'VACCINATION_DUE':
    case 'REMINDER_ADDED':
    case 'REMINDER_DUE':
    case 'MEDICAL_RECORD_ADDED': {
      const animalId = pick(d, 'animalId');
      return animalId ? Routes.petDetail(animalId) : Routes.pets;
    }

    case 'CONTENT_PUBLISHED':
    case 'ADMIN_ANNOUNCEMENT':
    default:
      return null;
  }
}

/**
 * Where tapping a notification goes — the ONE routing rule shared by the inbox
 * card (`useOpenNotification`) and a push tap (`NotificationsGate`):
 *
 * - a message (admin / organization broadcast — the text IS the content, it is
 *   stored nowhere else), or any notification without an in-app destination
 *   → its details screen (when the row id is known);
 * - otherwise → the related entity (`notificationHref`);
 * - an id-less push without a destination → the inbox.
 */
export function notificationDestination(
  n: Pick<AppNotification, 'type' | 'entityType' | 'entityId' | 'data'> & { id?: string | null },
): string {
  const isMessage = AUTHOR_TEXT_TYPES.has(n.type) || n.data?.source === 'ADMIN';
  const href = notificationHref(n);
  if (n.id && (isMessage || !href)) return Routes.notificationDetail(n.id);
  return href ?? Routes.notifications;
}

/** Display name of a notification's sender ("From: …"). */
export function notificationSourceName(
  source: NotificationSource,
  t: TFunction<'notifications'>,
): string {
  switch (source.kind) {
    case 'ADMIN':
      return t('source.ADMIN');
    case 'ORGANIZATION':
    case 'USER':
      return source.name;
    default:
      return t('source.SYSTEM');
  }
}

/**
 * The admin-managed video link on an acceptance notification (registration /
 * approval), resolved server-side into `data.videoUrl`. Only http(s) links are
 * ever opened.
 */
export function notificationVideoUrl(n: Pick<AppNotification, 'data'>): string | null {
  const url = n.data?.videoUrl;
  return typeof url === 'string' && isHttpUrl(url) ? url : null;
}
