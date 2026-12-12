import { clinicTiles } from '@/features/clinicClients/constants';
import type { ClinicClientSectionKey, SectionSetting } from '@/features/clinicClients/types';

/** Office customer sections with a screen in this build (sales / receipts are a later phase). */
const OFFICE_SECTIONS: ReadonlySet<ClinicClientSectionKey> = new Set([
  'contact',
  'debt',
  'finpay',
  'finstatement',
]);

export interface OfficeTileCaps {
  canViewAccounts: boolean;
  canPay: boolean;
}

/** Whether a section tile is shown to this member (UI only; the server re-checks). */
export function canOpenOfficeSection(key: ClinicClientSectionKey, caps: OfficeTileCaps): boolean {
  if (!OFFICE_SECTIONS.has(key)) return false;
  if (key === 'finpay') return caps.canPay;
  if (key === 'debt' || key === 'finstatement') return caps.canViewAccounts;
  return true;
}

export function officeTiles(sections: SectionSetting[], caps: OfficeTileCaps): SectionSetting[] {
  return clinicTiles(sections, (key) => canOpenOfficeSection(key, caps));
}
