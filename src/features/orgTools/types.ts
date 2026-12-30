import type {
  DoseConcUnit,
  DoseInputs,
  DoseMode,
  DoseResult,
  DoseRule,
} from '@/features/doseCalculator/dose';
import type { ReceiptCurrency, ReceiptTheme } from '@/features/sales/types';

export type { ReceiptTheme };

export interface Page<T> {
  items: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

/** "سجل الحسابات" — an immutable snapshot the server re-computed. */
export interface DoseCalculation {
  id: string;
  itemId: string | null;
  itemName: string;
  batchNo: string | null;
  expiryDate: string | null;
  mode: DoseMode;
  species: string;
  rule: DoseRule;
  concentration: string | null;
  concUnit: DoseConcUnit | null;
  inputs: DoseInputs;
  result: DoseResult;
  createdByName: string;
  createdAt: string;
}

export interface SaveDoseInput {
  itemId: string;
  batchId?: string | null;
  mode: DoseMode;
  ruleIndex: number;
  inputs: DoseInputs;
  clientRequestId: string;
}

export type ReceiptTemplate = ReceiptTheme['template'];

export interface ReceiptSettingsInput {
  template: ReceiptTemplate;
  lineColor: string;
  secondaryColor: string;
  softColor: string;
  bgColor: string;
  /** "عملة الوصل" — omitted = keep. */
  currency?: ReceiptCurrency;
  /** Omitted = keep; null = back to the organization logo. */
  logoKey?: string | null;
}

export interface Activity {
  id: string;
  actorUserId: string | null;
  actorName: string;
  actorIsOwner: boolean;
  action: string;
  entityType: string;
  subject: string | null;
  details: Record<string, string | number>;
  createdAt: string;
}

export interface ActivityActor {
  userId: string;
  name: string;
  isOwner: boolean;
}

export type OfficeEntryKind = 'DATE' | 'NOTE';

export interface OfficeEntry {
  id: string;
  clientId: string;
  clientName?: string;
  kind: OfficeEntryKind;
  quick: boolean;
  title: string;
  details: string | null;
  date: string;
  time: string | null;
  reminderDate: string | null;
  reminderDue: boolean;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface OfficeEntryInput {
  title: string;
  details?: string | null;
  date: string;
  time?: string | null;
  reminderDate?: string | null;
}

export const JOURNAL_KINDS = [
  'SALE',
  'SALE_RETURN',
  'CLIENT_PAYMENT',
  'PURCHASE',
  'PURCHASE_RETURN',
  'SUPPLIER_PAYMENT',
  'EXPENSE',
] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

/** "السجلات" — one recorded money movement. */
export interface JournalEntry {
  kind: JournalKind;
  id: string;
  date: string;
  number: number | null;
  party: string | null;
  description: string | null;
  amount: string;
  refId: string | null;
  reversed: boolean;
  createdByName: string;
  createdAt: string;
}
