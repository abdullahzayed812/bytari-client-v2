/**
 * Client accounts, debt ledger & collections — mirrors
 * `server/src/modules/client-accounts/domain/client-account.types.ts`.
 *
 *   /organizations/:organizationId/client-accounts*   (clinic / office side)
 *   /me/client-accounts/:relationId*                  (the client's own view)
 *
 * Money is whole Iraqi dinars carried as decimal STRINGS end to end — never a
 * JS float. Totals are computed by the server; the app only formats them.
 */
export type EntryType = 'CHARGE' | 'PAYMENT' | 'REVERSAL';
export type EntryEffect = 'DEBIT' | 'CREDIT';
export type AccountClientKind = 'BREEDER' | 'FIELD' | 'CUSTOMER';

export interface AccountEntry {
  id: string;
  type: EntryType;
  effect: EntryEffect;
  amount: string;
  currency: 'IQD';
  entryDate: string;
  description: string | null;
  /** Staff-only — never sent to the client. */
  internalNote: string | null;
  reversesEntryId: string | null;
  reversedByEntryId: string | null;
  createdByName: string;
  createdAt: string;
}

export interface ViewerEntry {
  id: string;
  type: EntryType;
  effect: EntryEffect;
  amount: string;
  currency: 'IQD';
  entryDate: string;
  description: string | null;
  reversesEntryId: string | null;
  reversed: boolean;
  createdAt: string;
}

export interface OpenCharge {
  entryId: string;
  entryDate: string;
  description: string | null;
  amount: string;
  remaining: string;
}

export interface AccountTotals {
  currency: 'IQD';
  totalCharged: string;
  totalPaid: string;
  balance: string;
  entryCount: number;
  lastEntryAt: string | null;
}

export interface OrgAccount extends AccountTotals {
  clientId: string;
  client: {
    id: string;
    kind: AccountClientKind;
    displayName: string;
    linkStatus: string;
    archived: boolean;
  };
  acceptsCharges: boolean;
  openCharges: OpenCharge[];
  recentPayments: AccountEntry[];
}

export interface Debtor {
  clientId: string;
  kind: AccountClientKind;
  displayName: string;
  phone: string | null;
  archived: boolean;
  balance: string;
  lastEntryAt: string | null;
}

export interface DebtSummary {
  currency: 'IQD';
  totalOutstanding: string;
  debtorCount: number;
}

export interface StatementRow {
  entryId: string;
  entryDate: string;
  type: EntryType;
  description: string | null;
  reversesEntryId: string | null;
  debit: string;
  credit: string;
  balance: string;
}

export interface Statement {
  currency: 'IQD';
  from: string | null;
  to: string | null;
  openingBalance: string;
  closingBalance: string;
  currentBalance: string;
  rows: StatementRow[];
  truncated: boolean;
}

export interface ViewerAccount extends AccountTotals {
  relationId: string;
  openingBalance: string;
  openCharges: OpenCharge[];
  recentPayments: ViewerEntry[];
  unread: number;
}

export interface Page<T> {
  items: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

/** Body of a new debt ("دين جديد"). `requestId` makes a retry / double tap safe. */
export interface ChargeInput {
  amount: string;
  entryDate: string;
  description: string;
  internalNote?: string | null;
  requestId: string;
}

/** Body of "تسجيل تسديد". */
export interface PaymentInput {
  amount: string;
  entryDate: string;
  description?: string | null;
  internalNote?: string | null;
  requestId: string;
}

export interface ReverseInput {
  reason: string;
  requestId: string;
}
