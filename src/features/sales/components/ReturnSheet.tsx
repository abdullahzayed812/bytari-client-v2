import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch, TextInput, View } from 'react-native';

import { DesignButton, INK, Notice, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { newRequestId } from '@/utils/requestId';

import { salesErrorMessage } from '../errors';
import { useSalesMutations } from '../hooks';
import { useSalesMoney } from '../money';
import type { Receipt } from '../types';

/**
 * "إرجاع مواد من الوصل" — per-line returned quantity (≤ what is still
 * returnable) and "إعادة إلى المخزون", the date and the reason. The server
 * credits this receipt's open debt first and refunds the rest in cash.
 */
export function ReturnSheet({
  visible,
  onClose,
  organizationId,
  receipt,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  receipt: Receipt;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney(receipt.currency);
  const toast = useToast();
  const field = useFieldStyle('pink');
  const { createReturn } = useSalesMutations(organizationId);
  const [requestId, setRequestId] = useState(newRequestId);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [restock, setRestock] = useState<Record<string, boolean>>({});
  const [date, setDate] = useState(businessToday);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setRequestId(newRequestId());
    setQty({});
    setRestock(Object.fromEntries(receipt.lines.map((l) => [l.id, !l.manual])));
    setDate(businessToday());
    setReason('');
    setSubmitted(false);
  }, [visible, receipt.lines]);

  const returnable = receipt.lines.filter((l) => l.returnableQuantity > 0);
  const chosen = returnable
    .map((l) => ({ line: l, q: Number(qty[l.id] || 0) }))
    .filter((x) => Number.isInteger(x.q) && x.q > 0);
  const tooMuch = returnable.some((l) => Number(qty[l.id] || 0) > l.returnableQuantity);
  const error =
    chosen.length === 0
      ? t('returnForm.needQty')
      : tooMuch
        ? t('errors.SALE_RETURN_EXCEEDS')
        : !reason.trim()
          ? t('form.required')
          : !isValidIsoDate(date.trim())
            ? t('form.badDate')
            : null;

  const submit = () => {
    setSubmitted(true);
    if (error) return;
    createReturn.mutate(
      {
        receiptId: receipt.id,
        input: {
          requestId,
          returnDate: date.trim(),
          reason: reason.trim(),
          lines: chosen.map((x) => ({
            lineId: x.line.id,
            quantity: x.q,
            restock: Boolean(restock[x.line.id]),
          })),
        },
      },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('returnForm.saved') });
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
      title={t('returnForm.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Notice text={t('returnForm.intro')} />
        {returnable.length === 0 ? (
          <Text style={{ color: INK.muted }}>{t('returnForm.nothing')}</Text>
        ) : (
          returnable.map((l) => (
            <View
              key={l.id}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 12,
                padding: 10,
                rowGap: 6,
              }}
            >
              <Row gap="sm" style={{ alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text weight="bold" style={{ fontSize: 13 }}>
                    {l.name}
                  </Text>
                  <Text style={{ color: INK.muted, fontSize: 11 }}>
                    {t('returnForm.returnable', { count: l.returnableQuantity })} ·{' '}
                    {money(l.unitPrice)}
                  </Text>
                </View>
                <TextInput
                  value={qty[l.id] ?? ''}
                  onChangeText={(v) => setQty((p) => ({ ...p, [l.id]: v.replace(/[^\d]/g, '') }))}
                  keyboardType="number-pad"
                  placeholder="0"
                  accessibilityLabel={l.name}
                  testID={`return-qty-${l.id}`}
                  style={{
                    width: 60,
                    textAlign: 'center',
                    borderWidth: 1,
                    borderColor: field.fieldStyle.borderColor,
                    backgroundColor: field.fieldStyle.backgroundColor,
                    borderRadius: 10,
                    paddingVertical: 6,
                    color: theme.colors.textPrimary,
                  }}
                />
              </Row>
              {!l.manual ? (
                <Row gap="sm" style={{ alignItems: 'center' }}>
                  <Switch
                    value={Boolean(restock[l.id])}
                    onValueChange={(v) => setRestock((p) => ({ ...p, [l.id]: v }))}
                    accessibilityLabel={t('returnForm.restock')}
                  />
                  <Text style={{ fontSize: 12 }}>{t('returnForm.restock')}</Text>
                </Row>
              ) : null}
            </View>
          ))
        )}
        {receipt.lines.some((l) => l.manual) ? (
          <Text style={{ color: INK.muted, fontSize: 11 }}>{t('returnForm.manualLine')}</Text>
        ) : null}
        <DateFieldInput
          label={t('returnForm.date')}
          value={date}
          onChangeText={setDate}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('returnForm.reason')}
          required
          value={reason}
          onChangeText={setReason}
          maxLength={300}
          testID="return-reason"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {submitted && error ? <Notice text={error} /> : null}
        <DesignButton
          tone="pink"
          icon="return-down-back-outline"
          label={t('returnForm.save')}
          onPress={submit}
          loading={createReturn.isPending}
          disabled={returnable.length === 0}
          testID="return-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
