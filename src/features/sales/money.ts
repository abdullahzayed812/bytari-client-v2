import { useTranslation } from 'react-i18next';

import { groupDigits, normalizeAmount } from '@/features/clientAccounts/money';

import type { ReceiptCurrency } from './types';

export {
  compareAmounts,
  groupDigits,
  isZero,
  normalizeAmount,
} from '@/features/clientAccounts/money';

type T = (key: string, opts?: Record<string, unknown>) => string;

function formatIn(
  t: T,
  amount: string | number | null | undefined,
  currency?: ReceiptCurrency | null,
) {
  const key = currency === 'USD' ? 'moneyUsd' : currency === 'NONE' ? 'moneyNone' : 'money';
  return t(key, { amount: groupDigits(amount == null || amount === '' ? '0' : String(amount)) });
}

function labelsIn(t: T, currency?: ReceiptCurrency | null) {
  const unit = currency === 'NONE' ? null : t(`currencyUnit.${currency === 'USD' ? 'USD' : 'IQD'}`);
  const withUnit = (bare: string) => (unit ? `${bare} (${unit})` : bare);
  return { total: withUnit(t('sale.totalBare')), paid: withUnit(t('sale.paidBare')) };
}

/**
 * `150,000 د.ع` / `150,000 $` / `150,000` — whole units (decimal strings from
 * the server) in a receipt's currency ("عملة الوصل"); IQD when not given
 * (stock prices, ledgers, and receipts from before the setting).
 */
export function useSalesMoney(currency?: ReceiptCurrency | null) {
  const { t } = useTranslation('sales');
  return (amount: string | number | null | undefined) => formatIn(t as T, amount, currency);
}

/** For lists that mix currencies: `(amount, currency) => text`. */
export function useSalesMoneyIn() {
  const { t } = useTranslation('sales');
  return (amount: string | number | null | undefined, currency?: ReceiptCurrency | null) =>
    formatIn(t as T, amount, currency);
}

/**
 * The paper's amount labels with the currency: "المجموع فقط (د.ع)",
 * "المدفوع ($)", or bare ("المجموع فقط") when the receipt has no symbol.
 */
export function useAmountLabels(currency?: ReceiptCurrency | null) {
  const { t } = useTranslation('sales');
  return labelsIn(t as T, currency);
}

/** Both, per call — for printing receipts of different currencies from one screen. */
export function useCurrencyText() {
  const { t } = useTranslation('sales');
  return {
    money: (amount: string | number | null | undefined, currency?: ReceiptCurrency | null) =>
      formatIn(t as T, amount, currency),
    labels: (currency?: ReceiptCurrency | null) => labelsIn(t as T, currency),
  };
}

/** Whole-dinar product of a price string and an integer quantity (BigInt: no float drift). */
export function lineTotal(price: string, quantity: number): string {
  if (!/^\d+$/.test(price) || !Number.isInteger(quantity) || quantity < 0) return '0';
  return (BigInt(price) * BigInt(quantity)).toString();
}

export function sumAmounts(amounts: string[]): string {
  return amounts.reduce((acc, a) => acc + (/^\d+$/.test(a) ? BigInt(a) : 0n), 0n).toString();
}

/** a − b, floored at 0 (both whole-dinar strings). */
export function minusFloor(a: string, b: string): string {
  const x = /^\d+$/.test(a) ? BigInt(a) : 0n;
  const y = /^\d+$/.test(b) ? BigInt(b) : 0n;
  return x > y ? (x - y).toString() : '0';
}

/** A price field (Arabic / Persian digits and separators allowed): `'0'` is a valid price. */
export function normalizePrice(input: string): string | null {
  const n = normalizeAmount(input);
  if (n) return n;
  return /^[0٠۰\s,،٬.]+$/.test(input.trim()) && input.trim() !== '' ? '0' : null;
}

/** A positive integer quantity (≤ 1,000,000) from a text field, else null. */
export function parseQty(v: string): number | null {
  const n = normalizeAmount(v);
  if (!n || n.length > 7) return null;
  const q = Number(n);
  return q > 0 && q <= 1_000_000 ? q : null;
}

/** A non-negative integer (a counted quantity may be 0). */
export function parseCount(v: string): number | null {
  if (v.trim() === '') return null;
  return normalizePrice(v) === '0' ? 0 : parseQty(v);
}
