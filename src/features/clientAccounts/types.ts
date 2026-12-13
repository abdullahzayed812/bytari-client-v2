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
/** ADJUSTMENT = a discount / write-off: lowers the debt without money (owner / grant only). */
export type EntryType = 'CHARGE' | 'PAYMENT' | 'ADJUSTMENT' | 'REVERSAL';
export type EntryEffect = 'DEBIT' | 'CREDIT';
export type AccountClientKind = 'BREEDER' | 'FIELD' | 'CUSTOMER';

export interface AccountEntry {
  id: string;
  type: EntryType;
  effect: EntryEffect;
  amount: string;
  currency: 'IQD';
  entryDate: string;
  /** "موعد التسديد" of a charge, else null. */
  dueDate: string | null;
  description: string | null;
  /** Staff-only — never sent to the client (an adjustment's reason lives here). */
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
  dueDate: string | null;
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
  dueDate: string | null;
  /** Past its due date and still unpaid (server's business date). */
  overdue: boolean;
}

export interface AccountTotals {
  currency: 'IQD';
  totalCharged: string;
  /** Money received only. */
  totalPaid: string;
  /** Discounts / write-offs. */
  totalAdjusted: string;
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
  overdueAmount: string;
  nextDueDate: string | null;
}

export interface DebtSummary {
  currency: 'IQD';
  totalOutstanding: string;
  debtorCount: number;
  overdueTotal: string;
  overdueCount: number;
}

export interface StatementRow {
  entryId: string;
  entryDate: string;
  type: EntryType;
  description: string | null;
  dueDate: string | null;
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
  /** "موعد التسديد" — optional, on / after `entryDate`. */
  dueDate?: string | null;
  description: string;
  internalNote?: string | null;
  requestId: string;
}

/** Body of a discount / write-off. `reason` is required and staff-only. */
export interface AdjustmentInput {
  amount: string;
  entryDate: string;
  description?: string | null;
  reason: string;
  requestId: string;
}

/** The ledger page filters ("سجل الحركات"). */
export interface EntryFilters {
  type?: EntryType;
  from?: string;
  to?: string;
  search?: string;
  overdue?: boolean;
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
