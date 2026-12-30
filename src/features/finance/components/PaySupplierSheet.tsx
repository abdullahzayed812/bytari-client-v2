import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DesignButton, Notice, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { DateFieldInput } from '@/features/farmShared';
import { compareAmounts, normalizeAmount } from '@/features/sales/money';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { normalizeIsoDate } from '@/utils/localDate';
import { newRequestId } from '@/utils/requestId';

import { financeErrorMessage } from '../errors';
import { useFinanceMutations } from '../hooks';
import { useFinanceMoney } from '../money';

/** "تسديد للمورد" — an amount up to what is owed, the date and a note. */
export function PaySupplierSheet({
  visible,
  onClose,
  organizationId,
  supplierId,
  balance,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  supplierId: string;
  balance: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const toast = useToast();
  const field = useFieldStyle('green');
  const { paySupplier } = useFinanceMutations(organizationId);
  const [requestId, setRequestId] = useState(newRequestId);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(businessToday);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setRequestId(newRequestId());
    setAmount('');
    setDate(businessToday());
    setNote('');
    setSubmitted(false);
  }, [visible]);

  const value = normalizeAmount(amount);
  const day = normalizeIsoDate(date.trim());
  const error =
    !value || compareAmounts(value, balance) > 0
      ? t('payForm.badAmount')
      : !day || day > businessToday()
        ? t('form.badDate')
        : null;
  const submit = () => {
    setSubmitted(true);
    if (error || !value || !day) return;
    paySupplier.mutate(
      {
        supplierId,
        input: { requestId, amount: value, paymentDate: day, note: note.trim() || null },
      },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('payForm.saved') });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: financeErrorMessage(e) }),
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('payForm.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Notice text={t('payForm.max', { amount: money(balance) })} />
        <Input
          label={t('payForm.amount')}
          required
          value={amount}
          onChangeText={setAmount}
          keyboardType="number-pad"
          testID="pay-amount"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('payForm.date')}
          value={date}
          onChangeText={setDate}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('payForm.note')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {submitted && error ? <Notice text={error} /> : null}
        <DesignButton
          tone="green"
          icon="cash-outline"
          label={t('payForm.save')}
          onPress={submit}
          loading={paySupplier.isPending}
          testID="pay-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
