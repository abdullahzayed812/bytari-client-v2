import type { ItemType, Page } from '@/features/sales/types';

export type { Page };

export const EXPENSE_CATEGORIES = [
  'RENT',
  'SALARIES',
  'UTILITIES',
  'TRANSPORT',
  'MAINTENANCE',
  'SUPPLIES',
  'MARKETING',
  'GOVERNMENT_FEES',
  'OTHER',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type SupplierEntryType = 'PURCHASE' | 'PAYMENT' | 'RETURN';

/** Page envelope with the list's money total (`meta.sum` / `meta.totalDebt`). */
export interface MoneyPage<T> extends Page<T> {
  sum: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  archived: boolean;
  /** What the organization still owes this supplier (whole IQD). */
  balance: string;
  purchasesTotal: string;
  purchasesCount: number;
  lastPurchaseDate: string | null;
  createdAt: string;
}

export interface SupplierEntry {
  id: string;
  type: SupplierEntryType;
  amount: string;
  entryDate: string;
  description: string | null;
  note: string | null;
  purchaseId: string | null;
  purchaseReturnId: string | null;
  createdByName: string;
  createdAt: string;
}

export interface SupplierDetail extends Supplier {
  entries: SupplierEntry[];
}

export interface PurchaseSummary {
  id: string;
  purchaseNo: number;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  total: string;
  paidAmount: string;
  debtAmount: string;
  returnedTotal: string;
  dueDate: string | null;
  supplierInvoiceNo: string | null;
  createdByName: string;
  createdAt: string;
}

export interface PurchaseLine {
  id: string;
  lineNo: number;
  itemId: string | null;
  batchId: string | null;
  name: string;
  unit: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  quantity: number;
  unitCost: string;
  lineTotal: string;
  returnedQuantity: number;
  returnableQuantity: number;
}

export interface PurchaseReturn {
  id: string;
  returnNo: number;
  purchaseId: string;
  purchaseNo: number;
  supplierId: string;
  supplierName: string;
  returnDate: string;
  reason: string;
  total: string;
  debtCredit: string;
  refundAmount: string;
  createdByName: string;
  createdAt: string;
  lines: {
    purchaseLineId: string;
    name: string;
    unit: string | null;
    quantity: number;
    amount: string;
  }[];
}

export interface Purchase extends PurchaseSummary {
  note: string | null;
  supplierBalance: string;
  lines: PurchaseLine[];
  returns: PurchaseReturn[];
}

export interface CreatePurchaseInput {
  requestId: string;
  supplierId: string;
  purchaseDate: string;
  supplierInvoiceNo?: string | null;
  lines: {
    itemId: string;
    quantity: number;
    unitCost: string;
    batchNo?: string | null;
    expiryDate?: string | null;
  }[];
  paidAmount: string;
  dueDate?: string | null;
  note?: string | null;
}

export interface CreatePurchaseReturnInput {
  requestId: string;
  returnDate: string;
  reason: string;
  lines: { lineId: string; quantity: number }[];
}

export interface Expense {
  id: string;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  note: string | null;
  createdByName: string;
  createdAt: string;
}

export interface CreateExpenseInput {
  requestId: string;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  note?: string | null;
}

export interface FinanceReport {
  from: string | null;
  to: string | null;
  receiptsCount: number;
  salesTotal: string;
  salesReturns: string;
  netSales: string;
  costOfSales: string;
  uncostedLines: number;
  expenses: string;
  netProfit: string;
  purchasesTotal: string;
  purchaseReturns: string;
  customerDebt: string;
  supplierDebt: string;
  expensesByCategory: { category: ExpenseCategory; amount: string }[];
  topItems: { name: string; quantity: number; amount: string }[];
}

export type AlertKind = 'STOCK' | 'CLIENT_DUE' | 'SUPPLIER_DUE' | 'DATE';

export interface FinanceAlert {
  kind: AlertKind;
  /** Stock: the item; client due: the receipt (or ledger entry); supplier due: the supplier. */
  id: string;
  title: string;
  /** Stock: OUT | LOW | EXPIRED | EXPIRING; dues: OVERDUE | DUE_SOON. */
  flags: string[];
  quantity: number | null;
  date: string | null;
  amount: string | null;
  overdue: boolean;
  clientId: string | null;
  /** Client due: the receipt no.; supplier due: the purchase no. */
  receiptNo: number | null;
  itemType: ItemType | null;
  /** DATE (office appointment): the customer and the appointment time. */
  clientName?: string | null;
  time?: string | null;
  /** `KIND:id` — absent from servers without read state. */
  key?: string;
  /** The caller marked it read and it has not changed since. */
  read?: boolean;
}

export interface FinanceAlerts {
  total: number;
  /** The caller's unread alerts (the dashboard badge); absent from older servers. */
  unread?: number;
  stock: FinanceAlert[];
  clientDues: FinanceAlert[];
  supplierDues: FinanceAlert[];
  /** Slice C — an office's customer appointments (next 7 days / due reminders). */
  dates?: FinanceAlert[];
}
