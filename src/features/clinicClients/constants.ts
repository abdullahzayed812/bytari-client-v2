import type { IconName } from '@/components/content';
import type { ColorTokens } from '@/theme';

import type { ClinicClientKind, ClinicClientSectionKey, SectionSetting } from './types';

export type SectionTone = { surface: keyof ColorTokens; accent: keyof ColorTokens };
const blue: SectionTone = { surface: 'dashboardBlueSurface', accent: 'dashboardBlueAccent' };
const mint: SectionTone = { surface: 'dashboardMintSurface', accent: 'dashboardMintAccent' };
const amber: SectionTone = { surface: 'dashboardAmberSurface', accent: 'dashboardAmberAccent' };
const rose: SectionTone = { surface: 'dashboardRoseSurface', accent: 'dashboardRoseAccent' };
const violet: SectionTone = { surface: 'dashboardVioletSurface', accent: 'dashboardVioletAccent' };

/** Icon + colour per section (design data-kind colours mapped to the dashboard tones). */
export const SECTION_META: Record<ClinicClientSectionKey, { icon: IconName; tone: SectionTone }> = {
  contact: { icon: 'call-outline', tone: mint },
  vacc: { icon: 'eyedrop-outline', tone: blue },
  treat: { icon: 'medkit-outline', tone: violet },
  debt: { icon: 'wallet-outline', tone: amber },
  animals: { icon: 'paw-outline', tone: amber },
  exam: { icon: 'pulse-outline', tone: mint },
  lab: { icon: 'flask-outline', tone: blue },
  appoint: { icon: 'calendar-outline', tone: violet },
  remind: { icon: 'notifications-outline', tone: amber },
  rx: { icon: 'clipboard-outline', tone: blue },
  files: { icon: 'folder-outline', tone: amber },
  notes: { icon: 'document-text-outline', tone: rose },
  finitems: { icon: 'cube-outline', tone: blue },
  finreceipts: { icon: 'receipt-outline', tone: violet },
  finpay: { icon: 'cash-outline', tone: amber },
  finstatement: { icon: 'list-outline', tone: mint },
  finbill: { icon: 'receipt-outline', tone: violet },
  owner_payments: { icon: 'wallet-outline', tone: amber },
  owner_info: { icon: 'business-outline', tone: mint },
  owner_catalog: { icon: 'storefront-outline', tone: violet },
  owner_alerts: { icon: 'notifications-outline', tone: rose },
  owner_orders: { icon: 'clipboard-outline', tone: amber },
};

/** Viewer sections an office customer sees under the office's name (V17). */
type OfficeWorded = 'owner_info' | 'owner_catalog';
const isOfficeWorded = (key: ClinicClientSectionKey): key is OfficeWorded =>
  key === 'owner_info' || key === 'owner_catalog';

/** The `clinicClients` i18n key of a section's label; `office` = the seller is an office. */
export function sectionLabelKey(
  key: ClinicClientSectionKey,
  office = false,
): `sections.${ClinicClientSectionKey}` | `sectionsOffice.${OfficeWorded}` {
  return office && isOfficeWorded(key) ? `sectionsOffice.${key}` : `sections.${key}`;
}

/** Viewer-only sections — never a clinic tile or shortcut. */
export const OWNER_ONLY_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'owner_payments',
  'owner_info',
  'owner_catalog',
  'owner_alerts',
  'owner_orders',
]);

/** Mirrors the server lock list (the server re-enforces it on save and read). */
export const LOCKED_SECTIONS: Record<ClinicClientKind, ReadonlySet<ClinicClientSectionKey>> = {
  BREEDER: new Set([
    'animals',
    'vacc',
    'treat',
    'exam',
    'lab',
    'rx',
    'files',
    'notes',
    'finpay',
    'finbill',
  ]),
  FIELD: new Set(['notes', 'finpay', 'finbill']),
  CUSTOMER: new Set([
    'animals',
    'vacc',
    'treat',
    'exam',
    'lab',
    'rx',
    'files',
    'notes',
    'remind',
    'finpay',
    'finbill',
  ]),
};

export const MAX_QUICK_SECTIONS = 4;

/**
 * Sections whose screens exist in this build. The rest (medical records,
 * finance) arrive with their backend slices; until then they are not shown as
 * tiles — never a placeholder that does nothing. Settings still list every
 * section so the clinic can configure them ahead of time.
 */
export const CLINIC_IMPLEMENTED_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'contact',
  // Part 2 — medical record sections.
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
  // Client accounts — "الديون", "تسجيل تسديد", "كشف الحساب".
  'debt',
  'finpay',
  'finstatement',
  // Sales — "المواد المباعة", "الوصولات".
  'finitems',
  'finreceipts',
]);
export const VIEWER_IMPLEMENTED_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'contact',
  'owner_info',
  'owner_catalog',
  'owner_orders',
  // Part 2 — shared record sections (notes are never shared).
  'vacc',
  'treat',
  'animals',
  'exam',
  'lab',
  'appoint',
  'remind',
  'rx',
  'files',
  // Client accounts — the client's debts, payments and statement.
  'debt',
  'owner_payments',
  'finstatement',
  // Sales — the client's receipts and the materials on them ("المواد").
  'finreceipts',
  'finitems',
  // "الإشعارات" — this clinic's / office's alerts to the client.
  'owner_alerts',
]);

/** Sales sections: opened by the sales screens (and gated by `sale.read`). */
export const SALES_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'finitems',
  'finreceipts',
]);

/** Account sections: opened by the client-accounts screens (and gated by `client.account.read`). */
export const ACCOUNT_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'debt',
  'finpay',
  'finstatement',
  'owner_payments',
]);

/**
 * Clinic-side tiles: active, not viewer-only, implemented — and, when a
 * predicate is given, readable by the caller (a record section the member may
 * not read is not shown as a dead tile).
 */
export function clinicTiles(
  sections: SectionSetting[],
  canOpen?: (key: ClinicClientSectionKey) => boolean,
): SectionSetting[] {
  return sections.filter(
    (s) =>
      s.active &&
      !OWNER_ONLY_SECTIONS.has(s.key) &&
      CLINIC_IMPLEMENTED_SECTIONS.has(s.key) &&
      (!canOpen || canOpen(s.key)),
  );
}

/** Viewer tiles: what the server shared, limited to implemented screens. */
export function viewerTiles(sections: SectionSetting[]): SectionSetting[] {
  return sections.filter((s) => VIEWER_IMPLEMENTED_SECTIONS.has(s.key));
}

/** Collapsed-card shortcuts (≤4); falls back to the first tiles when none are starred. */
export function quickTiles(tiles: SectionSetting[]): SectionSetting[] {
  const starred = tiles.filter((s) => s.quick);
  return (starred.length > 0 ? starred : tiles).slice(0, MAX_QUICK_SECTIONS);
}
