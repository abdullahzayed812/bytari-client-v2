import { useTranslation } from 'react-i18next';

import { groupDigits } from '@/features/clientAccounts/money';

/** `150,000 د.ع` — whole dinars (decimal strings from the server; may be negative). */
export function useFinanceMoney() {
  const { t } = useTranslation('finance');
  return (amount: string | number | null | undefined) =>
    t('money', { amount: groupDigits(amount == null || amount === '' ? '0' : String(amount)) });
}

/** a − b of two whole-dinar strings (signed). */
export function minus(a: string, b: string): string {
  const x = /^-?\d+$/.test(a) ? BigInt(a) : 0n;
  const y = /^-?\d+$/.test(b) ? BigInt(b) : 0n;
  return (x - y).toString();
}
