import type { DoseConcUnit, DoseRule, DoseRuleIssue } from '@/features/doseCalculator/dose';
/** Inventory, sales receipts & returns — mirrors the server's `modules/sales` DTOs. */

export const ITEM_TYPES = [
  'VET_DRUG',
  'VACCINE',
  'THERAPEUTIC_DOSE',
  'VITAMINS',
  'SUPPLEMENT',
  'ANTIPARASITIC',
  'DISINFECTANT',
  'VET_SUPPLIES',
  'FEED',
  'OTHER',
] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export type MovementKind =
  | 'OPENING'
  | 'NEW_BATCH'
  | 'SALE'
  | 'SALE_RETURN'
  | 'CORRECTION'
  | 'PURCHASE'
  | 'PURCHASE_RETURN'
  | 'SALE_VOID';

/** "عملة الوصل" — snapshotted on every receipt; amounts are whole units. */
export type ReceiptCurrency = 'IQD' | 'USD' | 'NONE';
export type PaymentMethod = 'CASH' | 'PARTIAL' | 'CREDIT';

/** One stored regimen + whether the calculator may use it (server `validateDoseRule`). */
export interface ItemDoseRule extends DoseRule {
  issue: DoseRuleIssue | null;
  usable: boolean;
}

export interface ItemDose {
  concentration: string | null;
  concUnit: DoseConcUnit | null;
  rules: ItemDoseRule[];
}

export interface DoseProfileInput {
  concentration: string | null;
  concUnit: DoseConcUnit | null;
  rules: DoseRule[];
}

/** The seller's receipt template ("إعدادات الوصل"); `logoUrl` null → the org logo. */
export interface ReceiptTheme {
  template: 'DEFAULT' | 'CLASSIC' | 'MINT' | 'ROSE' | 'GOLD' | 'CUSTOM';
  /** Absent from servers older than the currency setting (→ IQD). */
  currency?: ReceiptCurrency;
  lineColor: string;
  secondaryColor: string;
  softColor: string;
  bgColor: string;
  logoUrl: string | null;
  hasCustomLogo: boolean;
}

export interface Page<T> {
  items: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface Batch {
  id: string;
  batchNo: string | null;
  expiryDate: string | null;
  quantity: number;
  expired: boolean;
  expiringSoon: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  itemType: ItemType;
  unit: string;
  barcode: string | null;
  /** Whole IQD as a decimal string. */
  salePrice: string;
  /** Management only (`inventory.cost.read`), else null. */
  purchasePrice: string | null;
  lowStockThreshold: number | null;
  activeIngredient: string | null;
  company: string | null;
  concentration: string | null;
  packageSize: string | null;
  notes: string | null;
  imageUrl: string | null;
  /** Slice C "المعلومات الدوائية والجرعات" (older servers: absent). */
  dose?: ItemDose;
  archived: boolean;
  totalQuantity: number;
  batchCount: number;
  nearestExpiry: string | null;
  expiredQuantity: number;
  lowStock: boolean;
  outOfStock: boolean;
  expiringSoon: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Movement {
  id: string;
  kind: MovementKind;
  quantityDelta: number;
  balanceAfter: number;
  batchNo: string | null;
  receiptId: string | null;
  receiptNo: number | null;
  returnId: string | null;
  returnNo: number | null;
  note: string | null;
  createdByName: string;
  createdAt: string;
}

export interface InventoryItemDetail extends InventoryItem {
  batches: Batch[];
  movements: Movement[];
}

export type SellableItem = InventoryItem & { batches: Batch[] };

export interface ItemInput {
  name: string;
  itemType: ItemType;
  unit: string;
  barcode?: string | null;
  salePrice: string;
  purchasePrice?: string | null;
  lowStockThreshold?: number | null;
  activeIngredient?: string | null;
  company?: string | null;
  concentration?: string | null;
  packageSize?: string | null;
  notes?: string | null;
  imageKey?: string | null;
  /** Replaced as a whole; `reviewed` is kept by the server only on complete rules. */
  dose?: DoseProfileInput;
}

export interface CreateItemInput extends ItemInput {
  batch: { batchNo?: string | null; expiryDate?: string | null; quantity: number };
  clientRequestId?: string | null;
}

export type UpdateItemInput = Partial<ItemInput> & { expectedVersion?: number };

export interface ReceiptLine {
  id: string;
  lineNo: number;
  manual: boolean;
  itemId: string | null;
  batchId: string | null;
  name: string;
  unit: string | null;
  itemType: ItemType | null;
  batchNo: string | null;
  expiryDate: string | null;
  quantity: number;
  unitPrice: string;
  unitCost: string | null;
  lineTotal: string;
  returnedQuantity: number;
  returnableQuantity: number;
}

export interface ReceiptSummary {
  id: string;
  receiptNo: number;
  clientId: string | null;
  customerName: string | null;
  saleDate: string;
  total: string;
  paidAmount: string;
  debtAmount: string;
  remaining: string;
  returnedTotal: string;
  paymentMethod: PaymentMethod;
  dueDate: string | null;
  createdByName: string;
  createdAt: string;
  /** Absent from older servers (→ IQD). */
  currency?: ReceiptCurrency;
  /** "حذف" / "تعديل": the receipt was voided (it stays in the history). */
  voided?: ReceiptVoid | null;
  replaces?: { id: string; receiptNo: number } | null;
  replacedBy?: { id: string; receiptNo: number } | null;
}

export interface ReceiptVoid {
  at: string;
  byName: string;
  reason: string;
  debtCredit: string;
  refund: string;
}

export interface ReturnLine {
  receiptLineId: string;
  name: string;
  unit: string | null;
  quantity: number;
  amount: string;
  restocked: boolean;
}

export interface SaleReturn {
  id: string;
  returnNo: number;
  receiptId: string;
  receiptNo: number;
  customerName: string | null;
  returnDate: string;
  reason: string;
  total: string;
  debtCredit: string;
  refundAmount: string;
  createdByName: string;
  createdAt: string;
  lines: ReturnLine[];
}

export interface Receipt extends ReceiptSummary {
  note: string | null;
  lines: ReceiptLine[];
  returns: SaleReturn[];
}

export type SaleLineInput =
  | { itemId: string; batchId: string; quantity: number; unitPrice?: string }
  | { manual: true; name: string; unit?: string | null; quantity: number; unitPrice: string };

export interface CreateReceiptInput {
  requestId: string;
  clientId: string | null;
  /** "بدون اسم" with a typed name (only without `clientId`; cash only). */
  customerName?: string | null;
  saleDate: string;
  lines: SaleLineInput[];
  paidAmount: string;
  dueDate?: string | null;
  note?: string | null;
}

export interface CreateReturnInput {
  requestId: string;
  returnDate: string;
  reason: string;
  lines: { lineId: string; quantity: number; restock: boolean }[];
}

export interface ClientItem {
  receiptId: string;
  receiptNo: number;
  saleDate: string;
  lineId: string;
  name: string;
  unit: string | null;
  quantity: number;
  returnedQuantity: number;
  unitPrice: string;
  lineTotal: string;
  unitCost: string | null;
}

/** `GET /me/client-sales/:relationId/items` — one material line the client bought (no cost). */
export type ViewerItem = Omit<ClientItem, 'unitCost'>;

export interface ViewerReceipt {
  id: string;
  receiptNo: number;
  saleDate: string;
  total: string;
  paidAmount: string;
  debtAmount: string;
  remaining: string;
  returnedTotal: string;
  paymentMethod: PaymentMethod;
  dueDate: string | null;
  customerName?: string | null;
  currency?: ReceiptCurrency;
  voidedAt?: string | null;
  lines: {
    name: string;
    unit: string | null;
    quantity: number;
    returnedQuantity: number;
    unitPrice: string;
    lineTotal: string;
  }[];
}

export type ItemStatusFilter = 'active' | 'alerts' | 'archived';
