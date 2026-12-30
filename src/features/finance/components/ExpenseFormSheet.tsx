import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { DesignButton, FilterChip, Notice, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { DateFieldInput } from '@/features/farmShared';
import { normalizeAmount } from '@/features/sales/money';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { normalizeIsoDate } from '@/utils/localDate';
import { newRequestId } from '@/utils/requestId';

import { financeErrorMessage } from '../errors';
import { useFinanceMutations } from '../hooks';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../types';

/** "تسجيل مصروف" — description, amount, date and category ("تصنيف"). */
export function ExpenseFormSheet({
  visible,
  onClose,
  organizationId,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const toast = useToast();
  const field = useFieldStyle('orange');
  const { createExpense } = useFinanceMutations(organizationId);
  const [requestId, setRequestId] = useState(newRequestId);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(businessToday);
  const [category, setCategory] = useState<ExpenseCategory>('OTHER');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setRequestId(newRequestId());
    setDescription('');
    setAmount('');
    setDate(businessToday());
    setCategory('OTHER');
    setNote('');
    setSubmitted(false);
  }, [visible]);

  const value = normalizeAmount(amount);
  const day = normalizeIsoDate(date.trim());
  const error = !description.trim()
    ? t('form.required')
    : !value
      ? t('form.badAmount')
      : !day || day > businessToday()
        ? t('form.badDate')
        : null;
  const submit = () => {
    setSubmitted(true);
    if (error || !value || !day) return;
    createExpense.mutate(
      {
        requestId,
        expenseDate: day,
        category,
        description: description.trim(),
        amount: value,
        note: note.trim() || null,
      },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('expenseForm.saved') });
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
      title={t('expenseForm.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Input
          label={t('expenseForm.description')}
          required
          value={description}
          onChangeText={setDescription}
          maxLength={200}
          testID="expense-description"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('expenseForm.amount')}
          required
          value={amount}
          onChangeText={setAmount}
          keyboardType="number-pad"
          testID="expense-amount"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('expenseForm.date')}
          value={date}
          onChangeText={setDate}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <View style={{ rowGap: 6 }}>
          <Text weight="bold" style={{ fontSize: 13, color: field.labelColor }}>
            {t('expenseForm.category')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {EXPENSE_CATEGORIES.map((c) => (
              <FilterChip
                key={c}
                tone="orange"
                label={t(`categories.${c}`)}
                selected={category === c}
                onPress={() => setCategory(c)}
                testID={`expense-category-${c}`}
              />
            ))}
          </View>
        </View>
        <Input
          label={t('expenseForm.note')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {submitted && error ? <Notice text={error} /> : null}
        <DesignButton
          tone="orange"
          icon="checkmark"
          label={t('expenseForm.save')}
          onPress={submit}
          loading={createExpense.isPending}
          testID="expense-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
