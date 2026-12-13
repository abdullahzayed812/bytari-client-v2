import { useTranslation } from 'react-i18next';

import { groupDigits, normalizeAmount } from '@/features/clientAccounts/money';

export {
  compareAmounts,
  groupDigits,
  isZero,
  normalizeAmount,
} from '@/features/clientAccounts/money';

/** `150,000 د.ع` — whole dinars (decimal strings from the server). */
export function useSalesMoney() {
  const { t } = useTranslation('sales');
  return (amount: string | number | null | undefined) =>
    t('money', { amount: groupDigits(amount == null || amount === '' ? '0' : String(amount)) });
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
