import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DesignButton, Notice, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { useTheme } from '@/theme';

import { financeErrorMessage } from '../errors';
import { useFinanceMutations } from '../hooks';
import type { Supplier } from '../types';

/** "بيانات المورد" — add (no `supplier`) or edit: name (required), phone, notes. */
export function SupplierFormSheet({
  visible,
  onClose,
  organizationId,
  supplier,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  supplier?: Pick<Supplier, 'id' | 'name' | 'phone' | 'notes'> | null;
  onSaved?: (s: Supplier) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const toast = useToast();
  const field = useFieldStyle('teal');
  const { createSupplier, updateSupplier } = useFinanceMutations(organizationId);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setName(supplier?.name ?? '');
    setPhone(supplier?.phone ?? '');
    setNotes(supplier?.notes ?? '');
    setSubmitted(false);
  }, [visible, supplier]);

  const pending = createSupplier.isPending || updateSupplier.isPending;
  const error = !name.trim() ? t('supplierForm.required') : null;
  const submit = () => {
    setSubmitted(true);
    if (error) return;
    const input = { name: name.trim(), phone: phone.trim() || null, notes: notes.trim() || null };
    const handlers = {
      onSuccess: (s: Supplier) => {
        toast.show({ tone: 'success', message: t('supplierForm.saved') });
        onSaved?.(s);
        onClose();
      },
      onError: (e: unknown) => toast.show({ tone: 'danger', message: financeErrorMessage(e) }),
    };
    if (supplier) updateSupplier.mutate({ supplierId: supplier.id, input }, handlers);
    else createSupplier.mutate(input, handlers);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('supplierForm.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Input
          label={t('supplierForm.name')}
          required
          value={name}
          onChangeText={setName}
          maxLength={160}
          testID="supplier-name"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('supplierForm.phone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          maxLength={40}
          testID="supplier-phone"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('supplierForm.notes')}
          value={notes}
          onChangeText={setNotes}
          maxLength={1000}
          multiline
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {submitted && error ? <Notice text={error} /> : null}
        <DesignButton
          tone="teal"
          icon="checkmark"
          label={t('supplierForm.save')}
          onPress={submit}
          loading={pending}
          testID="supplier-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
