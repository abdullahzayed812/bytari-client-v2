import { clinicTiles } from '@/features/clinicClients/constants';
import type { ClinicClientSectionKey, SectionSetting } from '@/features/clinicClients/types';

/** Office customer sections with a screen in this build. */
export const OFFICE_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'contact',
  'debt',
  'finpay',
  'finstatement',
  'finitems',
  'finreceipts',
  // Slice C — "المواعيد والتذكيرات" / "الملاحظات" (office.customer.read, as the profile).
  'appoint',
  'notes',
]);

export interface OfficeTileCaps {
  canViewAccounts: boolean;
  canPay: boolean;
  /** `sale.read` — "المواد المباعة" / "الوصولات". */
  canViewSales?: boolean;
}

/** Whether a section tile is shown to this member (UI only; the server re-checks). */
export function canOpenOfficeSection(key: ClinicClientSectionKey, caps: OfficeTileCaps): boolean {
  if (!OFFICE_SECTIONS.has(key)) return false;
  if (key === 'finpay') return caps.canPay;
  if (key === 'debt' || key === 'finstatement') return caps.canViewAccounts;
  if (key === 'finitems' || key === 'finreceipts') return Boolean(caps.canViewSales);
  return true;
}

export function officeTiles(sections: SectionSetting[], caps: OfficeTileCaps): SectionSetting[] {
  return clinicTiles(sections, (key) => canOpenOfficeSection(key, caps));
}

/**
 * Sections an office can customize for its customers: its own tiles plus the
 * customer-only ones the customer interface implements ("تخصيص الأيقونات").
 */
const OFFICE_VIEWER_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'owner_payments',
  'owner_info',
  'owner_catalog',
  'owner_alerts',
  'owner_orders',
]);

export function isOfficeCustomizable(key: ClinicClientSectionKey): boolean {
  return OFFICE_SECTIONS.has(key) || OFFICE_VIEWER_SECTIONS.has(key);
}
