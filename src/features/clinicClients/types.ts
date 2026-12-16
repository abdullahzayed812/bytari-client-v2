/**
 * Clinic Dashboard V36 — breeders ("المربون") + fields ("الحقول") and the
 * client viewers ("عياداتي" / "عيادات الحقل"). Mirrors
 * `server/src/modules/clinic-clients/domain/clinic-client.types.ts`.
 *
 *   /organizations/:organizationId/clinic-clients*   (clinic side)
 *   /me/clinic-relations*                            (client side)
 */
export type ClinicClientKind = 'BREEDER' | 'FIELD' | 'CUSTOMER';
/** V47 office customer "نوع المستخدم" (CUSTOMER only). */
export const OFFICE_CUSTOMER_TYPES = [
  'VETERINARIAN',
  'FIELD_OWNER',
  'BREEDER',
  'VET_OFFICE',
  'OTHER',
] as const;
export type OfficeCustomerType = (typeof OFFICE_CUSTOMER_TYPES)[number];
export type ClinicClientLinkStatus = 'UNLINKED' | 'PENDING' | 'LINKED' | 'DECLINED' | 'LEFT';
export type ClinicClientArchiveReason = 'CLINIC' | 'CLIENT_LEFT' | 'LINK_DECLINED';

export const CLINIC_CLIENT_SECTION_KEYS = [
  'contact',
  'vacc',
  'treat',
  'debt',
  'animals',
  'exam',
  'lab',
  'appoint',
  'remind',
  'rx',
  'files',
  'notes',
  'finitems',
  'finreceipts',
  'finpay',
  'finstatement',
  'finbill',
  'owner_payments',
  'owner_info',
  'owner_catalog',
  'owner_alerts',
  'owner_orders',
] as const;
export type ClinicClientSectionKey = (typeof CLINIC_CLIENT_SECTION_KEYS)[number];

export interface SectionSetting {
  key: ClinicClientSectionKey;
  active: boolean;
  quick: boolean;
  shared: boolean;
}

export type SectionSettingsScope = 'one' | 'all' | 'future' | 'allfuture';

export interface ClinicClient {
  id: string;
  kind: ClinicClientKind;
  displayName: string;
  phone: string | null;
  address: string | null;
  animalTypes: string | null;
  /** CUSTOMER only — the office's "نوع المستخدم". */
  customerType?: OfficeCustomerType | null;
  /** Internal — clinic only. */
  clinicNote: string | null;
  photoUrl: string | null;
  linkStatus: ClinicClientLinkStatus;
  /** `publicCode` ("ID: …") only while LINKED. */
  linkedUser: { id: string; name: string; publicCode?: string | null } | null;
  /** Chat target (linked account / field owner) — only while LINKED. */
  contactUserId: string | null;
  farm: { id: string; name: string; publicCode: string; species: string | null } | null;
  /** FIELD only: the farm owner allows this clinic's vets to manage the field ("إدارة الحقل"). */
  fieldManageAllowed?: boolean;
  archivedAt: string | null;
  archiveReason: ClinicClientArchiveReason | null;
  sections: SectionSetting[];
  sectionsCustomized: boolean;
  createdAt: string;
}

export interface ClinicClientListPage {
  items: ClinicClient[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface CreateBreederInput {
  displayName: string;
  phone: string;
  address: string;
  animalTypes: string;
  clinicNote?: string | null;
}
export type UpdateClinicClientInput = Partial<CreateBreederInput>;

export interface ExistingRelationRef {
  id: string;
  linkStatus: ClinicClientLinkStatus;
  archived: boolean;
}

/**
 * Why an ID lookup found nothing it can add (server `miss`): an ID of ANOTHER
 * kind (a field / pet ID typed as an account, the farm's STAFF join code typed
 * as a field ID), an inactive farm, an account that may not be added here (the
 * owner / a member), or no such ID at all.
 */
export type LookupMiss =
  | { reason: 'WRONG_KIND'; kind: 'pet' | 'account' | 'field' | 'farmJoin' }
  | { reason: 'NOT_FOUND' | 'NOT_ELIGIBLE' | 'NOT_ACTIVE' };

export interface AccountLookupResult {
  /** `publicCode` = the account's permanent ID, so staff can confirm the match. */
  account: { id: string; name: string; publicCode?: string | null } | null;
  existing: ExistingRelationRef | null;
  miss?: LookupMiss;
}

export interface FarmLookupResult {
  farm: {
    id: string;
    name: string;
    publicCode: string;
    species: string | null;
  } | null;
  existing: ExistingRelationRef | null;
  miss?: LookupMiss;
}

/** The clinic as the client sees it. Only shared, unlocked sections. */
export interface ClientRelation {
  relationId: string;
  kind: ClinicClientKind;
  linkStatus: ClinicClientLinkStatus;
  clinic: {
    id: string;
    name: string;
    address: string | null;
    phone: string | null;
    logoUrl: string | null;
    /** CLINIC or VETERINARY_OFFICE. */
    type?: string;
  };
  farm: { id: string; name: string; publicCode: string } | null;
  /** FIELD only — the owner's "allow the clinic to manage the field" switch. */
  fieldManageAllowed?: boolean;
  sections: SectionSetting[];
  requestedAt: string | null;
  leftAt: string | null;
  previous: boolean;
}

/** `POST …/clinic-clients/:id/manage-field` — the vet is now (or already was) a farm member. */
export interface ManageFieldResult {
  farmOrganizationId: string;
  species: string | null;
  roleKey: string;
  alreadyMember: boolean;
}

export interface MyFarm {
  id: string;
  name: string;
  publicCode: string;
  species: string | null;
  status: string;
}

// ---------------------------------------------------------------------------
// Part 2 — breeder / field medical records. Mirrors
// `server/src/modules/clinic-clients/domain/clinic-record.types.ts`.
//   /organizations/:organizationId/clinic-clients/:clientId/records*  (clinic)
//   /organizations/:organizationId/clinic-medical/{labs,due}           (clinic)
//   /me/clinic-relations/:relationId/records*                          (client, read-only)
// ---------------------------------------------------------------------------

export const CLINIC_RECORD_SECTIONS = [
  'vacc',
  'treat',
  'animals',
  'exam',
  'lab',
  'appoint',
  'remind',
  'rx',
  'files',
  'notes',
] as const satisfies readonly ClinicClientSectionKey[];
export type ClinicRecordSection = (typeof CLINIC_RECORD_SECTIONS)[number];
export type ClinicRecordEntryMode = 'FULL' | 'QUICK';
export type SectionData = Record<string, string | number>;

export interface RecordAttachment {
  name: string | null;
  mimeType: string;
  size: number;
}

export interface ClinicRecord {
  id: string;
  clientId: string;
  section: ClinicRecordSection;
  entryMode: ClinicRecordEntryMode;
  title: string;
  details: string | null;
  date: string;
  time: string | null;
  reminderDate: string | null;
  status: string | null;
  headCount: number | null;
  animal: { recordId: string | null; label: string | null } | null;
  data: SectionData;
  shared: boolean;
  attachment: RecordAttachment | null;
  createdBy: { userId: string | null; name: string };
  createdAt: string;
  updatedAt: string;
  edited: boolean;
  version: number;
}

export interface ViewerRecord {
  id: string;
  section: ClinicRecordSection;
  entryMode: ClinicRecordEntryMode;
  title: string;
  details: string | null;
  date: string;
  time: string | null;
  reminderDate: string | null;
  status: string | null;
  headCount: number | null;
  animalLabel: string | null;
  data: SectionData;
  attachment: RecordAttachment | null;
  createdByName: string;
  createdAt: string;
  /** An unfinished lab result: the test is shown, the values / report are not. */
  resultWithheld: boolean;
}

export interface SectionStats {
  total: number;
  shared: number;
  withAttachment: number;
  headCount: number;
  upcomingDoses: number;
  active: number;
  upcoming: number;
  completed: number;
  pending: number;
  important: number;
}

export interface RecordPage<T> {
  items: T[];
  stats: SectionStats;
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface RecordWriteInput {
  title?: string;
  details?: string | null;
  date?: string;
  time?: string | null;
  reminderDate?: string | null;
  status?: string | null;
  headCount?: number | null;
  animalRecordId?: string | null;
  animalLabel?: string | null;
  data?: Record<string, string | number | null>;
  shared?: boolean;
  attachment?: { storageKey: string; name?: string | null } | null;
}

export interface RecordCreateInput extends RecordWriteInput {
  section: ClinicRecordSection;
  entryMode: ClinicRecordEntryMode;
  clientRequestId: string;
  title: string;
  date: string;
  shared: boolean;
}

export interface ClinicLabRow {
  id: string;
  client: { id: string; kind: ClinicClientKind; name: string; archived: boolean };
  title: string;
  date: string;
  status: string | null;
  animalLabel: string | null;
  hasAttachment: boolean;
}

export interface ClinicDueRow {
  id: string;
  section: 'appoint' | 'remind';
  client: { id: string; kind: ClinicClientKind; name: string };
  title: string;
  date: string;
  time: string | null;
  status: string | null;
}

export interface ViewerSectionCounter {
  section: ClinicRecordSection;
  unread: number;
  due: number;
  /** Records the viewer can see in the section (older servers omit it). */
  total?: number;
}

export interface AttachmentLink {
  url: string;
  name: string | null;
  mimeType: string;
  expiresInSeconds: number;
}
