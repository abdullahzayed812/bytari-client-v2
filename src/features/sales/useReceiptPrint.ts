import { useTranslation } from 'react-i18next';

import { useToast } from '@/components/feedback';
import { isRTL } from '@/lib/rtl';

import { useSalesMoney } from './money';
import { printReceiptHtml, receiptHtml, type ReceiptPrintData } from './receiptPrint';

/** "طباعة / حفظ PDF" — builds the A5 receipt in the user's language and opens the print sheet. */
export function useReceiptPrint() {
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const toast = useToast();
  return async (data: ReceiptPrintData) => {
    const html = receiptHtml(data, {
      services: t('receipt.services'),
      receiptNo: t('sale.receiptNo'),
      date: t('sale.date'),
      customer: t('sale.customer'),
      columns: [t('sale.colTotal'), t('sale.colDetails'), t('sale.colQty'), t('sale.colPrice')],
      total: t('sale.total'),
      paid: t('receipt.paidAtSale'),
      remaining: t('receipt.remainingAtSale'),
      dueDate: t('sale.dueDate'),
      note: t('sale.note'),
      sign: t('sale.sign'),
      signature: t('sale.signature'),
      money,
      dir: isRTL() ? 'rtl' : 'ltr',
    });
    const ok = await printReceiptHtml(html);
    if (!ok) toast.show({ tone: 'danger', message: t('receipt.printFailed') });
  };
}
