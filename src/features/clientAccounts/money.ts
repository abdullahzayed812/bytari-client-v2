/**
 * Whole-dinar amounts as strings — the app never does float arithmetic on
 * money. Input is normalised (Arabic-Indic / Persian digits, thousands
 * separators — never `.`, a decimal point is refused) and validated; display
 * groups the digits.
 */

const ARABIC_INDIC = /[٠-٩]/g;
const PERSIAN = /[۰-۹]/g;
// No `.`: a decimal point is refused (`12.5` must never become `125`).
const SEPARATORS = /[\s,٬،_'  ]/g;

/** Same ceiling as the server's `MAX_ENTRY_AMOUNT`. */
export const MAX_AMOUNT_DIGITS = 10;
const MAX_AMOUNT = '1000000000';

/** `'١٢٬٥٠٠'` → `'12500'`; anything that is not a positive whole number → `null`. */
export function normalizeAmount(input: string): string | null {
  const ascii = input
    .replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(PERSIAN, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(SEPARATORS, '');
  if (!/^\d+$/.test(ascii)) return null;
  const trimmed = ascii.replace(/^0+/, '');
  if (trimmed === '') return null;
  if (compareAmounts(trimmed, MAX_AMOUNT) > 0) return null;
  return trimmed;
}

/** Compares two non-negative integer strings without converting to a number. */
export function compareAmounts(a: string, b: string): number {
  const x = a.replace(/^0+(?=\d)/, '');
  const y = b.replace(/^0+(?=\d)/, '');
  if (x.length !== y.length) return x.length < y.length ? -1 : 1;
  return x === y ? 0 : x < y ? -1 : 1;
}

export function isZero(amount: string | null | undefined): boolean {
  return !amount || /^0+$/.test(amount);
}

/** `'1250000'` → `'1,250,000'` (Western digits, like every other figure in the app). */
export function groupDigits(amount: string): string {
  const negative = amount.startsWith('-');
  const digits = negative ? amount.slice(1) : amount;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return negative ? `-${grouped}` : grouped;
}
