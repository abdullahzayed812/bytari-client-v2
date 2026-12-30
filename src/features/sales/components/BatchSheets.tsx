import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DesignButton, Notice, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { useTheme } from '@/theme';

import { salesErrorMessage } from '../errors';
import { useSalesMutations } from '../hooks';
import { parseCount } from '../money';
import type { Batch } from '../types';

/** "تشغيلة جديدة" — a separate batch (its own number / expiry), never merged into another. */
export function AddBatchSheet({
  visible,
  onClose,
  organizationId,
  itemId,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  itemId: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const toast = useToast();
  const field = useFieldStyle('blue');
  const { addBatch } = useSalesMutations(organizationId);
  const [batchNo, setBatchNo] = useState('');
  const [expiry, setExpiry] = useState('');
  const [quantity, setQuantity] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setBatchNo('');
    setExpiry('');
    setQuantity('');
    setSubmitted(false);
  }, [visible]);

  const qty = parseCount(quantity);
  const qErr = submitted && qty == null ? t('form.badNumber') : undefined;
  const dErr = submitted && expiry.trim() && !isValidIsoDate(expiry.trim());
  const submit = () => {
    setSubmitted(true);
    if (qty == null || dErr) return;
    addBatch.mutate(
      {
        itemId,
        input: {
          quantity: qty,
          batchNo: batchNo.trim() || null,
          expiryDate: expiry.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('batch.saved') });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: salesErrorMessage(e) }),
      },
    );
  };
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('batch.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Input
          label={t('form.quantity')}
          required
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          error={qErr}
          testID="batch-qty"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('form.batchNo')}
          value={batchNo}
          onChangeText={setBatchNo}
          maxLength={64}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('form.expiry')}
          value={expiry}
          onChangeText={setExpiry}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DesignButton
          tone="blue"
          icon="checkmark"
          label={t('batch.save')}
          onPress={submit}
          loading={addBatch.isPending}
          testID="batch-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}

/** "تصحيح الكمية" — the counted quantity of one batch + the reason (`inventory.stock.adjust`). */
export function CorrectStockSheet({
  visible,
  onClose,
  organizationId,
  itemId,
  batch,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  itemId: string;
  batch: Batch | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const toast = useToast();
  const field = useFieldStyle('blue');
  const { correctStock } = useSalesMutations(organizationId);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setQuantity(batch ? String(batch.quantity) : '');
    setReason('');
    setSubmitted(false);
  }, [visible, batch]);

  const qty = parseCount(quantity);
  const submit = () => {
    setSubmitted(true);
    if (!batch || qty == null || !reason.trim()) return;
    correctStock.mutate(
      { itemId, batchId: batch.id, input: { quantity: qty, reason: reason.trim() } },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('batch.corrected') });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: salesErrorMessage(e) }),
      },
    );
  };
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('batch.correctTitle')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Notice text={t('batch.correctIntro')} />
        <Input
          label={t('batch.newQuantity')}
          required
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          error={submitted && qty == null ? t('form.badNumber') : undefined}
          testID="correct-qty"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('batch.reason')}
          required
          value={reason}
          onChangeText={setReason}
          maxLength={300}
          error={submitted && !reason.trim() ? t('form.required') : undefined}
          testID="correct-reason"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DesignButton
          tone="blue"
          icon="checkmark"
          label={t('batch.correctTitle')}
          onPress={submit}
          loading={correctStock.isPending}
          testID="correct-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
