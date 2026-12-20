/**
 * Consultations & Inquiries contract — Mobile Phase 13. Mirrors
 * `server/src/modules/consultations` EXACTLY (`thread.constants.ts`,
 * `thread.types.ts`, `thread.schemas.ts`, OpenAPI `phase13`) — one thread
 * kernel, two kinds.
 *
 *   Consultation — any authenticated user; optional `animalId` (must be an
 *     animal the caller currently owns).
 *   Inquiry — an APPROVED veterinarian only; never has an animal.
 *
 * Access: CREATOR = `createdByUserId`; RESPONDER = ADMIN, or an ACTIVE
 * CONSULTATION / INQUIRY **system-supervisor** domain assignment who is an
 * approved vet. No relationship → 404. Every mutation is backend-authorised.
 *
 * Image attachments: CONSULTATION / INQUIRY only, and only on the thread's
 * FIRST message — the client presigns each photo against
 * `POST /<slug>/attachments/upload-url`, uploads it straight to R2, then sends
 * the returned storage keys as `imageKeys` on create. SUPPORT has no
 * attachment capability (`maxAttachmentImages: 0`); follow-up messages are
 * body-only for every kind.
 *
 * Consultations may name a GENERIC `animalType` (any animal, owned or not —
 * the vet-services vocabulary); inquiries carry a `category`. List/detail
 * DTOs carry `preview` — the start of the opening message, used as the card
 * title (threads have no separate title field).
 *
 * NOT in the backend (documented in MOBILE_ARCHITECTURE.md, never mocked):
 * attachments on FOLLOW-UP messages, message edit/delete by the user, search,
 * admin status-change or supervisor reassignment endpoints, reopening a
 * CLOSED thread.
 *
 * A thread is OPEN and freely writable by the creator by default. Only a
 * responder CLOSING it, or manually muting the creator (`POST /:id/block`),
 * stops them. CONSULTATION / INQUIRY may get one automatic AI reply on
 * creation (admin-toggled); SUPPORT never does.
 */

import type { VetServiceAnimalType } from '@/features/vetServices/types';

export const THREAD_KINDS = ['CONSULTATION', 'INQUIRY', 'SUPPORT'] as const;
export type ThreadKind = (typeof THREAD_KINDS)[number];

export const THREAD_STATUSES = ['OPEN', 'CLOSED'] as const;
export type ThreadStatus = (typeof THREAD_STATUSES)[number];

/** Who a message came from. `senderUserId` is `null` for AI / SYSTEM. */
export const MESSAGE_SOURCES = ['USER', 'SUPERVISOR', 'ADMIN', 'AI', 'SYSTEM'] as const;
export type MessageSource = (typeof MESSAGE_SOURCES)[number];

/** Consultation animal types — the SAME vocabulary as vet services (backend `VET_SERVICE_ANIMAL_TYPES`). */
export { VET_SERVICE_ANIMAL_TYPES as CONSULTATION_ANIMAL_TYPES } from '@/features/vetServices/types';
export type ConsultationAnimalType = VetServiceAnimalType;

/** Backend `INQUIRY_CATEGORIES`. */
export const INQUIRY_CATEGORIES = [
  'EMERGENCY',
  'GENERAL',
  'SURGERY',
  'MEDICATION',
  'DISEASES',
  'NUTRITION',
  'OTHER',
] as const;
export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number];

/** Backend `MAX_MESSAGE_IMAGES` — the per-thread cap on first-message photos. */
export const MAX_THREAD_IMAGES = 6;

export const THREAD_KIND_SLUGS = ['consultations', 'inquiries', 'support-messages'] as const;
export type ThreadKindSlug = (typeof THREAD_KIND_SLUGS)[number];

export interface Thread {
  id: string;
  kind: ThreadKind;
  status: ThreadStatus;
  createdByUserId: string;
  /** Consultations only; always `null` for inquiries. */
  animalId: string | null;
  /** Consultations only — generic animal type. Absent on responses from an older backend. */
  animalType?: ConsultationAnimalType | null;
  /** Inquiries only. */
  category?: InquiryCategory | null;
  /** Start of the opening message — the card "title". `null` if that message was deleted. */
  preview?: string | null;
  /** A responder has muted the creator (the thread stays OPEN). */
  senderBlocked: boolean;
  aiResponded: boolean;
  /**
   * An Admin reopened the thread: while OPEN the AI keeps answering the
   * creator's messages without auto-closing, until it is closed again.
   */
  aiContinued?: boolean;
  /**
   * This conversation's own AI instruction — present only for an AI manager
   * (`ai.settings.manage`); never sent to the creator or a supervisor.
   */
  aiInstruction?: string | null;
  /** ISO datetime or `null`. */
  lastMessageAt: string | null;
  closedAt: string | null;
  /**
   * Admin / supervisor queue only: the creator wrote something the responder
   * team has not opened yet ("جديد"). Absent on the creator's own lists.
   */
  responderUnread?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ThreadMessage {
  id: string;
  threadId: string;
  /** `null` for AI / SYSTEM messages. */
  senderUserId: string | null;
  source: MessageSource;
  /** `null` for a soft-deleted message. */
  body: string | null;
  /**
   * Resolved attachment URLs (public CDN or short-lived signed R2 GET) — the
   * raw storage key never leaves the server. `[]` for messages with no photos
   * and for every SUPPORT message.
   */
  imageUrls: string[];
  deletedAt: string | null;
  createdAt: string;
}

// --- request payloads (client sends ONLY these fields) --------------

export interface CreateConsultationInput {
  body: string;
  animalId?: string | null;
  animalType?: ConsultationAnimalType | null;
  /** Storage keys from `POST /consultations/attachments/upload-url`. Max {@link MAX_THREAD_IMAGES}. */
  imageKeys?: string[];
}
export interface CreateInquiryInput {
  body: string;
  category: InquiryCategory;
  /** Storage keys from `POST /inquiries/attachments/upload-url`. Max {@link MAX_THREAD_IMAGES}. */
  imageKeys?: string[];
}
/** "تواصل معنا" — a support message to the administration. Body only. */
export interface CreateSupportInput {
  body: string;
}
export interface SendMessageInput {
  /** May be empty when the message carries at least one image. */
  body: string;
  /** Storage keys from `POST /<slug>/attachments/upload-url` (any thread kind, SUPPORT included). */
  imageKeys?: string[];
}

export interface ThreadListFilter {
  page: number;
  pageSize: number;
  status?: ThreadStatus;
  /** Inquiries only. */
  category?: InquiryCategory;
}
export interface AdminThreadListFilter extends ThreadListFilter {
  /** Filter by creator (admin / supervisor list only). */
  createdBy?: string;
  /** Only threads new to the responder team. */
  unread?: boolean;
  /** Sender name / email / phone, thread id, or message text. */
  search?: string;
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

// --- AI settings (admin only — `/admin/ai-settings`) ---------------
export interface AiSettings {
  consultationAiEnabled: boolean;
  inquiryAiEnabled: boolean;
  /** Admin's fixed instruction sent to the AI (server-side only); `null` = none. */
  consultationAiInstruction?: string | null;
  inquiryAiInstruction?: string | null;
}
export interface UpdateAiSettingsInput {
  consultationAiEnabled?: boolean;
  inquiryAiEnabled?: boolean;
  consultationAiInstruction?: string | null;
  inquiryAiInstruction?: string | null;
}
